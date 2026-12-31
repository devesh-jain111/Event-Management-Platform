const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    quantity: { type: Number, required: true, min: 1, max: 10 },
    unitPrice: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['pending_payment', 'confirmed', 'cancelled'], default: 'confirmed' },
    paymentStatus: { type: String, enum: ['free', 'pending', 'failed', 'cancelled', 'paid', 'refund_pending', 'refund_failed', 'refunded'], default: 'free' },
    idempotencyKey: { type: String, maxlength: 100 },
    paymentAttemptLockUntil: Date,
    expiresAt: Date,
    cancelledAt: Date,
  },
  { timestamps: true }
);

// Duplicate-booking prevention at the database level:
// a user can hold at most one *confirmed* booking per event.
bookingSchema.index(
  { user: 1, event: 1 },
  { name: 'user_event_active_unique', unique: true, partialFilterExpression: { status: { $in: ['pending_payment', 'confirmed'] } } }
);
bookingSchema.index({ user: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $exists: true } } });

module.exports = mongoose.model('Booking', bookingSchema);
