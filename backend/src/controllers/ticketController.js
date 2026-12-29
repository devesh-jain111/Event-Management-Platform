const QRCode = require('qrcode');
const ApiError = require('../utils/ApiError');
const { Ticket, Event } = require('../models');
const { _canManage: canManage } = require('./eventController');

const qrFor = (code) => QRCode.toDataURL(code, { margin: 1, width: 320, color: { dark: '#0b1030', light: '#ffffff' } });

exports.mine = async (req, res) => {
  const tickets = await Ticket.find({ user: req.user._id })
    .populate('event', 'title startDate venue city imageUrl status')
    .sort({ createdAt: -1 });
  res.json({ success: true, tickets });
};

exports.get = async (req, res) => {
  const ticket = await Ticket.findById(req.params.id).populate('event', 'title startDate endDate venue city organizer status').populate('user', 'name email');
  if (!ticket) throw ApiError.notFound('Ticket not found');
  const isOwner = ticket.user._id.toString() === req.user._id.toString();
  if (!isOwner && !canManage(req.user, ticket.event)) throw ApiError.forbidden();
  res.json({ success: true, ticket, qr: await qrFor(ticket.code) });
};

async function findManagedTicket(user, code) {
  const ticket = await Ticket.findOne({ code: String(code).trim().toUpperCase() }).populate('user', 'name email');
  if (!ticket) throw ApiError.notFound('Ticket not found — invalid code');
  const event = await Event.findById(ticket.event);
  if (!event) throw ApiError.notFound('Event for this ticket no longer exists');
  if (!canManage(user, event)) throw ApiError.forbidden('This ticket belongs to an event you do not manage');
  return { ticket, event };
}

exports.verify = async (req, res) => {
  const { ticket, event } = await findManagedTicket(req.user, req.params.code);
  res.json({ success: true, valid: ticket.status === 'valid', ticket, event: { _id: event._id, title: event.title } });
};

exports.checkIn = async (req, res) => {
  const { ticket, event } = await findManagedTicket(req.user, req.body.code);
  if (ticket.status === 'cancelled') throw ApiError.badRequest('Ticket has been cancelled');
  if (ticket.status === 'checked_in') {
    throw ApiError.conflict(`Ticket already checked in at ${ticket.checkedInAt.toISOString()}`);
  }
  // atomic transition to prevent double check-in
  const updated = await Ticket.findOneAndUpdate(
    { _id: ticket._id, status: 'valid' },
    { status: 'checked_in', checkedInAt: new Date(), checkedInBy: req.user._id },
    { new: true }
  ).populate('user', 'name email');
  if (!updated) throw ApiError.conflict('Ticket already checked in');
  res.json({ success: true, message: 'Checked in', ticket: updated, event: { _id: event._id, title: event.title } });
};
