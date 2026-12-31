const crypto = require('node:crypto');
const { User, Event } = require('../models');

const DEMO_ORGANIZER_EMAIL = 'eventify-demo-organizer@invalid.local';
const DEMO_TITLE_PREFIX = '[TEST DEMO]';
const DAY_MS = 24 * 60 * 60 * 1000;
const at = (days, hour = 18) => {
  const date = new Date(Date.now() + days * DAY_MS);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
};

const sampleEvents = [
  ['Neon Nights Music Festival', 'Music', 'Skyline Arena', 'Mumbai', 14, 1499, 500, '1470229722913-7c0e2dbbafd3', 'A fictional sample festival for testing Eventify checkout.'],
  ['Future of AI Summit 2027', 'Technology', 'Innovation Hall', 'Bengaluru', 21, 2999, 300, '1540575467063-178a50c2df87', 'A fictional sample technology summit for testing Eventify checkout.'],
  ['Founders Breakfast Meetup', 'Business', 'The Daily Grind Café', 'Delhi', 7, 0, 40, '1511578314322-379afb476865', 'A fictional free sample event for testing Eventify bookings.'],
  ['City Marathon 10K', 'Sports', 'Marine Drive Start Line', 'Mumbai', 30, 799, 1000, '1452626038306-9aae5e071dd3', 'A fictional sample run for testing Eventify checkout.'],
  ['Modern Art Showcase', 'Arts', 'Gallery 9', 'Jaipur', 10, 299, 120, '1531058020387-3be344556be6', 'A fictional sample exhibition for testing Eventify checkout.'],
  ['Street Food Carnival', 'Food', 'Riverside Grounds', 'Pune', 5, 0, 800, '1555939594-58d7cb561ad1', 'A fictional free sample event for testing Eventify bookings.'],
  ['Full-Stack Bootcamp Weekend', 'Education', 'Code Campus', 'Hyderabad', 18, 999, 60, '1517694712202-14dd9538aa97', 'A fictional sample workshop for testing Eventify checkout.'],
  ['Sunrise Yoga Retreat', 'Health', 'Lakeview Park', 'Udaipur', 12, 499, 80, '1506126613408-eca07ce68773', 'A fictional sample retreat for testing Eventify checkout.'],
];

async function ensureDemoEvents() {
  let organizer = await User.findOne({ email: DEMO_ORGANIZER_EMAIL });
  if (!organizer) {
    organizer = await User.create({
      name: 'Eventify Test Demo Organizer',
      email: DEMO_ORGANIZER_EMAIL,
      password: crypto.randomBytes(48).toString('hex'),
      role: 'organizer',
    });
  }

  for (const [name, category, venue, city, inDays, price, capacity, imageId, description] of sampleEvents) {
    const title = `${DEMO_TITLE_PREFIX} ${name}`;
    await Event.updateOne(
      { title, city, organizer: organizer._id },
      {
        $setOnInsert: {
          title,
          category,
          venue,
          city,
          price,
          capacity,
          imageUrl: `https://images.unsplash.com/photo-${imageId}?auto=format&fit=crop&w=1200&q=70`,
          description: `${description} This listing is fictional and is not a real-world event.`,
          startDate: at(inDays),
          endDate: new Date(at(inDays).getTime() + 4 * 60 * 60 * 1000),
          organizer: organizer._id,
          status: 'published',
        },
      },
      { upsert: true }
    );
  }
  console.log(`Ensured ${sampleEvents.length} clearly labeled test demo events`);
}

module.exports = { ensureDemoEvents };
