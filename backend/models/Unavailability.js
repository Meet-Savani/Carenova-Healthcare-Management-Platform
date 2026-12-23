import mongoose from 'mongoose';

const unavailabilitySchema = new mongoose.Schema({
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  type: { type: String, enum: ['Within a Day', 'Multiple Days'], required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  startTime: { type: String, required: true }, // Format "HH:mm"
  endTime: { type: String, required: true },   // Format "HH:mm"
  reason: { type: String, trim: true, default: '' },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
  },
  rejectionReason: { type: String, trim: true, default: '' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

unavailabilitySchema.index({ doctorId: 1, startDate: 1, endDate: 1, status: 1 });
unavailabilitySchema.index({ status: 1, updatedAt: -1, createdAt: -1 });

export default mongoose.model('Unavailability', unavailabilitySchema);
