const env = require('./src/config/env');
const app = require('./app');
const { connectDB } = require('./src/config/db');
const { Booking, Ticket, Event, User } = require('./src/models');

async function start() {
  await connectDB(env.MONGODB_URI);
  await Promise.all([User.syncIndexes(), Event.syncIndexes(), Booking.syncIndexes(), Ticket.syncIndexes()]);
  console.log('MongoDB connected');
  app.listen(env.PORT, () => console.log(`Eventify API listening on port ${env.PORT}`));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
