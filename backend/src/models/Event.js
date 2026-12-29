const mongoose = require('mongoose');

const CATEGORIES = ['Music', 'Technology', 'Business', 'Sports', 'Arts', 'Food', 'Education', 'Health', 'Other'];

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    category: { type: String, enum: CATEGORIES, required: true },
    venue: { type: String, required: true, trim: true, maxlength: 200 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    capacity: { type: Number, required: true, min: 1, max: 100000 },
    ticketsSold: { type: Number, default: 0, min: 0 },
    price: { type: Number, required: true, min: 0, default: 0 },
    imageUrl: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['draft', 'published', 'cancelled'], default: 'published' },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

eventSchema.virtual('seatsLeft').get(function seatsLeft() {
  return Math.max(0, this.capacity - this.ticketsSold);
});

eventSchema.index({ title: 'text', description: 'text', venue: 'text', city: 'text' });
eventSchema.index({ category: 1, startDate: 1 });

module.exports = mongoose.model('Event', eventSchema);
module.exports.CATEGORIES = CATEGORIES;
