import Prescription from '../models/Prescription.js';
import Appointment from '../models/Appointment.js';
import Doctor from '../models/Doctor.js';
import { createNotification } from './notificationController.js';
import { autoCompleteExpiredAppointments } from '../utils/autoCompleteAppointments.js';

const PRESCRIPTION_UPDATE_WINDOW_MS = 24 * 60 * 60 * 1000;

export const createPrescription = async (req, res) => {
  try {
    await autoCompleteExpiredAppointments();
    const { appointmentId, medicines, diagnosis = '', generalNotes = '', followUpInstructions = '' } = req.body;

    const appointment = await Appointment.findById(appointmentId)
      .populate('patientId', 'fullName email');
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    const doctor = await Doctor.findOne({ userId: req.user._id })
      .populate('userId', 'fullName');
    if (!doctor || appointment.doctorId.toString() !== doctor._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to prescribe for this appointment' });
    }

    if (appointment.status !== 'completed') {
      return res.status(403).json({
        message: 'Prescriptions can only be assigned after the appointment is completed.'
      });
    }

    if (!appointment.isPaid) {
      return res.status(403).json({
        message: 'Prescriptions can only be assigned after payment is completed.'
      });
    }

    const prescription = await Prescription.create({
      appointmentId,
      patientId: appointment.patientId,
      doctorId: doctor._id,
      medicines,
      diagnosis,
      generalNotes,
      followUpInstructions
    });

    // Notify the patient about issued prescription
    await createNotification({
      userId: appointment.patientId._id,
      type: 'prescription_generated',
      title: 'Prescription Issued',
      message: appointment.isPaid
        ? `Dr. ${doctor.userId.fullName} has issued your prescription. You can view and download it now.`
        : `Dr. ${doctor.userId.fullName} has issued your prescription. Complete payment to view and download it.`,
      meta: { prescriptionId: prescription._id, appointmentId }
    });

    // Ensure appointment visibility is false only if not already paid
    if (!appointment.isPaid) {
      appointment.isPrescriptionVisible = false;
    } else {
      appointment.isPrescriptionVisible = true;
    }
    await appointment.save();
    
    // Real-time Update
    try {
      const { getIO } = await import('../socket.js');
      const io = getIO();
      io.emit('data_updated', { type: 'prescriptions', patientId: appointment.patientId._id, appointmentId });
    } catch (sErr) {}

    res.status(201).json(prescription);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPrescriptions = async (req, res) => {
  try {
    let query = {};
    if (req.user.role === 'patient') {
      query.patientId = req.user._id;
    } else if (req.user.role === 'doctor') {
      const doctor = await Doctor.findOne({ userId: req.user._id });
      query.doctorId = doctor._id;
    }

    const prescriptions = await Prescription.find(query)
      .populate('appointmentId')
      .populate('patientId', 'fullName email phone age healthMetrics')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'fullName' }
      })
      .sort({ createdAt: -1 })
      .lean();

    res.json(prescriptions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPatientPrescriptions = async (req, res) => {
  try {
    const prescriptions = await Prescription.find({ patientId: req.params.patientId })
      .populate('appointmentId')
      .populate('patientId', 'fullName email phone age healthMetrics')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'fullName' }
      })
      .sort({ createdAt: -1 })
      .lean();
    res.json(prescriptions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updatePrescription = async (req, res) => {
  try {
    await autoCompleteExpiredAppointments();
    const { medicines, diagnosis, generalNotes, followUpInstructions } = req.body;
    const prescription = await Prescription.findById(req.params.id);
    if (!prescription) return res.status(404).json({ message: 'Prescription not found' });

    const doctor = await Doctor.findOne({ userId: req.user._id }).select('_id').lean();
    if (!doctor || prescription.doctorId.toString() !== doctor._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this prescription' });
    }

    const appointment = await Appointment.findById(prescription.appointmentId).select('status isPaid').lean();
    if (!appointment || appointment.status !== 'completed') {
      return res.status(403).json({
        message: 'Prescriptions can only be assigned or updated after the appointment is completed.'
      });
    }

    if (!appointment.isPaid) {
      return res.status(403).json({
        message: 'Prescriptions can only be assigned or updated after payment is completed.'
      });
    }

    const createdAtMs = new Date(prescription.createdAt).getTime();
    if (!Number.isNaN(createdAtMs) && Date.now() - createdAtMs > PRESCRIPTION_UPDATE_WINDOW_MS) {
      return res.status(403).json({
        message: 'Prescriptions can only be updated within 24 hours of assignment.'
      });
    }

    prescription.medicines = medicines;
    if (diagnosis !== undefined) prescription.diagnosis = diagnosis;
    if (generalNotes !== undefined) prescription.generalNotes = generalNotes;
    if (followUpInstructions !== undefined) prescription.followUpInstructions = followUpInstructions;
    
    await prescription.save();

    // Real-time Update
    try {
      const { getIO } = await import('../socket.js');
      const io = getIO();
      io.emit('data_updated', { type: 'prescriptions', patientId: prescription.patientId, appointmentId: prescription.appointmentId });
    } catch (sErr) {}

    res.json(prescription);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
