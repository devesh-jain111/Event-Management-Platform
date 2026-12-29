const { body, param, query } = require('express-validator');
const { CATEGORIES } = require('../models/Event');

const objectId = (field) => param(field).isMongoId().withMessage(`Invalid ${field}`);

exports.register = [
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters'),
  body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail({ gmail_remove_dots: false }),
  body('password').isLength({ min: 8, max: 128 }).withMessage('Password must be at least 8 characters'),
];

exports.login = [
  body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail({ gmail_remove_dots: false }),
  body('password').notEmpty().withMessage('Password is required'),
];

exports.organizerRequest = [
  body('organization').trim().isLength({ min: 2, max: 120 }).withMessage('Organization must be 2-120 characters'),
  body('message').optional().trim().isLength({ max: 500 }),
];

const eventFields = (optional) => {
  const o = (chain) => (optional ? chain.optional() : chain);
  return [
    o(body('title')).trim().isLength({ min: 3, max: 140 }).withMessage('Title must be 3-140 characters'),
    o(body('description')).trim().isLength({ min: 10, max: 5000 }).withMessage('Description must be 10-5000 characters'),
    o(body('category')).isIn(CATEGORIES).withMessage(`Category must be one of: ${CATEGORIES.join(', ')}`),
    o(body('venue')).trim().isLength({ min: 2, max: 200 }).withMessage('Venue is required'),
    o(body('city')).trim().isLength({ min: 2, max: 80 }).withMessage('City is required'),
    o(body('startDate')).isISO8601().withMessage('Start date must be a valid date').toDate(),
    o(body('endDate')).isISO8601().withMessage('End date must be a valid date').toDate(),
    o(body('capacity')).isInt({ min: 1, max: 100000 }).withMessage('Capacity must be between 1 and 100000').toInt(),
    o(body('price')).isFloat({ min: 0, max: 1000000 }).withMessage('Price must be 0 or more').toFloat(),
    body('imageUrl').optional({ values: 'falsy' }).isURL().withMessage('Image URL must be a valid URL'),
    body('status').optional().isIn(['draft', 'published', 'cancelled']).withMessage('Invalid status'),
  ];
};
exports.createEvent = eventFields(false);
exports.updateEvent = [objectId('id'), ...eventFields(true)];

exports.listEvents = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 50 }).toInt(),
  query('category').optional().isIn(CATEGORIES).withMessage('Invalid category'),
  query('minPrice').optional().isFloat({ min: 0 }).toFloat(),
  query('maxPrice').optional().isFloat({ min: 0 }).toFloat(),
  query('from').optional().isISO8601().toDate(),
  query('to').optional().isISO8601().toDate(),
  query('sort').optional().isIn(['date', '-date', 'price', '-price', 'newest']),
];

exports.createBooking = [
  body('eventId').isMongoId().withMessage('A valid eventId is required'),
  body('quantity').optional().isInt({ min: 1, max: 10 }).withMessage('Quantity must be 1-10').toInt(),
  body('payment').optional().isObject(),
  body('payment.cardNumber').optional().matches(/^\d{12,19}$/).withMessage('Demo card number must be 12-19 digits'),
];

exports.idParam = [objectId('id')];

exports.checkIn = [body('code').trim().notEmpty().withMessage('Ticket code is required')];

exports.updateUser = [
  objectId('id'),
  body('role').optional().isIn(['attendee', 'organizer', 'admin']).withMessage('Invalid role'),
  body('isActive').optional().isBoolean().toBoolean(),
];

exports.reviewOrganizer = [
  objectId('id'),
  body('decision').isIn(['approve', 'reject']).withMessage('Decision must be approve or reject'),
];
