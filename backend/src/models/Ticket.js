const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    seatIndex: { type: Number, min: 0 },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['valid', 'checked_in', 'cancelled'], default: 'valid' },
    checkedInAt: Date,
    checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

ticketSchema.index({ booking: 1, seatIndex: 1 }, { name: 'booking_seat_unique', unique: true, partialFilterExpression: { seatIndex: { $exists: true } } });

module.exports = mongoose.model('Ticket', ticketSchema);
