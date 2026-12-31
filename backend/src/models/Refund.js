const mongoose = require('mongoose');

const refundSchema = new mongoose.Schema(
  {
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
    reason: { type: String, trim: true, maxlength: 300 },
    providerRefundId: { type: String, unique: true, sparse: true },
    status: { type: String, enum: ['pending', 'processed', 'failed'], default: 'processed' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Refund', refundSchema);
