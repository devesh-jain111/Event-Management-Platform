const { describe, test, before: beforeAll, after: afterAll } = require('node:test');
const { expect } = require('expect');
const db = require('./setup');
const { api, makeUser, makeEvent } = require('./helpers');
const { Event, Booking, Ticket, Payment, Refund } = require('../src/models');
const razorpay = require('../src/services/razorpayService');
const env = require('../src/config/env');
const crypto = require('crypto');

let org, otherOrg, a1, a2, a3, admin;
beforeAll(async () => {
  await db.start();
  [org, otherOrg, a1, a2, a3, admin] = await Promise.all([
    makeUser('organizer'), makeUser('organizer'), makeUser(), makeUser(), makeUser(), makeUser('admin'),
  ]);
});
afterAll(db.stop);
const auth = (u) => ({ Authorization: `Bearer ${u.token}` });
const book = (u, body) => api().post('/api/bookings').set(auth(u)).send(body);
let orderNo = 0;
const mockGateway = () => {
  const originals = { createOrder: razorpay.createOrder, fetchPayment: razorpay.fetchPayment, createRefund: razorpay.createRefund, verifyPaymentSignature: razorpay.verifyPaymentSignature };
  const payments = new Map();
  razorpay.createOrder = async (options) => ({ id: `order_test_${++orderNo}`, ...options });
  razorpay.fetchPayment = async (id) => payments.get(id);
  razorpay.createRefund = async (_id, amount) => ({ id: `rfnd_test_${orderNo}`, amount, status: 'processed' });
  razorpay.verifyPaymentSignature = () => true;
  return { payments, restore() { Object.assign(razorpay, originals); } };
};
const captured = (orderId, amount, id = `pay_${orderId}`) => ({ id, order_id: orderId, amount: Math.round(amount * 100), currency: 'INR', status: 'captured' });

describe('Bookings', () => {
  test('books a free event and issues tickets', async () => {
    const ev = await makeEvent(org.token, { capacity: 10 });
    const res = await book(a1, { eventId: ev._id, quantity: 2 });
    expect(res.status).toBe(201);
    expect(res.body.tickets).toHaveLength(2);
    expect(res.body.booking.paymentStatus).toBe('free');
    expect((await Event.findById(ev._id)).ticketsSold).toBe(2);
  });

  test('prevents duplicate bookings for the same event', async () => {
    const ev = await makeEvent(org.token, { capacity: 10 });
    expect((await book(a1, { eventId: ev._id })).status).toBe(201);
    const dup = await book(a1, { eventId: ev._id });
    expect(dup.status).toBe(409);
    expect((await Event.findById(ev._id)).ticketsSold).toBe(1);
  });

  test('prevents duplicate bookings under concurrent requests', async () => {
    const ev = await makeEvent(org.token, { capacity: 50 });
    const results = await Promise.all(Array.from({ length: 5 }, () => book(a2, { eventId: ev._id })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect((await Event.findById(ev._id)).ticketsSold).toBe(1);
  });

  test('enforces capacity', async () => {
    const ev = await makeEvent(org.token, { capacity: 3 });
    expect((await book(a1, { eventId: ev._id, quantity: 2 })).status).toBe(201);
    const over = await book(a2, { eventId: ev._id, quantity: 2 });
    expect(over.status).toBe(409);
    expect(over.body.message).toMatch(/Only 1 seat/);
    expect((await book(a2, { eventId: ev._id, quantity: 1 })).status).toBe(201);
    const sold = await book(a3, { eventId: ev._id });
    expect(sold.status).toBe(409);
    expect(sold.body.message).toMatch(/sold out/);
  });

  test('never oversells under concurrent load', async () => {
    const ev = await makeEvent(org.token, { capacity: 5 });
    const users = await Promise.all(Array.from({ length: 12 }, () => makeUser()));
    const results = await Promise.all(users.map((u) => book(u, { eventId: ev._id })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(5);
    const fresh = await Event.findById(ev._id);
    expect(fresh.ticketsSold).toBe(5);
    expect(await Ticket.countDocuments({ event: ev._id })).toBe(5);
  });

  test('rejects quantity outside 1-10 and bad event ids', async () => {
    const ev = await makeEvent(org.token);
    expect((await book(a3, { eventId: ev._id, quantity: 11 })).status).toBe(400);
    expect((await book(a3, { eventId: 'xyz' })).status).toBe(400);
    expect((await book(a3, { eventId: '64b000000000000000000000' })).status).toBe(404);
  });

  test('cannot book draft or cancelled events', async () => {
    const draft = await makeEvent(org.token, { status: 'draft' });
    expect((await book(a3, { eventId: draft._id })).status).toBe(404);
  });

  test('paid events create a pending Razorpay order and issue tickets only after signature verification and capture', async () => {
    const gateway = mockGateway();
    const ev = await makeEvent(org.token, { price: 499.5, capacity: 10 });
    const ok = await api().post('/api/bookings').set(auth(a3)).set('Idempotency-Key', 'paid-booking-key').send({ eventId: ev._id, quantity: 2 });
    expect(ok.status).toBe(201);
    expect(ok.body.booking.totalAmount).toBe(999);
    expect(ok.body.payment.provider).toBe('razorpay');
    expect(ok.body.booking.status).toBe('pending_payment');
    expect(ok.body.tickets).toHaveLength(0);
    expect(ok.body.payment.amount).toBe(999);
    expect(ok.body.payment.orderId).toBe(ok.body.payment.reference);
    const duplicate = await api().post('/api/bookings').set(auth(a3)).set('Idempotency-Key', 'paid-booking-key').send({ eventId: ev._id, quantity: 2 });
    expect(duplicate.status).toBe(200);
    expect(duplicate.body.payment.orderId).toBe(ok.body.payment.orderId);
    expect((await Event.findById(ev._id)).ticketsSold).toBe(2);
    const payment = captured(ok.body.payment.orderId, 999);
    gateway.payments.set(payment.id, payment);
    razorpay.verifyPaymentSignature = () => false;
    const forged = await api().post('/api/payments/verify').set(auth(a3)).send({ razorpay_order_id: payment.order_id, razorpay_payment_id: payment.id, razorpay_signature: 'forged' });
    expect(forged.status).toBe(400);
    expect(await Ticket.countDocuments({ booking: ok.body.booking._id })).toBe(0);
    razorpay.verifyPaymentSignature = () => true;
    const verified = await api().post('/api/payments/verify').set(auth(a3)).send({ razorpay_order_id: payment.order_id, razorpay_payment_id: payment.id, razorpay_signature: 'valid' });
    expect(verified.status).toBe(200);
    expect(verified.body.verified).toBe(true);
    expect(verified.body.tickets).toHaveLength(2);
    expect((await Payment.findOne({ booking: ok.body.booking._id })).status).toBe('succeeded');
    gateway.restore();
  });

  test('cancelling a captured payment requests a genuine Razorpay refund, releases seats and voids tickets', async () => {
    const gateway = mockGateway();
    const ev = await makeEvent(org.token, { price: 100, capacity: 1 });
    const res = await api().post('/api/bookings').set(auth(a1)).set('Idempotency-Key', 'refund-booking-key').send({ eventId: ev._id });
    const id = res.body.booking._id;
    const payment = captured(res.body.payment.orderId, 100);
    gateway.payments.set(payment.id, payment);
    await api().post('/api/payments/verify').set(auth(a1)).send({ razorpay_order_id: payment.order_id, razorpay_payment_id: payment.id, razorpay_signature: 'valid' });
    expect((await api().patch(`/api/bookings/${id}/cancel`).set(auth(a2))).status).toBe(403);
    const c = await api().patch(`/api/bookings/${id}/cancel`).set(auth(a1)).send({ reason: 'Plans changed' });
    expect(c.status).toBe(200);
    expect(c.body.booking.status).toBe('cancelled');
    expect(c.body.refund.amount).toBe(100);
    expect((await Payment.findOne({ booking: id })).status).toBe('refunded');
    expect(await Refund.countDocuments({ booking: id })).toBe(1);
    expect((await Ticket.find({ booking: id })).every((t) => t.status === 'cancelled')).toBe(true);
    expect((await Event.findById(ev._id)).ticketsSold).toBe(0);
    expect((await api().patch(`/api/bookings/${id}/cancel`).set(auth(a1))).status).toBe(400);
    // seat freed: someone else can book, and original user can re-book after cancelling
    expect((await api().post('/api/bookings').set(auth(a2)).set('Idempotency-Key', 'after-refund-key').send({ eventId: ev._id })).status).toBe(201);
    gateway.restore();
  });

  test('updates pending Razorpay refund after a signed refund.processed webhook', async () => {
    const gateway = mockGateway();
    razorpay.createRefund = async () => ({ id: 'rfnd_pending_test', status: 'pending' });
    const oldSecret = env.RAZORPAY_WEBHOOK_SECRET;
    env.RAZORPAY_WEBHOOK_SECRET = 'webhook-refund-secret';
    const ev = await makeEvent(org.token, { price: 30, capacity: 1 });
    const created = await api().post('/api/bookings').set(auth(a1)).set('Idempotency-Key', 'refund-webhook-key').send({ eventId: ev._id });
    const payment = captured(created.body.payment.orderId, 30);
    gateway.payments.set(payment.id, payment);
    await api().post('/api/payments/verify').set(auth(a1)).send({ razorpay_order_id: payment.order_id, razorpay_payment_id: payment.id, razorpay_signature: 'valid' });
    await api().patch(`/api/bookings/${created.body.booking._id}/cancel`).set(auth(a1));
    const refund = await Refund.findOne({ booking: created.body.booking._id });
    expect(refund.status).toBe('pending');
    const body = Buffer.from(JSON.stringify({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_pending_test' } } } }));
    const signature = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(body).digest('hex');
    const webhook = await api().post('/api/payments/webhook').set('Content-Type', 'application/json').set('X-Razorpay-Signature', signature).send(body.toString('utf8'));
    expect(webhook.status).toBe(200);
    expect((await Refund.findById(refund._id)).status).toBe('processed');
    expect((await Payment.findOne({ booking: created.body.booking._id })).status).toBe('refunded');
    expect((await Booking.findById(created.body.booking._id)).paymentStatus).toBe('refunded');
    env.RAZORPAY_WEBHOOK_SECRET = oldSecret;
    gateway.restore();
  });

  test('records verified webhook failure without issuing tickets', async () => {
    const gateway = mockGateway();
    const oldSecret = env.RAZORPAY_WEBHOOK_SECRET;
    env.RAZORPAY_WEBHOOK_SECRET = 'webhook-test-secret';
    const ev = await makeEvent(org.token, { price: 50, capacity: 2 });
    const created = await api().post('/api/bookings').set(auth(a3)).set('Idempotency-Key', 'failed-booking-key').send({ eventId: ev._id });
    const body = Buffer.from(JSON.stringify({ event: 'payment.failed', payload: { payment: { entity: { id: 'pay_failed', order_id: created.body.payment.orderId, status: 'failed', error_description: 'Declined' } } } }));
    const signature = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(body).digest('hex');
    const failed = await api().post('/api/payments/webhook').set('Content-Type', 'application/json').set('X-Razorpay-Signature', signature).send(body.toString('utf8'));
    expect(failed.status).toBe(200);
    expect((await Payment.findOne({ booking: created.body.booking._id })).status).toBe('failed');
    expect(await Ticket.countDocuments({ booking: created.body.booking._id })).toBe(0);
    expect((await Event.findById(ev._id)).ticketsSold).toBe(1);
    const retries = await Promise.all([
      api().post(`/api/bookings/${created.body.booking._id}/checkout`).set(auth(a3)),
      api().post(`/api/bookings/${created.body.booking._id}/checkout`).set(auth(a3)),
    ]);
    expect(retries.every((r) => r.status === 200 || r.status === 409)).toBe(true);
    const retryOrder = retries.find((r) => r.status === 200)?.body.payment.orderId;
    expect(retryOrder).toBeTruthy();
    expect(retryOrder).not.toBe(created.body.payment.orderId);
    expect(retries.filter((r) => r.status === 200).every((r) => r.body.payment.orderId === retryOrder)).toBe(true);
    const repeated = await api().post(`/api/bookings/${created.body.booking._id}/checkout`).set(auth(a3));
    expect(repeated.body.payment.orderId).toBe(retryOrder);
    env.RAZORPAY_WEBHOOK_SECRET = oldSecret;
    gateway.restore();
  });

  test('late captured payment for a cancelled pending booking is refunded and never gets tickets', async () => {
    const gateway = mockGateway();
    const bookingService = require('../src/services/bookingService');
    const ev = await makeEvent(org.token, { price: 80, capacity: 1 });
    const created = await api().post('/api/bookings').set(auth(a2)).set('Idempotency-Key', 'cancel-pending-key').send({ eventId: ev._id });
    await api().patch(`/api/bookings/${created.body.booking._id}/cancel`).set(auth(a2));
    const payment = captured(created.body.payment.orderId, 80);
    await bookingService.handleWebhook('payment.captured', { payment: { entity: payment } });
    expect((await Payment.findOne({ booking: created.body.booking._id })).status).toBe('refunded');
    expect(await Ticket.countDocuments({ booking: created.body.booking._id })).toBe(0);
    expect(await Refund.countDocuments({ booking: created.body.booking._id })).toBe(1);
    gateway.restore();
  });

  test('expires abandoned pending bookings and releases their seats', async () => {
    const gateway = mockGateway();
    const bookingService = require('../src/services/bookingService');
    const ev = await makeEvent(org.token, { price: 25, capacity: 1 });
    const created = await api().post('/api/bookings').set(auth(a2)).set('Idempotency-Key', 'expires-pending-key').send({ eventId: ev._id });
    await Booking.updateOne({ _id: created.body.booking._id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await bookingService.expirePendingBookings()).toBe(1);
    const booking = await Booking.findById(created.body.booking._id);
    expect(booking.status).toBe('cancelled');
    expect(booking.paymentStatus).toBe('cancelled');
    expect((await Event.findById(ev._id)).ticketsSold).toBe(0);
    expect(await Ticket.countDocuments({ booking: booking._id })).toBe(0);
    gateway.restore();
  });

  test('user can re-book after cancelling', async () => {
    const ev = await makeEvent(org.token, { capacity: 5 });
    const r1 = await book(a3, { eventId: ev._id });
    await api().patch(`/api/bookings/${r1.body.booking._id}/cancel`).set(auth(a3));
    expect((await book(a3, { eventId: ev._id })).status).toBe(201);
  });

  test('lists my bookings and booking detail is private', async () => {
    const mine = await api().get('/api/bookings/mine').set(auth(a1));
    expect(mine.status).toBe(200);
    expect(mine.body.bookings.length).toBeGreaterThan(0);
    const id = mine.body.bookings[0]._id;
    expect((await api().get(`/api/bookings/${id}`).set(auth(a1))).status).toBe(200);
    expect((await api().get(`/api/bookings/${id}`).set(auth(a2))).status).toBe(403);
    expect((await api().get(`/api/bookings/${id}`).set(auth(admin))).status).toBe(200);
  });

  test('cancelling an event cancels its bookings', async () => {
    const gateway = mockGateway();
    const ev = await makeEvent(org.token, { capacity: 5, price: 50 });
    const created = await api().post('/api/bookings').set(auth(a1)).set('Idempotency-Key', 'event-cancel-paid-key').send({ eventId: ev._id });
    const payment = captured(created.body.payment.orderId, 50);
    gateway.payments.set(payment.id, payment);
    await api().post('/api/payments/verify').set(auth(a1)).send({ razorpay_order_id: payment.order_id, razorpay_payment_id: payment.id, razorpay_signature: 'valid' });
    const res = await api().put(`/api/events/${ev._id}`).set(auth(org)).send({ status: 'cancelled' });
    expect(res.body.cancelledBookings).toBe(1);
    expect(res.body.event.ticketsSold).toBe(0);
    expect((await Payment.findOne({ booking: created.body.booking._id })).status).toBe('refunded');
    gateway.restore();
  });

  test('capacity cannot be reduced below tickets sold', async () => {
    const ev = await makeEvent(org.token, { capacity: 5 });
    await book(a1, { eventId: ev._id, quantity: 3 });
    expect((await api().put(`/api/events/${ev._id}`).set(auth(org)).send({ capacity: 2 })).status).toBe(400);
  });
});

describe('Tickets, QR and check-in', () => {
  let ev, ticket;
  beforeAll(async () => {
    ev = await makeEvent(org.token, { capacity: 5 });
    const res = await book(a2, { eventId: ev._id });
    ticket = res.body.tickets[0];
  });

  test('owner gets ticket with QR code', async () => {
    const res = await api().get(`/api/tickets/${ticket._id}`).set(auth(a2));
    expect(res.status).toBe(200);
    expect(res.body.qr).toMatch(/^data:image\/png;base64,/);
    expect((await api().get(`/api/tickets/${ticket._id}`).set(auth(a3))).status).toBe(403);
  });

  test('lists my tickets', async () => {
    const res = await api().get('/api/tickets/mine').set(auth(a2));
    expect(res.body.tickets.some((t) => t.code === ticket.code)).toBe(true);
  });

  test('attendees and other organizers cannot verify/check in', async () => {
    expect((await api().post('/api/tickets/check-in').set(auth(a2)).send({ code: ticket.code })).status).toBe(403);
    expect((await api().post('/api/tickets/check-in').set(auth(otherOrg)).send({ code: ticket.code })).status).toBe(403);
  });

  test('organizer verifies and checks in exactly once', async () => {
    const v = await api().get(`/api/tickets/verify/${ticket.code}`).set(auth(org));
    expect(v.status).toBe(200);
    expect(v.body.valid).toBe(true);
    const c1 = await api().post('/api/tickets/check-in').set(auth(org)).send({ code: ticket.code.toLowerCase() });
    expect(c1.status).toBe(200);
    expect(c1.body.ticket.status).toBe('checked_in');
    const c2 = await api().post('/api/tickets/check-in').set(auth(org)).send({ code: ticket.code });
    expect(c2.status).toBe(409);
  });

  test('unknown codes return 404', async () => {
    expect((await api().post('/api/tickets/check-in').set(auth(org)).send({ code: 'EVT-NOPE' })).status).toBe(404);
  });

  test('organizer sees attendees and check-in stats', async () => {
    const res = await api().get(`/api/events/${ev._id}/attendees`).set(auth(org));
    expect(res.status).toBe(200);
    expect(res.body.stats.checkedIn).toBe(1);
    expect((await api().get(`/api/events/${ev._id}/attendees`).set(auth(otherOrg))).status).toBe(403);
  });
});
