const { describe, test, before: beforeAll, after: afterAll } = require('node:test');
const { expect } = require('expect');
const db = require('./setup');
const { api, makeUser } = require('./helpers');

let admin, attendee, organizer;
beforeAll(async () => {
  await db.start();
  [admin, attendee, organizer] = await Promise.all([makeUser('admin'), makeUser(), makeUser('organizer')]);
});
afterAll(db.stop);
const auth = (u) => ({ Authorization: `Bearer ${u.token}` });

describe('Admin', () => {
  test('non-admins are forbidden', async () => {
    expect((await api().get('/api/admin/stats').set(auth(attendee))).status).toBe(403);
    expect((await api().get('/api/admin/users').set(auth(organizer))).status).toBe(403);
    expect((await api().get('/api/admin/stats')).status).toBe(401);
  });

  test('stats and user listing', async () => {
    const s = await api().get('/api/admin/stats').set(auth(admin));
    expect(s.status).toBe(200);
    expect(s.body.stats.users).toBe(3);
    const u = await api().get('/api/admin/users?role=organizer').set(auth(admin));
    expect(u.body.users).toHaveLength(1);
  });

  test('organizer request → approval flow', async () => {
    const r = await api().post('/api/auth/organizer-request').set(auth(attendee)).send({ organization: 'Acme Events' });
    expect(r.status).toBe(200);
    expect((await api().post('/api/auth/organizer-request').set(auth(attendee)).send({ organization: 'Acme' })).status).toBe(409);
    const list = await api().get('/api/admin/organizer-requests').set(auth(admin));
    expect(list.body.users).toHaveLength(1);
    const ok = await api().patch(`/api/admin/organizer-requests/${attendee.user._id}`).set(auth(admin)).send({ decision: 'approve' });
    expect(ok.body.user.role).toBe('organizer');
    const me = await api().get('/api/auth/me').set(auth(attendee));
    expect(me.body.user.role).toBe('organizer');
  });

  test('admin changes role / disables user but not self', async () => {
    const u = await makeUser();
    const r = await api().patch(`/api/admin/users/${u.user._id}`).set(auth(admin)).send({ isActive: false });
    expect(r.body.user.isActive).toBe(false);
    expect((await api().patch(`/api/admin/users/${admin.user._id}`).set(auth(admin)).send({ role: 'attendee' })).status).toBe(400);
    expect((await api().patch(`/api/admin/users/${u.user._id}`).set(auth(admin)).send({ role: 'superuser' })).status).toBe(400);
  });

  test('lists all events and bookings', async () => {
    expect((await api().get('/api/admin/events').set(auth(admin))).status).toBe(200);
    expect((await api().get('/api/admin/bookings').set(auth(admin))).status).toBe(200);
  });

  test('unknown routes return JSON 404', async () => {
    const r = await api().get('/api/nope');
    expect(r.status).toBe(404);
    expect(r.body.success).toBe(false);
  });
});
