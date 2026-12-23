import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import upload from '../middleware/fileUpload.js';
import {
  getFAQs, createFAQ, updateFAQ, deleteFAQ,
  getBlogs, createBlog, updateBlog, updateBlogStatus, deleteBlog
} from '../controllers/adminController.js';
import {
  getHospitalTimings,
  getEffectiveHospitalTiming,
  upsertDefaultHospitalTiming,
  upsertWeekdayHospitalTiming,
  upsertSaturdayHospitalTiming,
  createHospitalTimingOverride,
  deleteHospitalTimingOverride
} from '../controllers/hospitalTimingController.js';
import {
  getAllDoctorLeaves,
  reviewDoctorLeave
} from '../controllers/doctorController.js';

const router = express.Router();

// Public routes for reading
router.get('/faqs', getFAQs);
router.get('/hospital-timing', getHospitalTimings);
router.get('/hospital-timing/effective', getEffectiveHospitalTiming);

// Protected Admin routes
router.use(protect);
router.use(authorize('admin'));

router.put('/hospital-timing/default', upsertDefaultHospitalTiming);
router.put('/hospital-timing/weekday', upsertWeekdayHospitalTiming);
router.put('/hospital-timing/saturday', upsertSaturdayHospitalTiming);
router.post('/hospital-timing/overrides', createHospitalTimingOverride);
router.delete('/hospital-timing/overrides/:id', deleteHospitalTimingOverride);

router.post('/faqs', createFAQ);
router.put('/faqs/:id', updateFAQ);
router.delete('/faqs/:id', deleteFAQ);

router.get('/blogs', getBlogs);
router.post('/blogs', upload.single('image'), createBlog);
router.put('/blogs/:id', upload.single('image'), updateBlog);
router.patch('/blogs/:id/status', updateBlogStatus);
router.delete('/blogs/:id', deleteBlog);

router.get('/leaves', getAllDoctorLeaves);
router.patch('/leaves/:id/status', reviewDoctorLeave);

export default router;
