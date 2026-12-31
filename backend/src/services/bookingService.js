const crypto = require('crypto');
const ApiError = require('../utils/ApiError');
const { Event, Booking, Ticket, Payment, Refund } = require('../models');
const razorpay = require('./razorpayService');

const newTicketCode = () => `EVT-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

/** Atomically reserve seats; returns the updated event or null when not enough seats. */
function reserveSeats(eventId, quantity) {
  return Event.findOneAndUpdate(
    {
      _id: eventId,
      status: 'published',
      $expr: { $lte: [{ $add: ['$ticketsSold', quantity] }, '$capacity'] },
    },
    { $inc: { ticketsSold: quantity } },
    { returnDocument: 'after' }
  );
}

function releaseSeats(eventId, quantity) {
  return Event.updateOne({ _id: eventId }, { $inc: { ticketsSold: -quantity } });
}

async function expirePendingBookings(now = new Date()) {
  const stale = await Booking.find({ status: 'pending_payment', expiresAt: { $lte: now } }).select('_id event quantity');
  let expiredCount = 0;
  for (const candidate of stale) {
    const booking = await Booking.findOneAndUpdate(
      { _id: candidate._id, status: 'pending_payment', expiresAt: { $lte: now } },
      { $set: { status: 'cancelled', paymentStatus: 'cancelled', cancelledAt: now }, $unset: { expiresAt: 1, paymentAttemptLockUntil: 1 } },
      { returnDocument: 'after' }
    );
    if (!booking) continue;
    await Promise.all([
      releaseSeats(booking.event, booking.quantity),
      Payment.updateMany({ booking: booking._id, status: { $in: ['pending', 'authorized'] } }, { $set: { status: 'failed', failureReason: 'Booking payment window expired' } }),
    ]);
    expiredCount += 1;
  }
  return expiredCount;
}

async function issueTickets(booking) {
  const existing = await Ticket.find({ booking: booking._id });
  if (existing.length >= booking.quantity) return existing;
  const alreadyIssued = new Set(existing.map((ticket) => ticket.seatIndex).filter(Number.isInteger));
  const slots = Array.from({ length: booking.quantity }, (_, seatIndex) => seatIndex)
    .filter((seatIndex) => !alreadyIssued.has(seatIndex))
    .slice(0, booking.quantity - existing.length);
  try {
    await Ticket.insertMany(slots.map((seatIndex) => ({
      code: newTicketCode(), seatIndex, booking: booking._id, event: booking.event, user: booking.user,
    })));
  } catch (err) {
    if (err.code !== 11000) throw err;
  }
  return Ticket.find({ booking: booking._id });
}

async function confirmCapturedPayment(payment, gatewayPayment) {
  if (gatewayPayment.order_id !== payment.orderId || gatewayPayment.amount !== Math.round(payment.amount * 100) || gatewayPayment.currency !== payment.currency) {
    throw ApiError.badRequest('Razorpay payment does not match the booking amount');
  }
  if (gatewayPayment.status !== 'captured') {
    if (gatewayPayment.status === 'authorized') {
      payment.paymentId = gatewayPayment.id;
      payment.status = 'authorized';
      await payment.save();
      return { booking: await Booking.findById(payment.booking), tickets: [] };
    }
    throw ApiError.badRequest('Payment has not been captured');
  }

  // A cancelled booking must never be resurrected by a late browser callback or webhook.
  const booking = await Booking.findById(payment.booking);
  if (!booking) throw ApiError.notFound('Booking not found');
  if (booking.status === 'cancelled') {
    payment.paymentId = gatewayPayment.id;
    payment.status = 'succeeded';
    await payment.save();
    const refund = await refundCapturedPayment(payment, gatewayPayment.id, 'Late payment after booking cancellation');
    if (refund) {
      booking.paymentStatus = refund.status === 'processed' ? 'refunded' : 'refund_pending';
      await booking.save();
    }
    return { booking, tickets: [] };
  }
  payment.paymentId = gatewayPayment.id;
  payment.status = 'succeeded';
  await payment.save();
  const confirmed = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending_payment', paymentStatus: { $ne: 'paid' } },
    { $set: { paymentStatus: 'paid', status: 'confirmed' }, $unset: { expiresAt: 1 } },
    { returnDocument: 'after' }
  );
  if (confirmed) return { booking: confirmed, tickets: await issueTickets(confirmed) };
  const current = await Booking.findById(booking._id);
  if (current?.status === 'cancelled') {
    const refund = await refundCapturedPayment(payment, gatewayPayment.id, 'Payment captured after booking cancellation');
    if (refund) {
      current.paymentStatus = refund.status === 'processed' ? 'refunded' : 'refund_pending';
      await current.save();
    }
    return { booking: current, tickets: [] };
  }
  return { booking: current, tickets: current.paymentStatus === 'paid' ? await issueTickets(current) : [] };
}

async function checkoutForBooking({ user, bookingId }) {
  await expirePendingBookings();
  const booking = await Booking.findOne({ _id: bookingId, user: user._id });
  if (!booking) throw ApiError.notFound('Booking not found');
  if (booking.status !== 'pending_payment') throw ApiError.badRequest('This booking is not awaiting payment');
  let payment = await Payment.findOne({ booking: booking._id }).sort({ createdAt: -1 });
  if (!payment || payment.status === 'failed') {
    const now = new Date();
    const locked = await Booking.findOneAndUpdate(
      { _id: booking._id, status: 'pending_payment', $or: [{ paymentAttemptLockUntil: { $exists: false } }, { paymentAttemptLockUntil: { $lte: now } }] },
      { $set: { paymentAttemptLockUntil: new Date(now.getTime() + 60_000) } },
      { returnDocument: 'after' }
    );
    if (!locked) throw ApiError.conflict('A payment retry is already being prepared. Please try again shortly.');
    try {
      const order = await razorpay.createOrder({
        amount: Math.round(booking.totalAmount * 100), currency: 'INR', receipt: `ev-${booking._id}-${Date.now().toString(36)}`,
        notes: { bookingId: booking._id.toString(), userId: user._id.toString() },
      });
      payment = await Payment.create({ booking: booking._id, user: user._id, amount: booking.totalAmount, currency: 'INR', provider: 'razorpay', reference: order.id, orderId: order.id, status: 'pending' });
      await Booking.updateOne({ _id: booking._id }, { $set: { paymentStatus: 'pending' }, $unset: { paymentAttemptLockUntil: 1 } });
      booking.paymentStatus = 'pending';
    } catch (err) {
      await Booking.updateOne({ _id: booking._id }, { $unset: { paymentAttemptLockUntil: 1 } });
      throw err;
    }
  }
  return { booking, payment, keyId: require('../config/env').RAZORPAY_KEY_ID };
}

async function refundCapturedPayment(payment, paymentId, reason) {
  const locked = await Payment.findOneAndUpdate(
    { _id: payment._id, status: 'succeeded' },
    { $set: { status: 'refund_pending' } },
    { returnDocument: 'after' }
  );
  if (!locked) {
    const prior = await Refund.findOne({ payment: payment._id });
    return prior;
  }
  try {
    const gatewayRefund = await razorpay.createRefund(paymentId, Math.round(locked.amount * 100), `eventify-${locked._id}`);
    const refundStatus = gatewayRefund.status === 'processed' ? 'processed' : 'pending';
    locked.status = refundStatus === 'processed' ? 'refunded' : 'refund_pending';
    await locked.save();
    return await Refund.findOneAndUpdate(
      { payment: locked._id },
      { $set: { booking: locked.booking, user: locked.user, amount: locked.amount, reason, providerRefundId: gatewayRefund.id, status: refundStatus }, $setOnInsert: { payment: locked._id } },
      { upsert: true, returnDocument: 'after' }
    );
  } catch (err) {
    locked.status = 'succeeded';
    await locked.save();
    throw err;
  }
}

async function createBooking({ user, eventId, quantity = 1, idempotencyKey }) {
  await expirePendingBookings();
  if (idempotencyKey) {
    const prior = await Booking.findOne({ user: user._id, idempotencyKey });
    if (prior) {
      const payment = await Payment.findOne({ booking: prior._id }).sort({ createdAt: -1 });
      return { booking: prior, payment, tickets: await Ticket.find({ booking: prior._id }), event: await Event.findById(prior.event), reused: true };
    }
  }
  const event = await Event.findById(eventId);
  if (!event || event.status !== 'published') throw ApiError.notFound('Event not found or not open for booking');
  if (event.startDate <= new Date()) throw ApiError.badRequest('This event has already started');
  const existing = await Booking.findOne({ user: user._id, event: event._id, status: { $in: ['pending_payment', 'confirmed'] } });
  if (existing) throw ApiError.conflict('You already have a booking attempt for this event');

  const totalAmount = Math.round(event.price * quantity * 100) / 100;
  const reserved = await reserveSeats(event._id, quantity);
  if (!reserved) {
    const left = Math.max(0, event.capacity - event.ticketsSold);
    throw ApiError.conflict(left === 0 ? 'This event is sold out' : `Only ${left} seat(s) left`);
  }
  let booking;
  try {
    booking = await Booking.create({
      user: user._id, event: event._id, quantity, unitPrice: event.price, totalAmount,
      paymentStatus: totalAmount > 0 ? 'pending' : 'free',
      status: totalAmount > 0 ? 'pending_payment' : 'confirmed', idempotencyKey,
      ...(totalAmount > 0 ? { expiresAt: new Date(Date.now() + 15 * 60_000) } : {}),
    });
  } catch (err) {
    await releaseSeats(event._id, quantity);
    if (err.code === 11000) {
      const previous = idempotencyKey && await Booking.findOne({ user: user._id, idempotencyKey });
      if (previous) return { booking: previous, payment: await Payment.findOne({ booking: previous._id }).sort({ createdAt: -1 }), tickets: await Ticket.find({ booking: previous._id }), event: reserved, reused: true };
      throw ApiError.conflict('You already have a booking attempt for this event');
    }
    throw err;
  }

  if (totalAmount === 0) {
    try {
      const tickets = await issueTickets(booking);
      return { booking, tickets, payment: null, event: reserved, reused: false };
    } catch (err) {
      await Promise.all([Booking.deleteOne({ _id: booking._id }), releaseSeats(event._id, quantity)]);
      throw err;
    }
  }

  try {
    const order = await razorpay.createOrder({
      amount: Math.round(totalAmount * 100), currency: 'INR', receipt: `ev-${booking._id}`,
      notes: { bookingId: booking._id.toString(), userId: user._id.toString() },
    });
    const payment = await Payment.create({
      booking: booking._id, user: user._id, amount: totalAmount, currency: 'INR',
      provider: 'razorpay', reference: order.id, orderId: order.id, status: 'pending',
    });
    return { booking, tickets: [], payment, event: reserved, reused: false };
  } catch (err) {
    await Promise.all([Booking.deleteOne({ _id: booking._id }), releaseSeats(event._id, quantity)]);
    throw err;
  }
}

async function verifyCheckout({ user, orderId, paymentId, signature }) {
  const payment = await Payment.findOne({ orderId, user: user._id });
  if (!payment) throw ApiError.notFound('Payment order not found');
  if (!razorpay.verifyPaymentSignature(orderId, paymentId, signature)) throw ApiError.badRequest('Payment signature verification failed');
  if (payment.status === 'succeeded') {
    const booking = await Booking.findById(payment.booking);
    return { booking, tickets: booking?.paymentStatus === 'paid' ? await issueTickets(booking) : [] };
  }
  const gatewayPayment = await razorpay.fetchPayment(paymentId);
  if (gatewayPayment.order_id !== payment.orderId) throw ApiError.badRequest('Payment order does not match');
  return confirmCapturedPayment(payment, gatewayPayment);
}

async function handleWebhook(eventName, entity) {
  if (eventName === 'refund.processed' || eventName === 'refund.failed') {
    const refundEntity = entity?.refund?.entity || entity;
    const refund = await Refund.findOne({ providerRefundId: refundEntity?.id });
    if (!refund) return;
    refund.status = eventName === 'refund.processed' ? 'processed' : 'failed';
    await refund.save();
    const linkedPayment = await Payment.findById(refund.payment);
    const linkedBooking = await Booking.findById(refund.booking);
    if (linkedPayment) {
      linkedPayment.status = eventName === 'refund.processed' ? 'refunded' : 'succeeded';
      await linkedPayment.save();
    }
    if (linkedBooking) {
      linkedBooking.paymentStatus = eventName === 'refund.processed' ? 'refunded' : 'refund_failed';
      await linkedBooking.save();
    }
    return;
  }
  const gatewayPayment = entity?.payment?.entity || entity;
  const orderId = gatewayPayment?.order_id || entity?.order?.entity?.id;
  if (!orderId) return;
  const payment = await Payment.findOne({ orderId });
  if (!payment) return;
  if (eventName === 'payment.captured' || eventName === 'order.paid') {
    if (gatewayPayment.id && gatewayPayment.status === 'captured') await confirmCapturedPayment(payment, gatewayPayment);
  } else if (eventName === 'payment.failed') {
    if (payment.status !== 'succeeded' && payment.status !== 'refunded') {
      payment.status = 'failed';
      payment.paymentId = gatewayPayment.id;
      payment.failureReason = gatewayPayment.error_description || gatewayPayment.error_reason || 'Payment failed';
      await payment.save();
      const booking = await Booking.findById(payment.booking);
      if (booking && booking.status === 'pending_payment') {
        booking.paymentStatus = 'failed';
        await booking.save();
      }
    }
  }
}

async function cancelBooking(booking, { reason, force = false } = {}) {
  if (booking.status === 'cancelled') throw ApiError.badRequest('Booking is already cancelled');
  const event = await Event.findById(booking.event);
  if (!force && event && event.startDate <= new Date()) throw ApiError.badRequest('Cannot cancel after the event has started');
  const payment = await Payment.findOne({ booking: booking._id, provider: 'razorpay', status: 'succeeded' });
  let refund = null;
  if (payment) refund = await refundCapturedPayment(payment, payment.paymentId, reason);
  booking.status = 'cancelled';
  booking.cancelledAt = new Date();
  if (refund) booking.paymentStatus = refund.status === 'processed' ? 'refunded' : 'refund_pending';
  else if (booking.paymentStatus === 'pending' || booking.paymentStatus === 'failed') booking.paymentStatus = 'cancelled';
  booking.expiresAt = undefined;
  booking.paymentAttemptLockUntil = undefined;
  await booking.save();
  await Ticket.updateMany({ booking: booking._id, status: 'valid' }, { status: 'cancelled' });
  if (event) await releaseSeats(event._id, booking.quantity);
  return { booking, refund };
}

module.exports = { createBooking, checkoutForBooking, verifyCheckout, handleWebhook, cancelBooking, issueTickets, confirmCapturedPayment, reserveSeats, releaseSeats, expirePendingBookings };
