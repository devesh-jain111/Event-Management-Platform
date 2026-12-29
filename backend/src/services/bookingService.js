const crypto = require('crypto');
const ApiError = require('../utils/ApiError');
const { Event, Booking, Ticket, Payment, Refund } = require('../models');

const newTicketCode = () => `EVT-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
const newPaymentRef = () => `DEMO-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

/** Atomically reserve seats; returns the updated event or null when not enough seats. */
function reserveSeats(eventId, quantity) {
  return Event.findOneAndUpdate(
    {
      _id: eventId,
      status: 'published',
      $expr: { $lte: [{ $add: ['$ticketsSold', quantity] }, '$capacity'] },
    },
    { $inc: { ticketsSold: quantity } },
    { new: true }
  );
}

function releaseSeats(eventId, quantity) {
  return Event.updateOne({ _id: eventId }, { $inc: { ticketsSold: -quantity } });
}

async function createBooking({ user, eventId, quantity = 1, payment }) {
  const event = await Event.findById(eventId);
  if (!event || event.status !== 'published') throw ApiError.notFound('Event not found or not open for booking');
  if (event.startDate <= new Date()) throw ApiError.badRequest('This event has already started');

  const existing = await Booking.findOne({ user: user._id, event: event._id, status: 'confirmed' });
  if (existing) throw ApiError.conflict('You have already booked this event');

  const totalAmount = Math.round(event.price * quantity * 100) / 100;
  if (totalAmount > 0) {
    if (!payment || !payment.cardNumber) throw ApiError.badRequest('Payment details are required for paid events (demo mode)');
    // Demo rule so the failure path can be tested: cards ending in 0000 are declined.
    if (String(payment.cardNumber).endsWith('0000')) throw new ApiError(402, 'Demo payment declined');
  }

  const reserved = await reserveSeats(event._id, quantity);
  if (!reserved) {
    const left = Math.max(0, event.capacity - event.ticketsSold);
    throw ApiError.conflict(left === 0 ? 'This event is sold out' : `Only ${left} seat(s) left`);
  }

  let booking;
  try {
    booking = await Booking.create({
      user: user._id,
      event: event._id,
      quantity,
      unitPrice: event.price,
      totalAmount,
      paymentStatus: totalAmount > 0 ? 'paid' : 'free',
    });
  } catch (err) {
    await releaseSeats(event._id, quantity);
    if (err.code === 11000) throw ApiError.conflict('You have already booked this event');
    throw err;
  }

  try {
    let paymentDoc = null;
    if (totalAmount > 0) {
      paymentDoc = await Payment.create({ booking: booking._id, user: user._id, amount: totalAmount, reference: newPaymentRef() });
    }
    const tickets = await Ticket.insertMany(
      Array.from({ length: quantity }, () => ({ code: newTicketCode(), booking: booking._id, event: event._id, user: user._id }))
    );
    return { booking, tickets, payment: paymentDoc, event: reserved };
  } catch (err) {
    await Promise.all([
      Booking.deleteOne({ _id: booking._id }),
      Ticket.deleteMany({ booking: booking._id }),
      Payment.deleteMany({ booking: booking._id }),
      releaseSeats(event._id, quantity),
    ]);
    throw err;
  }
}

async function cancelBooking(booking, { reason, force = false } = {}) {
  if (booking.status === 'cancelled') throw ApiError.badRequest('Booking is already cancelled');
  const event = await Event.findById(booking.event);
  if (!force && event && event.startDate <= new Date()) throw ApiError.badRequest('Cannot cancel after the event has started');

  booking.status = 'cancelled';
  booking.cancelledAt = new Date();
  let refund = null;
  if (booking.paymentStatus === 'paid') {
    const payment = await Payment.findOne({ booking: booking._id, status: 'succeeded' });
    if (payment) {
      payment.status = 'refunded';
      await payment.save();
      refund = await Refund.create({ payment: payment._id, booking: booking._id, user: booking.user, amount: payment.amount, reason });
    }
    booking.paymentStatus = 'refunded';
  }
  await booking.save();
  await Ticket.updateMany({ booking: booking._id, status: 'valid' }, { status: 'cancelled' });
  if (event) await releaseSeats(event._id, booking.quantity);
  return { booking, refund };
}

module.exports = { createBooking, cancelBooking };
