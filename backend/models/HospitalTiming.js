import mongoose from 'mongoose';

const hospitalTimingSchema = new mongoose.Schema({
  isDefault: { type: Boolean, default: false },
  scope: {
    type: String,
    enum: ['default', 'weekday', 'saturday', 'single-day', 'multi-day'],
    default: 'weekday'
  },
  label: { type: String, default: '' },
  startDate: { type: Date },
  endDate: { type: Date },
  isClosed: { type: Boolean, default: false },
  openTime: { type: String, default: '09:00' }, // 24h HH:MM
  closeTime: { type: String, default: '20:00' }, // 24h HH:MM
  intervalMinutes: { type: Number, enum: [15, 20, 30], default: 30 },
  breakEnabled: { type: Boolean, default: true },
  breakStart: { type: String, default: '13:00' },
  breakEnd: { type: String, default: '17:00' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

hospitalTimingSchema.index({ isDefault: 1 });
hospitalTimingSchema.index({ startDate: 1, endDate: 1 });

export default mongoose.model('HospitalTiming', hospitalTimingSchema);
