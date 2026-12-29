const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const c = require('../controllers/authController');
const v = require('../validators');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const env = require('../config/env');

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: env.NODE_ENV === 'test' ? 10000 : 50, standardHeaders: true, legacyHeaders: false });

router.post('/register', authLimiter, v.register, validate, c.register);
router.post('/login', authLimiter, v.login, validate, c.login);
router.get('/me', protect, c.me);
router.post('/organizer-request', protect, v.organizerRequest, validate, c.requestOrganizer);

module.exports = router;
