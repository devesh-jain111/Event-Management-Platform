const router = require('express').Router();
const { body } = require('express-validator');
const c = require('../controllers/paymentController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');

router.post('/webhook', c.webhook);
router.post('/verify', protect, [
  body('razorpay_order_id').trim().notEmpty(),
  body('razorpay_payment_id').trim().notEmpty(),
  body('razorpay_signature').trim().notEmpty(),
], validate, c.verify);

module.exports = router;
