const ApiError = require('../utils/ApiError');
const { Booking, Ticket, Payment, Refund } = require('../models');
const bookingService = require('../services/bookingService');

exports.create = async (req, res) => {
  const { eventId, quantity = 1, payment } = req.body;
  const result = await bookingService.createBooking({ user: req.user, eventId, quantity, payment });
  res.status(201).json({
    success: true,
    booking: result.booking,
    tickets: result.tickets,
    payment: result.payment,
    ...(result.payment ? { notice: 'Demo payment simulated. No real money was charged.' } : {}),
  });
};

exports.mine = async (req, res) => {
  const bookings = await Booking.find({ user: req.user._id })
    .populate('event', 'title startDate endDate venue city imageUrl category price status')
    .sort({ createdAt: -1 });
  res.json({ success: true, bookings });
};

exports.get = async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('event').populate('user', 'name email');
  if (!booking) throw ApiError.notFound('Booking not found');
  if (req.user.role !== 'admin' && booking.user._id.toString() !== req.user._id.toString()) throw ApiError.forbidden();
  const [tickets, payment, refund] = await Promise.all([
    Ticket.find({ booking: booking._id }),
    Payment.findOne({ booking: booking._id }),
    Refund.findOne({ booking: booking._id }),
  ]);
  res.json({ success: true, booking, tickets, payment, refund });
};

exports.cancel = async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw ApiError.notFound('Booking not found');
  if (req.user.role !== 'admin' && booking.user.toString() !== req.user._id.toString()) throw ApiError.forbidden();
  const { refund } = await bookingService.cancelBooking(booking, { reason: req.body?.reason || 'Cancelled by attendee' });
  res.json({
    success: true,
    booking,
    refund,
    ...(refund ? { notice: 'Demo refund recorded. No real money was moved.' } : {}),
  });
};
