const ApiError = require('../utils/ApiError');
const { Event, Booking, Ticket } = require('../models');
const { CATEGORIES } = require('../models/Event');
const { cancelBooking } = require('../services/bookingService');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const canManage = (user, event) =>
  user && (user.role === 'admin' || (user.role === 'organizer' && event.organizer.toString() === user._id.toString()));

exports.categories = (req, res) => res.json({ success: true, categories: CATEGORIES });

exports.list = async (req, res) => {
  const { q, category, city, minPrice, maxPrice, from, to, sort = 'date', includePast } = req.query;
  const page = req.query.page || 1;
  const limit = req.query.limit || 12;

  const filter = { status: 'published' };
  if (category) filter.category = category;
  if (city) filter.city = new RegExp(`^${escapeRegex(city)}$`, 'i');
  if (q) {
    const rx = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { venue: rx }, { city: rx }];
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
  }
  filter.startDate = {};
  if (includePast !== 'true') filter.startDate.$gte = new Date();
  if (from) filter.startDate.$gte = from;
  if (to) filter.startDate.$lte = to;
  if (!Object.keys(filter.startDate).length) delete filter.startDate;

  const sortMap = { date: { startDate: 1 }, '-date': { startDate: -1 }, price: { price: 1 }, '-price': { price: -1 }, newest: { createdAt: -1 } };
  const [events, total] = await Promise.all([
    Event.find(filter).sort(sortMap[sort]).skip((page - 1) * limit).limit(limit).populate('organizer', 'name'),
    Event.countDocuments(filter),
  ]);
  res.json({ success: true, events, pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
};

exports.get = async (req, res) => {
  const event = await Event.findById(req.params.id).populate('organizer', 'name email');
  if (!event) throw ApiError.notFound('Event not found');
  const owner = req.user && (req.user.role === 'admin' || event.organizer._id.toString() === req.user._id.toString());
  if (event.status === 'draft' && !owner) throw ApiError.notFound('Event not found');
  let myBooking = null;
  if (req.user) myBooking = await Booking.findOne({ user: req.user._id, event: event._id, status: { $in: ['pending_payment', 'confirmed'] } });
  res.json({ success: true, event, myBooking });
};

exports.mine = async (req, res) => {
  const filter = req.user.role === 'admin' && req.query.all === 'true' ? {} : { organizer: req.user._id };
  const events = await Event.find(filter).sort({ startDate: 1 });
  res.json({ success: true, events });
};

exports.create = async (req, res) => {
  const data = pick(req.body);
  if (data.endDate < data.startDate) throw ApiError.badRequest('End date must be after start date');
  if (data.startDate < new Date()) throw ApiError.badRequest('Start date must be in the future');
  const event = await Event.create({ ...data, organizer: req.user._id });
  res.status(201).json({ success: true, event });
};

exports.update = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw ApiError.notFound('Event not found');
  if (!canManage(req.user, event)) throw ApiError.forbidden('You can only edit your own events');
  const data = pick(req.body);
  const start = data.startDate || event.startDate;
  const end = data.endDate || event.endDate;
  if (end < start) throw ApiError.badRequest('End date must be after start date');
  if (data.capacity !== undefined && data.capacity < event.ticketsSold) {
    throw ApiError.badRequest(`Capacity cannot be lower than tickets already sold (${event.ticketsSold})`);
  }
  const cancelling = data.status === 'cancelled' && event.status !== 'cancelled';
  Object.assign(event, data);
  await event.save();
  let cancelledBookings = 0;
  if (cancelling) cancelledBookings = await cancelAllBookings(event, 'Event cancelled by organizer');
  res.json({ success: true, event: await Event.findById(event._id), cancelledBookings });
};

exports.remove = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw ApiError.notFound('Event not found');
  if (!canManage(req.user, event)) throw ApiError.forbidden('You can only delete your own events');
  const cancelledBookings = await cancelAllBookings(event, 'Event deleted by organizer');
  await Promise.all([Event.deleteOne({ _id: event._id })]);
  res.json({ success: true, message: 'Event deleted', cancelledBookings });
};

exports.attendees = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw ApiError.notFound('Event not found');
  if (!canManage(req.user, event)) throw ApiError.forbidden();
  const bookings = await Booking.find({ event: event._id }).populate('user', 'name email').sort({ createdAt: -1 });
  const tickets = await Ticket.find({ event: event._id }).select('code status checkedInAt booking');
  const checkedIn = tickets.filter((t) => t.status === 'checked_in').length;
  res.json({ success: true, event, bookings, tickets, stats: { ticketsSold: event.ticketsSold, checkedIn, capacity: event.capacity } });
};

async function cancelAllBookings(event, reason) {
  const bookings = await Booking.find({ event: event._id, status: { $in: ['pending_payment', 'confirmed'] } });
  for (const b of bookings) await cancelBooking(b, { reason, force: true });
  return bookings.length;
}

function pick(body) {
  const fields = ['title', 'description', 'category', 'venue', 'city', 'startDate', 'endDate', 'capacity', 'price', 'imageUrl', 'status'];
  const out = {};
  for (const f of fields) if (body[f] !== undefined) out[f] = body[f];
  return out;
}

exports._canManage = canManage;
