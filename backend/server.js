const env = require('./src/config/env');
const app = require('./app');
const { connectDB } = require('./src/config/db');
const { Booking, Ticket, Event, User } = require('./src/models');
const bookingService = require('./src/services/bookingService');
const { ensureDemoEvents } = require('./src/utils/demoEvents');

async function start() {
  await connectDB(env.MONGODB_URI);
  await Promise.all([User.syncIndexes(), Event.syncIndexes(), Booking.syncIndexes(), Ticket.syncIndexes(), require('./src/models/Payment').syncIndexes(), require('./src/models/Refund').syncIndexes()]);
  if (process.env.SEED_DEMO_EVENTS === 'true') {
    if (env.RAZORPAY_MODE !== 'test') {
      throw new Error('SEED_DEMO_EVENTS is only allowed when RAZORPAY_MODE=test');
    }
    await ensureDemoEvents();
  }
  await bookingService.expirePendingBookings();
  const expirySweep = setInterval(() => {
    bookingService.expirePendingBookings().catch((err) => console.error('Pending booking expiry failed:', err.message));
  }, 60_000);
  expirySweep.unref();
  console.log('MongoDB connected');
  app.listen(env.PORT, () => console.log(`Eventify API listening on port ${env.PORT}`));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
