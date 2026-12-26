import mongoose from 'mongoose';

const appointmentSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  date: { type: Date, required: true },
  time: { type: String, required: true },
  status: { 
    type: String, 
    enum: ['pending', 'approved', 'rejected', 'completed', 'cancelled', 'pending_reschedule'], 
    default: 'pending' 
  },
  chargeAmount: { type: Number, default: 1000 },
  isPaid: { type: Boolean, default: false },
  isPrescriptionVisible: { type: Boolean, default: false },
  notes: { type: String, default: '' },
  vitals: {
    bloodPressure: { type: String, default: null },
    heartRate: { type: Number, default: null },
    glucose: { type: Number, default: null },
    temperature: { type: Number, default: null },
    assignedAt: { type: Date, default: null },
    updatedAt: { type: Date, default: null },
    updatedByDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
  },
  rating: { type: Number, min: 1, max: 5, default: null },
  review: { type: String, default: '' },
  ratedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

appointmentSchema.index({ patientId: 1, createdAt: -1, _id: -1 });
appointmentSchema.index({ doctorId: 1, createdAt: -1, _id: -1 });
appointmentSchema.index({ doctorId: 1, rating: 1 });
appointmentSchema.index({ date: 1 });
appointmentSchema.index({ status: 1, date: 1 });
appointmentSchema.index({ completedAt: 1 });
appointmentSchema.index({ doctorId: 1, date: 1, status: 1 }); // compound index for booked slots
appointmentSchema.index({ createdAt: -1, _id: -1 }); // for sorted admin queries

export default mongoose.model('Appointment', appointmentSchema);
