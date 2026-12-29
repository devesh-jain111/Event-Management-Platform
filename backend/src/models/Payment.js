const mongoose = require('mongoose');

// Payments are SIMULATED (provider = "demo"). No real money is processed.
const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    provider: { type: String, default: 'demo' },
    reference: { type: String, required: true, unique: true },
    status: { type: String, enum: ['succeeded', 'refunded'], default: 'succeeded' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
