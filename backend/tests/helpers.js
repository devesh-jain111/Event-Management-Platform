const request = require('supertest');
const app = require('../app');
const { User } = require('../src/models');

const api = () => request(app);
let n = 0;

async function makeUser(role = 'attendee', overrides = {}) {
  n += 1;
  const email = overrides.email || `user${n}_${Date.now()}@test.dev`;
  const password = 'Password123';
  await User.create({ name: overrides.name || `User ${n}`, email, password, role });
  const res = await api().post('/api/auth/login').send({ email, password });
  return { token: res.body.token, user: res.body.user, email, password };
}

const future = (days, hours = 0) => new Date(Date.now() + days * 864e5 + hours * 36e5).toISOString();
const eventBody = (o = {}) => ({
  title: 'Test Conference',
  description: 'A test event with a sufficiently long description.',
  category: 'Technology',
  venue: 'Main Hall',
  city: 'Mumbai',
  startDate: future(10),
  endDate: future(10, 4),
  capacity: 100,
  price: 0,
  ...o,
});

async function makeEvent(token, o) {
  const res = await api().post('/api/events').set('Authorization', `Bearer ${token}`).send(eventBody(o));
  if (res.status !== 201) throw new Error(`makeEvent failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.event;
}

module.exports = { api, makeUser, makeEvent, eventBody, future };
