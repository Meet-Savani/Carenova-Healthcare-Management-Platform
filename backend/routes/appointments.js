import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import {
  getAppointments,
  createAppointment,
  updateAppointmentStatus,
  getAdminAppointments,
  getAdminRecentAppointments,
  getAdminStats,
  rescheduleAppointment,
  getBookedSlots,
  payForAppointment,
  getPaymentByAppointment,
  getPatientPayments,
  getDoctorPayments,
  getAllPayments,
  rateAppointment,
  deleteAppointmentReview,
  getDoctorReviews,
  getAllReviews
} from '../controllers/appointmentController.js';
import {
  getDoctors,
  addDoctor,
  getDoctorMe,
  updateDoctor,
  deleteDoctor,
  setUnavailability,
  updateUnavailability,
  getUnavailability,
  uploadDoctorProfileImage,
  deleteUnavailability
} from '../controllers/doctorController.js';
import upload from '../middleware/fileUpload.js';

const router = express.Router();

// Doctor routes
router.get('/doctors', getDoctors);
router.post('/doctors', protect, authorize('admin'), upload.single('profileImage'), addDoctor);
// Need to add PUT and DELETE for AdminDoctors
router.put('/doctors/:id', protect, authorize('admin', 'doctor'), upload.single('profileImage'), updateDoctor);
router.delete('/doctors/:id', protect, authorize('admin'), deleteDoctor);

// Admin / Doctor specific routes
router.get('/doctor/me', protect, authorize('doctor'), getDoctorMe);
router.post('/doctor/unavailability', protect, authorize('doctor'), setUnavailability);
router.put('/doctor/unavailability/:id', protect, authorize('doctor'), updateUnavailability);
router.get('/doctor/unavailability', protect, authorize('doctor'), getUnavailability);
router.post('/doctor/profile-image', protect, authorize('doctor'), upload.single('profileImage'), uploadDoctorProfileImage);
router.delete('/doctor/unavailability/:id', protect, authorize('doctor'), deleteUnavailability);

// Billing Routes
router.get('/payments/patient', protect, authorize('patient'), getPatientPayments);
router.get('/payments/doctor', protect, authorize('doctor'), getDoctorPayments);
router.get('/payments/admin', protect, authorize('admin'), getAllPayments);

// Appointments routes
// Note: frontend calls /appointments/appointments because of the router mount point.
router.get('/appointments', protect, getAppointments);
router.post('/appointments', protect, createAppointment);

// Admin side appointments
router.get('/admin/appointments', protect, authorize('admin'), getAdminAppointments);
router.put('/appointments/:id/status', protect, updateAppointmentStatus); // Used by admin/doctor/patient
router.put('/appointments/:id/reschedule', protect, rescheduleAppointment); // Used by patient
router.post('/appointments/:id/pay', protect, payForAppointment); // Used by patient
router.post('/appointments/:id/rate', protect, authorize('patient'), rateAppointment); // Used by patient after completion
router.put('/appointments/:id/review', protect, authorize('patient'), rateAppointment); // Used by patient to edit review
router.delete('/appointments/:id/review', protect, authorize('patient'), deleteAppointmentReview); // Used by patient to delete review
router.get('/reviews', getAllReviews); // Readable across all panels
router.get('/doctor/:doctorId/reviews', getDoctorReviews); // Readable across all panels
router.get('/appointments/:id/payment', protect, getPaymentByAppointment); // Used by patient
router.get('/admin/stats', protect, authorize('admin'), getAdminStats);
router.get('/admin/recent-appointments', protect, authorize('admin'), getAdminRecentAppointments);
router.get('/doctor/:doctorId/booked-slots', protect, getBookedSlots);

export default router;
