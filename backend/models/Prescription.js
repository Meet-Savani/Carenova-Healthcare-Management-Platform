import mongoose from 'mongoose';

const prescriptionSchema = new mongoose.Schema({
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true },
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  medicines: [{
    name: { type: String, required: true },
    quantity: { type: String },
    dosage: {
      morning: { type: Boolean, default: false },
      noon: { type: Boolean, default: false },
      evening: { type: Boolean, default: false }
    },
    duration: { type: String, default: '' },
    mealTiming: { type: String, enum: ['Before Meal', 'After Meal', 'Not Applicable'], required: true },
    description: { type: String, default: '' },
    isAdded: { type: Boolean, default: false }
  }],
  diagnosis: { type: String, default: '' },
  generalNotes: { type: String },
  followUpInstructions: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});

prescriptionSchema.index({ appointmentId: 1 });
prescriptionSchema.index({ patientId: 1, createdAt: -1 });
prescriptionSchema.index({ doctorId: 1, createdAt: -1 });
prescriptionSchema.index({ createdAt: -1 });

export default mongoose.model('Prescription', prescriptionSchema);
