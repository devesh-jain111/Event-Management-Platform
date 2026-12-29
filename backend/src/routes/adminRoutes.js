const router = require('express').Router();
const c = require('../controllers/adminController');
const v = require('../validators');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));
router.get('/stats', c.stats);
router.get('/users', c.users);
router.patch('/users/:id', v.updateUser, validate, c.updateUser);
router.get('/organizer-requests', c.organizerRequests);
router.patch('/organizer-requests/:id', v.reviewOrganizer, validate, c.reviewOrganizer);
router.get('/events', c.events);
router.get('/bookings', c.bookings);

module.exports = router;
