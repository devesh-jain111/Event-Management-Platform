const router = require('express').Router();
const c = require('../controllers/eventController');
const v = require('../validators');
const validate = require('../middleware/validate');
const { protect, optionalAuth, authorize } = require('../middleware/auth');

router.get('/', v.listEvents, validate, c.list);
router.get('/categories', c.categories);
router.get('/mine', protect, authorize('organizer', 'admin'), c.mine);
router.get('/:id', v.idParam, validate, optionalAuth, c.get);
router.get('/:id/attendees', protect, authorize('organizer', 'admin'), v.idParam, validate, c.attendees);
router.post('/', protect, authorize('organizer', 'admin'), v.createEvent, validate, c.create);
router.put('/:id', protect, authorize('organizer', 'admin'), v.updateEvent, validate, c.update);
router.delete('/:id', protect, authorize('organizer', 'admin'), v.idParam, validate, c.remove);

module.exports = router;
