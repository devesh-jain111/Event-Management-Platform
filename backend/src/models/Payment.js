const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    provider: { type: String, enum: ['razorpay'], default: 'razorpay' },
    reference: { type: String, required: true, unique: true },
    orderId: { type: String, required: true, unique: true },
    paymentId: { type: String, sparse: true, unique: true },
    status: { type: String, enum: ['pending', 'authorized', 'succeeded', 'failed', 'refund_pending', 'refunded'], default: 'pending' },
    failureReason: { type: String, maxlength: 300 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
