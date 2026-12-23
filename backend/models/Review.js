import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema({
  appointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment',
    required: true,
    unique: true,
  },
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    required: true,
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
  },
  review: {
    type: String,
    default: '',
    trim: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

reviewSchema.index({ doctorId: 1, updatedAt: -1, createdAt: -1 });
reviewSchema.index({ doctorId: 1, rating: -1, updatedAt: -1 });
reviewSchema.index({ updatedAt: -1, createdAt: -1 });
reviewSchema.index({ patientId: 1, createdAt: -1 });

export default mongoose.model('Review', reviewSchema);
