const router = require('express').Router();
const c = require('../controllers/bookingController');
const v = require('../validators');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');

router.use(protect);
router.post('/', v.createBooking, validate, c.create);
router.get('/mine', c.mine);
router.post('/:id/checkout', v.idParam, validate, c.checkout);
router.get('/:id', v.idParam, validate, c.get);
router.patch('/:id/cancel', v.idParam, validate, c.cancel);

module.exports = router;
