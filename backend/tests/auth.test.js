const { describe, test, before: beforeAll, after: afterAll } = require('node:test');
const { expect } = require('expect');
const db = require('./setup');
const { api, makeUser } = require('./helpers');

beforeAll(db.start);
afterAll(db.stop);

describe('Auth', () => {
  test('registers an attendee and returns a JWT', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'Jane', email: 'jane@test.dev', password: 'Password123' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe('attendee');
    expect(res.body.user.password).toBeUndefined();
  });

  test('ignores role escalation attempts in public registration', async () => {
    for (const role of ['admin', 'organizer']) {
      const res = await api().post('/api/auth/register').send({ name: 'Mallory', email: `mal-${role}@test.dev`, password: 'Password123', role });
      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('attendee');
    }
  });

  test('rejects duplicate email', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'Jane', email: 'JANE@test.dev', password: 'Password123' });
    expect(res.status).toBe(409);
  });

  test('validates input', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'J', email: 'bad', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.details.length).toBeGreaterThanOrEqual(3);
  });

  test('logs in and rejects wrong password', async () => {
    const ok = await api().post('/api/auth/login').send({ email: 'jane@test.dev', password: 'Password123' });
    expect(ok.status).toBe(200);
    const bad = await api().post('/api/auth/login').send({ email: 'jane@test.dev', password: 'wrongpass1' });
    expect(bad.status).toBe(401);
  });

  test('stores bcrypt-hashed passwords', async () => {
    const { User } = require('../src/models');
    const u = await User.findOne({ email: 'jane@test.dev' }).select('+password');
    expect(u.password).toMatch(/^\$2[aby]\$12\$/);
  });

  test('/me requires a valid token', async () => {
    expect((await api().get('/api/auth/me')).status).toBe(401);
    expect((await api().get('/api/auth/me').set('Authorization', 'Bearer nonsense')).status).toBe(401);
    const { token } = await makeUser();
    const res = await api().get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  test('disabled users cannot use their token', async () => {
    const { token, user } = await makeUser();
    const { User } = require('../src/models');
    await User.updateOne({ _id: user._id }, { isActive: false });
    expect((await api().get('/api/auth/me').set('Authorization', `Bearer ${token}`)).status).toBe(401);
  });

  test('health endpoint reports database connection', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.database).toBe('connected');
  });
});
