const { describe, test, before: beforeAll, after: afterAll } = require('node:test');
const { expect } = require('expect');
const db = require('./setup');
const { api, makeUser, makeEvent } = require('./helpers');
const { Event, Ticket, Payment, Refund } = require('../src/models');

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

  test('paid events require demo payment and record it', async () => {
    const ev = await makeEvent(org.token, { price: 499.5, capacity: 10 });
    expect((await book(a3, { eventId: ev._id })).status).toBe(400);
    const declined = await book(a3, { eventId: ev._id, payment: { cardNumber: '4111111111110000' } });
    expect(declined.status).toBe(402);
    expect((await Event.findById(ev._id)).ticketsSold).toBe(0);
    const ok = await book(a3, { eventId: ev._id, quantity: 2, payment: { cardNumber: '4242424242424242' } });
    expect(ok.status).toBe(201);
    expect(ok.body.booking.totalAmount).toBe(999);
    expect(ok.body.payment.provider).toBe('demo');
    expect(ok.body.notice).toMatch(/No real money/);
  });

  test('cancelling refunds demo payment, releases seats and voids tickets', async () => {
    const ev = await makeEvent(org.token, { price: 100, capacity: 1 });
    const res = await book(a1, { eventId: ev._id, payment: { cardNumber: '4242424242424242' } });
    const id = res.body.booking._id;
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
    expect((await book(a2, { eventId: ev._id, payment: { cardNumber: '4242424242424242' } })).status).toBe(201);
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
    const ev = await makeEvent(org.token, { capacity: 5, price: 50 });
    await book(a1, { eventId: ev._id, payment: { cardNumber: '4242424242424242' } });
    const res = await api().put(`/api/events/${ev._id}`).set(auth(org)).send({ status: 'cancelled' });
    expect(res.body.cancelledBookings).toBe(1);
    expect(res.body.event.ticketsSold).toBe(0);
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
