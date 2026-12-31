const ApiError = require('../utils/ApiError');
const { User, Event, Booking, Ticket, Payment, Refund } = require('../models');

exports.stats = async (req, res) => {
  const [users, organizers, events, bookings, checkedIn, revenueAgg, refundAgg, pendingRequests] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'organizer' }),
    Event.countDocuments(),
    Booking.countDocuments({ status: 'confirmed' }),
    Ticket.countDocuments({ status: 'checked_in' }),
    Payment.aggregate([{ $match: { provider: 'razorpay', status: { $in: ['succeeded', 'refunded'] } } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    Refund.aggregate([{ $match: { status: 'processed' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    User.countDocuments({ 'organizerRequest.status': 'pending' }),
  ]);
  const gross = revenueAgg[0]?.total || 0;
  const refunded = refundAgg[0]?.total || 0;
  res.json({
    success: true,
    stats: { users, organizers, events, bookings, checkedIn, revenue: gross - refunded, refunded, pendingRequests },
  });
};

exports.users = async (req, res) => {
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.q) {
    const rx = new RegExp(req.query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const users = await User.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json({ success: true, users });
};

exports.updateUser = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  if (user._id.toString() === req.user._id.toString()) throw ApiError.badRequest('You cannot change your own role or status');
  if (req.body.role !== undefined) user.role = req.body.role;
  if (req.body.isActive !== undefined) user.isActive = req.body.isActive;
  await user.save();
  res.json({ success: true, user });
};

exports.organizerRequests = async (req, res) => {
  const users = await User.find({ 'organizerRequest.status': 'pending' }).sort({ 'organizerRequest.requestedAt': 1 });
  res.json({ success: true, users });
};

exports.reviewOrganizer = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  if (user.organizerRequest?.status !== 'pending') throw ApiError.badRequest('No pending request for this user');
  const approve = req.body.decision === 'approve';
  user.organizerRequest.status = approve ? 'approved' : 'rejected';
  if (approve) user.role = 'organizer';
  await user.save();
  res.json({ success: true, user });
};

exports.events = async (req, res) => {
  const events = await Event.find().populate('organizer', 'name email').sort({ startDate: -1 }).limit(500);
  res.json({ success: true, events });
};

exports.bookings = async (req, res) => {
  const bookings = await Booking.find()
    .populate('user', 'name email')
    .populate('event', 'title startDate')
    .sort({ createdAt: -1 })
    .limit(500);
  res.json({ success: true, bookings });
};
