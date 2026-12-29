const router = require('express').Router();
const c = require('../controllers/ticketController');
const v = require('../validators');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/mine', c.mine);
router.get('/verify/:code', authorize('organizer', 'admin'), c.verify);
router.post('/check-in', authorize('organizer', 'admin'), v.checkIn, validate, c.checkIn);
router.get('/:id', v.idParam, validate, c.get);

module.exports = router;
