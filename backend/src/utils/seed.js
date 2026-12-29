/* Seeds fictional demo data. Usage: npm run seed  (uses MONGODB_URI from .env) */
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const { User, Event, Booking, Ticket, Payment, Refund } = require('../models');

const DEMO_PASSWORD = 'Demo@12345';
const day = 24 * 60 * 60 * 1000;
const at = (days, hour = 18) => {
  const d = new Date(Date.now() + days * day);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
};

async function seed({ reset = true } = {}) {
  if (reset) {
    await Promise.all([User, Event, Booking, Ticket, Payment, Refund].map((M) => M.deleteMany({})));
  }
  const admin = await User.create({ name: 'Ava Admin', email: 'admin@eventify.demo', password: DEMO_PASSWORD, role: 'admin' });
  const org = await User.create({ name: 'Oliver Organizer', email: 'organizer@eventify.demo', password: DEMO_PASSWORD, role: 'organizer' });
  await User.create({ name: 'Aria Attendee', email: 'attendee@eventify.demo', password: DEMO_PASSWORD, role: 'attendee' });

  const img = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=70`;
  const events = [
    ['Neon Nights Music Festival', 'Music', 'Skyline Arena', 'Mumbai', 14, 1499, 500, img('1470229722913-7c0e2dbbafd3'), 'A three-stage open-air festival featuring indie, electronic and fusion acts under the city lights.'],
    ['Future of AI Summit 2027', 'Technology', 'Innovation Hall', 'Bengaluru', 21, 2999, 300, img('1540575467063-178a50c2df87'), 'Keynotes, panels and hands-on workshops on applied AI, agents and responsible deployment.'],
    ['Founders Breakfast Meetup', 'Business', 'The Daily Grind Café', 'Delhi', 7, 0, 40, img('1511578314322-379afb476865'), 'An informal morning meetup for early-stage founders to swap stories, tips and contacts.'],
    ['City Marathon 10K', 'Sports', 'Marine Drive Start Line', 'Mumbai', 30, 799, 1000, img('1452626038306-9aae5e071dd3'), 'A scenic 10K run along the seafront with timing chips, medals and a finish-line party.'],
    ['Modern Art Showcase', 'Arts', 'Gallery 9', 'Jaipur', 10, 299, 120, img('1531058020387-3be344556be6'), 'Curated exhibition of contemporary painters and sculptors with a guided evening walkthrough.'],
    ['Street Food Carnival', 'Food', 'Riverside Grounds', 'Pune', 5, 0, 800, img('1555939594-58d7cb561ad1'), 'Fifty stalls of regional street food, live music and cooking demos for the whole family.'],
    ['Full-Stack Bootcamp Weekend', 'Education', 'Code Campus', 'Hyderabad', 18, 999, 60, img('1517694712202-14dd9538aa97'), 'Two intensive days building a MERN app from scratch with mentors and code reviews.'],
    ['Sunrise Yoga Retreat', 'Health', 'Lakeview Park', 'Udaipur', 12, 499, 80, img('1506126613408-eca07ce68773'), 'A calm morning of guided yoga, breathwork and a healthy breakfast by the lake.'],
  ];
  const created = await Event.insertMany(
    events.map(([title, category, venue, city, inDays, price, capacity, imageUrl, description]) => ({
      title, category, venue, city, price, capacity, imageUrl, description,
      startDate: at(inDays), endDate: new Date(at(inDays).getTime() + 4 * 60 * 60 * 1000),
      organizer: org._id, status: 'published',
    }))
  );
  return { admin, org, events: created };
}

if (require.main === module) {
  connectDB(env.MONGODB_URI)
    .then(() => seed())
    .then(({ events }) => {
      console.log(`Seeded 3 demo users (password ${DEMO_PASSWORD}) and ${events.length} events.`);
      return disconnectDB();
    })
    .catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { seed, DEMO_PASSWORD };
