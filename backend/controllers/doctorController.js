import Doctor from '../models/Doctor.js';
import User from '../models/User.js';
import Unavailability from '../models/Unavailability.js';
import { emitDataUpdate } from '../socket.js';
import { getDoctorRatingSummaryMap } from '../utils/doctorRating.js';
import { createNotification } from './notificationController.js';
import { formatDate } from '../utils/dateUtils.js';
import { isStrongPassword, PASSWORD_REQUIREMENTS_MESSAGE } from '../utils/passwordValidation.js';
import { deleteFromSupabaseByUrl } from '../utils/supabaseStorage.js';
import { normalizeEmail, findActiveUserByEmail } from '../utils/userEmail.js';
import { resolveHospitalTimingForDate, normalizeUtcDate, getTodayUtcMidnight, parseHHMMToMinutes } from '../utils/hospitalTiming.js';

export const getDoctors = async (req, res) => {
  try {
    const [doctors, { map: ratingsMap }] = await Promise.all([
      Doctor.find().populate('userId', 'fullName avatarUrl email').lean(),
      getDoctorRatingSummaryMap(),
    ]);

    const enriched = doctors
      .filter((doc) => doc.userId)
      .map((doc) => {
        const ratingInfo = ratingsMap.get(String(doc._id)) || {
          averageRating: doc.averageRating || 0,
          ratingCount: doc.ratingCount || 0,
        };
        return {
          ...doc,
          averageRating: ratingInfo.averageRating,
          ratingCount: ratingInfo.ratingCount,
        };
      });

    res.json(enriched);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const resolveUploadedImage = (req) => req.file?.path || '';

export const addDoctor = async (req, res) => {
  try {
    const { fullName, email, password, specialization, experience, bio, consultationFee } = req.body;
    const normalizedEmail = normalizeEmail(email);
    const trimmedName = typeof fullName === 'string' ? fullName.trim() : '';

    if (!trimmedName || !normalizedEmail || !password || !specialization) {
      return res.status(400).json({
        message: 'Full name, email, password, and specialization are required.'
      });
    }

    if (!isStrongPassword(password)) {
      return res.status(400).json({ message: PASSWORD_REQUIREMENTS_MESSAGE });
    }

    const parsedFee = consultationFee !== undefined && consultationFee !== '' ? Number(consultationFee) : NaN;
    if (!Number.isFinite(parsedFee) || parsedFee <= 0) {
      return res.status(400).json({ message: 'Consultation fee must be a positive amount.' });
    }

    const userExists = await findActiveUserByEmail(normalizedEmail);
    if (userExists) {
      return res.status(400).json({ message: 'A user with this email already exists.' });
    }

    const uploadedImage = resolveUploadedImage(req);
    const parsedExperience = experience !== undefined && experience !== '' ? Number(experience) : 0;

    const user = await User.create({
      fullName: trimmedName,
      email: normalizedEmail,
      password,
      role: 'doctor',
      mustChangePassword: true,
      avatarUrl: uploadedImage
    });

    const doctor = await Doctor.create({
      userId: user._id,
      specialization,
      experience: parsedExperience,
      bio,
      consultationFee: parsedFee,
      profileImage: uploadedImage,
      available: true
    });

    emitDataUpdate('doctors', { doctorId: doctor._id });
    res.status(201).json(doctor);
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(400).json({ message: 'A user with this email already exists.' });
    }
    res.status(500).json({ message: error.message });
  }
};

export const getDoctorMe = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id }).populate('userId', 'fullName email').lean();
    if (!doctor) return res.json(null);
    const { map: ratingsMap } = await getDoctorRatingSummaryMap();
    const ratingInfo = ratingsMap.get(String(doctor._id)) || {
      averageRating: doctor.averageRating || 0,
      ratingCount: doctor.ratingCount || 0,
    };
    res.json({
      ...doctor,
      averageRating: ratingInfo.averageRating,
      ratingCount: ratingInfo.ratingCount,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateDoctor = async (req, res) => {
  try {
    const doctorId = req.params.id;
    const { fullName, specialization, experience, bio, consultationFee, unavailableSlots } = req.body;
    const uploadedImage = resolveUploadedImage(req);
    
    const doctor = await Doctor.findById(doctorId).populate('userId');
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    if (req.user?.role === 'doctor' && String(doctor.userId?._id || doctor.userId) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only update your own doctor profile.' });
    }

    const previousImage = doctor.profileImage;
    if (specialization) doctor.specialization = specialization;
    if (experience !== undefined && experience !== '') doctor.experience = Number(experience);
    if (bio !== undefined) doctor.bio = bio;
    if (uploadedImage) doctor.profileImage = uploadedImage;
    if (consultationFee !== undefined && consultationFee !== '') {
      const parsedFee = Number(consultationFee);
      if (!Number.isFinite(parsedFee) || parsedFee <= 0) {
        return res.status(400).json({ message: 'Consultation fee must be a positive amount.' });
      }
      doctor.consultationFee = parsedFee;
    }
    if (unavailableSlots) doctor.unavailableSlots = unavailableSlots;
    await doctor.save();

    if (doctor.userId) {
      const user = await User.findById(doctor.userId._id);
      if (user) {
        if (fullName) user.fullName = fullName;
        if (uploadedImage) user.avatarUrl = uploadedImage;
        await user.save();
      }
    }

    emitDataUpdate('doctors', { doctorId: doctor._id, userId: doctor.userId?._id });
    if (uploadedImage && previousImage && previousImage !== uploadedImage) {
      void deleteFromSupabaseByUrl(previousImage);
    }
    res.json(doctor);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteDoctor = async (req, res) => {
  try {
    const doctorId = req.params.id;
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    const userId = doctor.userId;
    const user = userId ? await User.findById(userId) : null;

    const imageUrls = [...new Set([doctor.profileImage, user?.avatarUrl].filter(Boolean))];

    await Doctor.findByIdAndDelete(doctorId);
    if (userId) {
      await User.findByIdAndDelete(userId);
    }

    if (imageUrls.length > 0) {
      await Promise.all(imageUrls.map((url) => deleteFromSupabaseByUrl(url)));
    }

    emitDataUpdate('doctors', { doctorId, userId });
    if (userId) {
      emitDataUpdate('users', { userId, role: user?.role || 'doctor' });
    }

    res.json({ message: 'Doctor deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const validateLeavePayload = ({ type, startDate, endDate, startTime, endTime }) => {
  if (!['Within a Day', 'Multiple Days'].includes(type)) {
    return 'Invalid leave type.';
  }
  if (!startDate) {
    return 'Start date is required.';
  }
  const parsedStart = normalizeUtcDate(startDate);
  const parsedEnd = normalizeUtcDate(endDate || startDate);
  if (!parsedStart || !parsedEnd) {
    return 'Invalid date format.';
  }
  if (parsedEnd < parsedStart) {
    return 'End date cannot be earlier than start date.';
  }
  const todayUtc = getTodayUtcMidnight();
  if (parsedStart < todayUtc) {
    return 'Cannot request leave for a past date.';
  }
  if (!startTime || !endTime || endTime <= startTime) {
    return 'End time must be later than start time.';
  }
  return null;
};

const validateLeaveAgainstHospitalSchedule = async ({
  doctorId,
  excludeLeaveId = null,
  type,
  startDate,
  endDate,
  startTime,
  endTime,
}) => {
  const startUtc = normalizeUtcDate(startDate);
  const endUtc = normalizeUtcDate(endDate || startDate);

  const isClosedMessage = (timing, dateObj) => {
    if (timing.isSunday) {
      return `Hospital is closed on Sunday (${formatDate(dateObj)}). Doctors cannot set leave on a hospital holiday.`;
    }
    const reasonLabel = timing.label ? ` (${timing.label})` : '';
    return `Hospital is closed on ${formatDate(dateObj)}${reasonLabel}. Doctors cannot set leave on a hospital holiday.`;
  };

  if (type === 'Within a Day') {
    const timing = await resolveHospitalTimingForDate(startUtc);
    if (timing.isClosed) {
      return isClosedMessage(timing, startUtc);
    }

    const isFullDay = startTime === '00:00' && endTime === '23:59';
    if (!isFullDay) {
      const startMin = parseHHMMToMinutes(startTime);
      const endMin = parseHHMMToMinutes(endTime);
      const openMin = parseHHMMToMinutes(timing.openTime);
      const closeMin = parseHHMMToMinutes(timing.closeTime);
      if (
        startMin !== null &&
        endMin !== null &&
        openMin !== null &&
        closeMin !== null &&
        (startMin < openMin || endMin > closeMin)
      ) {
        return `Selected hours must be within hospital operating hours (${timing.openTimeLabel} - ${timing.closeTimeLabel}) on ${formatDate(startUtc)}.`;
      }
    }
  } else {
    const startTiming = await resolveHospitalTimingForDate(startUtc);
    if (startTiming.isClosed) {
      return isClosedMessage(startTiming, startUtc);
    }
    const endTiming = await resolveHospitalTimingForDate(endUtc);
    if (endTiming.isClosed) {
      return isClosedMessage(endTiming, endUtc);
    }

    let hasOpenDay = false;
    const cursor = new Date(startUtc.getTime());
    while (cursor <= endUtc) {
      const dayTiming = await resolveHospitalTimingForDate(cursor);
      if (!dayTiming.isClosed) {
        hasOpenDay = true;
        break;
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    if (!hasOpenDay) {
      return 'All selected dates fall on hospital closed days (Sundays / holidays).';
    }
  }

  // Prevent overlapping duplicate leave requests (pending or approved)
  const overlapQuery = {
    doctorId,
    status: { $in: ['pending', 'approved'] },
    startDate: { $lte: endUtc },
    endDate: { $gte: startUtc },
  };
  if (excludeLeaveId) {
    overlapQuery._id = { $ne: excludeLeaveId };
  }
  const existingLeaves = await Unavailability.find(overlapQuery).select('type startDate endDate startTime endTime').lean();
  const hasOverlap = existingLeaves.some((leave) => {
    const isSameDayPair = type === 'Within a Day' && leave.type === 'Within a Day';
    if (!isSameDayPair) return true;
    const existingFullDay = leave.startTime === '00:00' && leave.endTime === '23:59';
    const newFullDay = startTime === '00:00' && endTime === '23:59';
    if (existingFullDay || newFullDay) return true;
    return startTime < leave.endTime && endTime > leave.startTime;
  });

  if (hasOverlap) {
    return 'You already have a pending or approved leave covering the selected date/time.';
  }

  return null;
};

const notifyAdminsOfLeave = async ({ doctorName, leave, isUpdate = false }) => {
  try {
    const admins = await User.find({ role: 'admin' }).select('_id').lean();
    if (!admins.length) return;
    const rangeText =
      leave.type === 'Multiple Days'
        ? `${formatDate(leave.startDate)} to ${formatDate(leave.endDate)}`
        : `${formatDate(leave.startDate)} (${leave.startTime} - ${leave.endTime})`;
    await Promise.all(
      admins.map((adm) =>
        createNotification({
          userId: adm._id,
          type: 'leave_requested',
          title: isUpdate ? 'Leave Details Updated' : 'Doctor Leave Request',
          message: `Dr. ${doctorName} ${isUpdate ? 'updated a leave request' : 'submitted a leave request'} for ${rangeText}.`,
          meta: { leaveId: leave._id, doctorId: leave.doctorId },
        })
      )
    );
  } catch (err) {
    console.error('Failed to notify admins of doctor leave:', err.message);
  }
};

export const setUnavailability = async (req, res) => {
  try {
    const { type, startDate, endDate, startTime, endTime, reason = '' } = req.body;
    const doctor = await Doctor.findOne({ userId: req.user._id }).populate('userId', 'fullName');
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found' });

    const validationError = validateLeavePayload({ type, startDate, endDate, startTime, endTime });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const scheduleError = await validateLeaveAgainstHospitalSchedule({
      doctorId: doctor._id,
      type,
      startDate,
      endDate,
      startTime,
      endTime,
    });
    if (scheduleError) {
      return res.status(400).json({ message: scheduleError });
    }

    const unavailability = await Unavailability.create({
      doctorId: doctor._id,
      type,
      startDate: normalizeUtcDate(startDate),
      endDate: normalizeUtcDate(endDate || startDate),
      startTime,
      endTime,
      reason: typeof reason === 'string' ? reason.trim() : '',
      status: 'pending',
      rejectionReason: '',
      reviewedBy: null,
      reviewedAt: null,
      updatedAt: new Date(),
    });

    await notifyAdminsOfLeave({
      doctorName: doctor.userId?.fullName || req.user.fullName || 'Specialist',
      leave: unavailability,
      isUpdate: false,
    });

    emitDataUpdate('unavailability', { doctorId: doctor._id, leaveId: unavailability._id });
    res.status(201).json(unavailability);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateUnavailability = async (req, res) => {
  try {
    const { id } = req.params;
    const { type, startDate, endDate, startTime, endTime, reason = '' } = req.body;
    const doctor = await Doctor.findOne({ userId: req.user._id }).populate('userId', 'fullName');
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found' });

    const unavailability = await Unavailability.findById(id);
    if (!unavailability) return res.status(404).json({ message: 'Leave record not found' });
    if (unavailability.doctorId.toString() !== doctor._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const validationError = validateLeavePayload({ type, startDate, endDate, startTime, endTime });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const scheduleError = await validateLeaveAgainstHospitalSchedule({
      doctorId: doctor._id,
      excludeLeaveId: id,
      type,
      startDate,
      endDate,
      startTime,
      endTime,
    });
    if (scheduleError) {
      return res.status(400).json({ message: scheduleError });
    }

    unavailability.type = type;
    unavailability.startDate = normalizeUtcDate(startDate);
    unavailability.endDate = normalizeUtcDate(endDate || startDate);
    unavailability.startTime = startTime;
    unavailability.endTime = endTime;
    unavailability.reason = typeof reason === 'string' ? reason.trim() : '';
    // Re-submit to admin panel for confirmation / approval whenever edited
    unavailability.status = 'pending';
    unavailability.rejectionReason = '';
    unavailability.reviewedBy = null;
    unavailability.reviewedAt = null;
    unavailability.updatedAt = new Date();

    await unavailability.save();

    await notifyAdminsOfLeave({
      doctorName: doctor.userId?.fullName || req.user.fullName || 'Specialist',
      leave: unavailability,
      isUpdate: true,
    });

    emitDataUpdate('unavailability', { doctorId: doctor._id, leaveId: unavailability._id });
    res.json(unavailability);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getUnavailability = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id }).lean();
    if (!doctor) return res.json([]);
    const list = await Unavailability.find({ doctorId: doctor._id })
      .sort({ updatedAt: -1, startDate: -1 })
      .lean();
    res.json(list);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAllDoctorLeaves = async (req, res) => {
  try {
    const leaves = await Unavailability.find()
      .populate({
        path: 'doctorId',
        select: 'specialization profileImage userId',
        populate: { path: 'userId', select: 'fullName email' },
      })
      .populate('reviewedBy', 'fullName')
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean();
    res.json(leaves);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const reviewDoctorLeave = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, rejectionReason = '' } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be approved or rejected.' });
    }

    const leave = await Unavailability.findById(id).populate({
      path: 'doctorId',
      select: 'userId specialization',
      populate: { path: 'userId', select: 'fullName' },
    });
    if (!leave) return res.status(404).json({ message: 'Leave request not found.' });

    leave.status = status;
    leave.rejectionReason = status === 'rejected' && typeof rejectionReason === 'string'
      ? rejectionReason.trim()
      : '';
    leave.reviewedBy = req.user._id;
    leave.reviewedAt = new Date();
    leave.updatedAt = new Date();
    await leave.save();

    if (leave.doctorId?.userId?._id) {
      const rangeText =
        leave.type === 'Multiple Days'
          ? `${formatDate(leave.startDate)} to ${formatDate(leave.endDate)}`
          : `${formatDate(leave.startDate)} (${leave.startTime} - ${leave.endTime})`;
      await createNotification({
        userId: leave.doctorId.userId._id,
        type: status === 'approved' ? 'leave_approved' : 'leave_rejected',
        title: status === 'approved' ? 'Leave Request Approved' : 'Leave Request Rejected',
        message:
          status === 'approved'
            ? `Your leave request for ${rangeText} has been approved by Admin.`
            : `Your leave request for ${rangeText} was rejected${leave.rejectionReason ? `: ${leave.rejectionReason}` : '.'}`,
        meta: { leaveId: leave._id },
      });
    }

    emitDataUpdate('unavailability', { doctorId: leave.doctorId?._id, leaveId: leave._id, status });
    res.json(leave);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const uploadDoctorProfileImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const doctor = await Doctor.findOne({ userId: req.user._id });
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found' });

    const previousImage = doctor.profileImage;
    const finalPath = resolveUploadedImage(req);

    doctor.profileImage = finalPath;
    await doctor.save();

    // Also update User model for consistency
    await User.findByIdAndUpdate(req.user._id, { avatarUrl: finalPath });

    if (previousImage && previousImage !== finalPath) {
      void deleteFromSupabaseByUrl(previousImage);
    }

    emitDataUpdate('doctors', { doctorId: doctor._id, userId: req.user._id });
    res.json(doctor);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteUnavailability = async (req, res) => {
  try {
    const { id } = req.params;
    const unavailability = await Unavailability.findById(id);
    if (!unavailability) return res.status(404).json({ message: 'Unavailability record not found' });
    
    // Check ownership
    const doctor = await Doctor.findOne({ userId: req.user._id });
    if (unavailability.doctorId.toString() !== doctor._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    await Unavailability.findByIdAndDelete(id);
    emitDataUpdate('unavailability', { doctorId: doctor._id });
    res.json({ message: 'Unavailability record deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
