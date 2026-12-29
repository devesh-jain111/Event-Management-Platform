const ApiError = require('../utils/ApiError');
const { User } = require('../models');
const { signToken } = require('../utils/token');

exports.register = async (req, res) => {
  const { name, email, password } = req.body;
  // Role is NEVER taken from the request body: public sign-ups are always attendees.
  const exists = await User.findOne({ email });
  if (exists) throw ApiError.conflict('An account with this email already exists');
  const user = await User.create({ name, email, password, role: 'attendee' });
  res.status(201).json({ success: true, token: signToken(user), user });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  if (!user.isActive) throw ApiError.forbidden('This account has been disabled');
  res.json({ success: true, token: signToken(user), user });
};

exports.me = async (req, res) => {
  res.json({ success: true, user: req.user });
};

exports.requestOrganizer = async (req, res) => {
  const user = req.user;
  if (user.role !== 'attendee') throw ApiError.badRequest('Only attendees can request organizer access');
  if (user.organizerRequest?.status === 'pending') throw ApiError.conflict('You already have a pending request');
  user.organizerRequest = {
    status: 'pending',
    organization: req.body.organization,
    message: req.body.message,
    requestedAt: new Date(),
  };
  await user.save();
  res.json({ success: true, user });
};
