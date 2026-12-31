const router = require('express').Router();
const { dbStatus } = require('../config/db');

router.get('/health', (req, res) => {
  const db = dbStatus();
  res.status(db === 'connected' ? 200 : 503).json({
    success: db === 'connected',
    status: db === 'connected' ? 'ok' : 'degraded',
    database: db,
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});
router.use('/auth', require('./authRoutes'));
router.use('/events', require('./eventRoutes'));
router.use('/bookings', require('./bookingRoutes'));
router.use('/payments', require('./paymentRoutes'));
router.use('/tickets', require('./ticketRoutes'));
router.use('/admin', require('./adminRoutes'));

module.exports = router;
