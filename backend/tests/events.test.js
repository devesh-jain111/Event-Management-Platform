const { describe, test, before: beforeAll, after: afterAll } = require('node:test');
const { expect } = require('expect');
const db = require('./setup');
const { api, makeUser, makeEvent, eventBody, future } = require('./helpers');

let org, org2, attendee, admin;
beforeAll(async () => {
  await db.start();
  [org, org2, attendee, admin] = await Promise.all([makeUser('organizer'), makeUser('organizer'), makeUser('attendee'), makeUser('admin')]);
});
afterAll(db.stop);
const auth = (u) => ({ Authorization: `Bearer ${u.token}` });

describe('Events CRUD + authorization', () => {
  test('attendees cannot create events', async () => {
    const res = await api().post('/api/events').set(auth(attendee)).send(eventBody());
    expect(res.status).toBe(403);
  });

  test('unauthenticated users cannot create events', async () => {
    expect((await api().post('/api/events').send(eventBody())).status).toBe(401);
  });

  test('organizer creates an event', async () => {
    const res = await api().post('/api/events').set(auth(org)).send(eventBody({ title: 'Org Event' }));
    expect(res.status).toBe(201);
    expect(res.body.event.seatsLeft).toBe(100);
  });

  test('validates event fields', async () => {
    const res = await api().post('/api/events').set(auth(org)).send(eventBody({ category: 'Nope', capacity: 0 }));
    expect(res.status).toBe(400);
    const res2 = await api().post('/api/events').set(auth(org)).send(eventBody({ startDate: future(5), endDate: future(4) }));
    expect(res2.status).toBe(400);
    const res3 = await api().post('/api/events').set(auth(org)).send(eventBody({ startDate: future(-2), endDate: future(-1) }));
    expect(res3.status).toBe(400);
  });

  test('other organizers cannot edit or delete; admins can', async () => {
    const ev = await makeEvent(org.token, { title: 'Owned' });
    expect((await api().put(`/api/events/${ev._id}`).set(auth(org2)).send({ title: 'Hacked' })).status).toBe(403);
    expect((await api().delete(`/api/events/${ev._id}`).set(auth(org2))).status).toBe(403);
    const upd = await api().put(`/api/events/${ev._id}`).set(auth(org)).send({ title: 'Owned v2', price: 250 });
    expect(upd.status).toBe(200);
    expect(upd.body.event.title).toBe('Owned v2');
    expect((await api().put(`/api/events/${ev._id}`).set(auth(admin)).send({ title: 'Admin edit' })).status).toBe(200);
    expect((await api().delete(`/api/events/${ev._id}`).set(auth(admin))).status).toBe(200);
    expect((await api().get(`/api/events/${ev._id}`)).status).toBe(404);
  });

  test('draft events are hidden from the public', async () => {
    const ev = await makeEvent(org.token, { title: 'Secret Draft', status: 'draft' });
    expect((await api().get(`/api/events/${ev._id}`)).status).toBe(404);
    expect((await api().get(`/api/events/${ev._id}`).set(auth(org))).status).toBe(200);
    const list = await api().get('/api/events?q=Secret');
    expect(list.body.events).toHaveLength(0);
  });

  test('invalid ids return 400', async () => {
    expect((await api().get('/api/events/not-an-id')).status).toBe(400);
  });

  test('organizer sees own events via /mine', async () => {
    const res = await api().get('/api/events/mine').set(auth(org2));
    expect(res.status).toBe(200);
    expect(res.body.events.every((e) => e.organizer === org2.user._id)).toBe(true);
  });
});

describe('Search and filters', () => {
  beforeAll(async () => {
    await makeEvent(org.token, { title: 'Jazz Evening', category: 'Music', city: 'Pune', price: 500 });
    await makeEvent(org.token, { title: 'Rock Night', category: 'Music', city: 'Delhi', price: 1500 });
    await makeEvent(org.token, { title: 'Startup Pitch', category: 'Business', city: 'Pune', price: 0, description: 'Founders pitch to jazz-loving investors.' });
  });

  test('text search matches title or description', async () => {
    const res = await api().get('/api/events?q=jazz');
    expect(res.status).toBe(200);
    expect(res.body.events.map((e) => e.title).sort()).toEqual(['Jazz Evening', 'Startup Pitch']);
  });

  test('category filter', async () => {
    const res = await api().get('/api/events?category=Music');
    expect(res.body.events.every((e) => e.category === 'Music')).toBe(true);
    expect(res.body.events.length).toBe(2);
  });

  test('city + price filters and sort', async () => {
    const res = await api().get('/api/events?city=pune&maxPrice=600&sort=-price');
    expect(res.body.events.map((e) => e.title)).toEqual(['Jazz Evening', 'Startup Pitch']);
  });

  test('pagination', async () => {
    const res = await api().get('/api/events?limit=2&page=1');
    expect(res.body.events.length).toBe(2);
    expect(res.body.pagination.total).toBeGreaterThanOrEqual(3);
  });

  test('rejects invalid category filter', async () => {
    expect((await api().get('/api/events?category=Nope')).status).toBe(400);
  });

  test('regex special characters are escaped', async () => {
    const res = await api().get('/api/events?q=' + encodeURIComponent('.*('));
    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(0);
  });
});
