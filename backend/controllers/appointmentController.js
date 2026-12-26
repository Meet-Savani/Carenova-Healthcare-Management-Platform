import mongoose from 'mongoose';
import Appointment from '../models/Appointment.js';
import Doctor from '../models/Doctor.js';
import User from '../models/User.js';
import Unavailability from '../models/Unavailability.js';
import Payment from '../models/Payment.js';
import Review from '../models/Review.js';
import { createNotification } from './notificationController.js';
import { getIO } from '../socket.js';
import { canDoctorCompleteAppointment, shouldAutoCompleteAppointment, getAppointmentAutoCompleteAt } from '../utils/appointmentTiming.js';
import { autoCompleteExpiredAppointments } from '../utils/autoCompleteAppointments.js';
import { formatDate } from '../utils/dateUtils.js';
import Notification from '../models/Notification.js';
import {
  recalculateDoctorRating,
  syncMissingReviewsFromAppointments,
} from '../utils/doctorRating.js';
import { resolveHospitalTimingForDate } from '../utils/hospitalTiming.js';

export const getAppointments = async (req, res) => {
  try {
    await autoCompleteExpiredAppointments();
    let query = {};
    if (req.user.role === 'patient') {
      query.patientId = req.user._id;
    } else if (req.user.role === 'doctor') {
      const doctor = await Doctor.findOne({ userId: req.user._id });
      query.doctorId = doctor._id;
    }
    const appointments = await Appointment.find(query)
      .populate('patientId', 'fullName email')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'fullName' }
      })
      .sort({ createdAt: -1, _id: -1 })
      .lean();
    res.json(appointments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getUtcDayRange = (dateInput) => {
  const dateStr = typeof dateInput === 'string' ? dateInput.split('T')[0] : new Date(dateInput).toISOString().split('T')[0];
  const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
  const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);
  return { dateStr, dayStart, dayEnd };
};

export const getBookedSlots = async (req, res) => {
  try {
    await autoCompleteExpiredAppointments();
    const { doctorId } = req.params;
    const { date } = req.query;
    const { dayStart, dayEnd } = getUtcDayRange(date);

    const appointments = await Appointment.find({
      doctorId,
      date: { $gte: dayStart, $lte: dayEnd },
      status: { $in: ['pending', 'approved', 'pending_reschedule'] }
    }).select('time').lean();

    const unavailabilities = await Unavailability.find({
      doctorId,
      startDate: { $lte: dayEnd },
      endDate: { $gte: dayStart },
      $or: [{ status: 'approved' }, { status: { $exists: false } }]
    }).lean();

    const hospitalTiming = await resolveHospitalTimingForDate(date);

    const bookedSlots = appointments.map(a => a.time);
    const unavailableRanges = unavailabilities.map(u => ({
      start: u.startTime,
      end: u.endTime,
      fullDay: u.startTime === "00:00" && u.endTime === "23:59"
    }));

    res.json({
      booked: bookedSlots,
      unavailableRanges,
      isFullyBlocked: unavailableRanges.some(r => r.fullDay),
      hospitalTiming
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createAppointment = async (req, res) => {
  try {
    const dateInput = req.body.appointmentDate || req.body.date;
    const timeInput = req.body.appointmentTime || req.body.time;

    if (!dateInput || !timeInput || !req.body.doctorId) {
      return res.status(400).json({ message: 'Missing required fields: doctor, date, or time.' });
    }

    const effectiveTiming = await resolveHospitalTimingForDate(dateInput);
    if (effectiveTiming.emergencyOnly) {
      return res.status(400).json({
        message: 'Routine appointments are closed on Sundays. Only 24/7 emergency care is open.'
      });
    }
    if (effectiveTiming.isClosed) {
      return res.status(400).json({ message: 'The hospital is closed on the selected date.' });
    }
    if (!effectiveTiming.slots.includes(String(timeInput).trim())) {
      return res.status(400).json({
        message: `Invalid appointment slot. Hospital hours on this date: ${effectiveTiming.openTimeLabel} to ${effectiveTiming.closeTimeLabel}.`
      });
    }

    const { dayStart, dayEnd } = getUtcDayRange(dateInput);
    const existingAppointment = await Appointment.findOne({
      doctorId: req.body.doctorId,
      date: { $gte: dayStart, $lte: dayEnd },
      time: timeInput,
      status: { $in: ['pending', 'approved', 'pending_reschedule'] }
    });

    if (existingAppointment) {
      return res.status(409).json({ message: 'This time slot is already booked for the selected doctor.' });
    }

    // Fetch doctor dynamically to lock the consultation fee
    const doctorObj = await Doctor.findById(req.body.doctorId);
    if (!doctorObj) return res.status(404).json({ message: 'Doctor not found' });
    const feeToLock = doctorObj.consultationFee || 1500;

    const appointment = await Appointment.create({
      doctorId: req.body.doctorId,
      notes: req.body.notes || '',
      date: dayStart,
      time: timeInput,
      patientId: req.user._id,
      chargeAmount: feeToLock
    });

    const populatedAppt = await Appointment.findById(appointment._id)
      .populate('patientId', 'fullName email')
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'fullName' } });

    // Notify the doctor about new appointment request
    await createNotification({
      userId: populatedAppt.doctorId.userId._id,
      type: 'appointment_created',
      title: 'New Appointment Request',
      message: `${populatedAppt.patientId.fullName} requested an appointment on ${formatDate(populatedAppt.date)} at ${populatedAppt.time}.`,
      meta: { appointmentId: appointment._id }
    });

    // Emit Socket Update for Admin and Doctor
    try {
      const io = getIO();
      io.emit('data_updated', { type: 'appointments', doctorId: populatedAppt.doctorId._id });
    } catch (sErr) {}

    res.status(201).json(appointment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateAppointmentStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (status === 'completed' && req.user?.role !== 'doctor') {
      return res.status(403).json({ message: 'Admins cannot directly mark appointments as completed.' });
    }

    const appointment = await Appointment.findById(req.params.id)
      .populate('patientId', 'fullName email')
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'fullName' } });

    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    if (status === 'completed') {
      if (appointment.status === 'completed') {
        return res.json(appointment);
      }
      if (appointment.status !== 'approved') {
        return res.status(400).json({ message: 'Only approved appointments can be marked as completed.' });
      }
      if (shouldAutoCompleteAppointment(appointment)) {
        const completedNow = new Date();
        const exactCompletedAt = getAppointmentAutoCompleteAt(appointment) || completedNow;
        appointment.status = 'completed';
        appointment.completedAt = exactCompletedAt;
        appointment.updatedAt = completedNow;
        await appointment.save();
        try {
          const io = getIO();
          io.emit('data_updated', { type: 'appointments', autoCompleted: true, appointmentId: appointment._id });
        } catch (sErr) {}
        return res.json(appointment);
      }
      if (!canDoctorCompleteAppointment(appointment)) {
        return res.status(400).json({
          message: `Appointment can only be manually completed during its 30-minute slot starting at ${appointment.time}.`
        });
      }
    }

    const statusChangeNow = new Date();
    appointment.status = status;
    if (status === 'completed') {
      appointment.completedAt = statusChangeNow;
    }
    appointment.updatedAt = statusChangeNow;
    await appointment.save();

    // Send important status notifications to patient
    const formattedApptDate = formatDate(appointment.date);
    const notifMap = {
      approved: { type: 'appointment_approved', title: 'Appointment Approved', message: `Your appointment with Dr. ${appointment.doctorId.userId.fullName} on ${formattedApptDate} at ${appointment.time} has been approved.` },
      rejected: { type: 'appointment_rejected', title: 'Appointment Rejected', message: `Your appointment with Dr. ${appointment.doctorId.userId.fullName} on ${formattedApptDate} at ${appointment.time} has been rejected.` },
      cancelled: { type: 'appointment_cancelled', title: 'Appointment Cancelled', message: `Your appointment with Dr. ${appointment.doctorId.userId.fullName} on ${formattedApptDate} at ${appointment.time} has been cancelled.` },
    };

    if (notifMap[status]) {
      await createNotification({
        userId: appointment.patientId._id,
        ...notifMap[status],
        meta: { appointmentId: appointment._id }
      });
    }

    // Real-time Update
    try {
      const io = getIO();
      io.emit('data_updated', { type: 'appointments', appointmentId: appointment._id });
    } catch (sErr) {}

    res.json(appointment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAdminAppointments = async (req, res) => {
  try {
    await autoCompleteExpiredAppointments();
    const appointments = await Appointment.find()
      .populate('patientId', 'fullName email')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'fullName' }
      })
      .sort({ createdAt: -1, _id: -1 })
      .lean();
    res.json(appointments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAdminRecentAppointments = async (req, res) => {
  try {
    await autoCompleteExpiredAppointments();
    const appointments = await Appointment.find()
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'fullName' }
      })
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .lean();
    res.json(appointments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAdminStats = async (req, res) => {
  try {
    await autoCompleteExpiredAppointments();
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    // Rolling 3-month window ending today (e.g. 29 Aug -> 29 May, 12 Dec -> 12 Sep)
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

    const [
      patients,
      recentPatients,
      doctors,
      activeDoctors,
      appointments,
      pendingAppts,
      completedAppts,
      todayAppointments,
      pendingLeaves,
    ] = await Promise.all([
      User.countDocuments({ role: 'patient' }),
      User.countDocuments({ role: 'patient', createdAt: { $gte: thirtyDaysAgo } }),
      Doctor.countDocuments(),
      Doctor.countDocuments({ available: true }),
      Appointment.countDocuments(),
      Appointment.countDocuments({ status: 'pending' }),
      Appointment.countDocuments({ status: 'completed' }),
      Appointment.countDocuments({
        date: { $gte: startOfToday, $lt: startOfTomorrow },
        status: { $nin: ['rejected', 'cancelled'] },
      }),
      Unavailability.countDocuments({ status: 'pending' }),
    ]);

    const statusCounts = await Appointment.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    const ALL_STATUSES = ['completed', 'approved', 'pending', 'pending_reschedule', 'rejected', 'cancelled'];
    const statusMap = new Map(
      statusCounts.map((item) => [String(item._id || '').toLowerCase(), item.count])
    );
    const statusDistribution = ALL_STATUSES.map((statusKey) => ({
      name: statusKey,
      value: statusMap.get(statusKey) || 0
    }));

    const dailyTrends = await Appointment.aggregate([
      { $match: { createdAt: { $gte: threeMonthsAgo, $lte: now } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    const appointmentTrends = dailyTrends.map(item => ({
      date: item._id,
      count: item.count
    }));

    const docPerformance = await Appointment.aggregate([
      {
        $group: {
          _id: '$doctorId',
          count: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
          pending: {
            $sum: {
              $cond: [{ $in: ['$status', ['pending', 'pending_reschedule']] }, 1, 0]
            }
          },
          rejected: {
            $sum: {
              $cond: [{ $in: ['$status', ['rejected', 'cancelled']] }, 1, 0]
            }
          }
        }
      },
      { $lookup: { from: 'doctors', localField: '_id', foreignField: '_id', as: 'doctorInfo' } },
      { $unwind: '$doctorInfo' },
      { $lookup: { from: 'users', localField: 'doctorInfo.userId', foreignField: '_id', as: 'userInfo' } },
      { $unwind: '$userInfo' },
      {
        $project: {
          name: '$userInfo.fullName',
          specialization: '$doctorInfo.specialization',
          profileImage: '$doctorInfo.profileImage',
          count: 1,
          completed: 1,
          approved: 1,
          pending: 1,
          rejected: 1
        }
      },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    const [revenueStats, potentialRevenueStats] = await Promise.all([
      Payment.aggregate([
        { $match: { status: 'Paid' } },
        { $group: { _id: null, totalRevenue: { $sum: '$amount' } } }
      ]),
      Appointment.aggregate([
        { $match: { status: { $nin: ['rejected', 'cancelled'] } } },
        { $lookup: { from: 'doctors', localField: 'doctorId', foreignField: '_id', as: 'doctorInfo' } },
        { $unwind: '$doctorInfo' },
        {
          $group: {
            _id: null,
            potentialRevenue: { $sum: { $ifNull: ['$chargeAmount', '$doctorInfo.consultationFee'] } }
          }
        }
      ])
    ]);
    const totalRevenue = revenueStats[0]?.totalRevenue || 0;
    const potentialRevenue = potentialRevenueStats[0]?.potentialRevenue || 0;

    const clampPercent = (numerator, denominator) => {
      if (!denominator || denominator <= 0 || !numerator || numerator <= 0) return 0;
      return Math.min(100, Math.max(0, Math.round((numerator / denominator) * 100)));
    };

    const ratios = {
      patients: clampPercent(recentPatients, patients),
      doctors: clampPercent(activeDoctors, doctors),
      revenue: clampPercent(totalRevenue, potentialRevenue),
      appointments: clampPercent(completedAppts, appointments)
    };

    const TZ = 'Asia/Kolkata';
    const [
      scheduledMonthlyRaw,
      completedMonthlyRaw,
      scheduledDailyRaw,
      completedDailyRaw,
    ] = await Promise.all([
      // Scheduled At = actual createdAt booking timestamp
      Appointment.aggregate([
        {
          $match: {
            createdAt: { $gte: threeMonthsAgo, $lte: now },
            status: { $nin: ['rejected', 'cancelled'] },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: TZ } },
            count: { $sum: 1 },
          },
        },
      ]),
      // Completed At = exact completedAt (appointment time + 30 min on auto-complete, or actual manual click time; fallback to appointment date for legacy records)
      Appointment.aggregate([
        { $match: { status: 'completed' } },
        { $addFields: { effectiveCompletedAt: { $ifNull: ['$completedAt', '$date'] } } },
        { $match: { effectiveCompletedAt: { $gte: threeMonthsAgo, $lte: now } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$effectiveCompletedAt', timezone: TZ } },
            count: { $sum: 1 },
          },
        },
      ]),
      Appointment.aggregate([
        {
          $match: {
            createdAt: { $gte: threeMonthsAgo, $lte: now },
            status: { $nin: ['rejected', 'cancelled'] },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } },
            count: { $sum: 1 },
          },
        },
      ]),
      Appointment.aggregate([
        { $match: { status: 'completed' } },
        { $addFields: { effectiveCompletedAt: { $ifNull: ['$completedAt', '$date'] } } },
        { $match: { effectiveCompletedAt: { $gte: threeMonthsAgo, $lte: now } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$effectiveCompletedAt', timezone: TZ } },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const toIstDate = (d) => new Date(d.getTime() + 330 * 60 * 1000);
    const toLocalIsoKey = (d) => {
      const ist = toIstDate(d);
      return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`;
    };

    const scheduledMonthlyMap = new Map(scheduledMonthlyRaw.map((m) => [m._id, m.count]));
    const completedMonthlyMap = new Map(completedMonthlyRaw.map((m) => [m._id, m.count]));
    const monthlyHistory = [];
    for (let i = 2; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyHistory.push({
        month: d.toLocaleString('en-US', { month: 'short' }),
        monthKey: key,
        scheduled: scheduledMonthlyMap.get(key) || 0,
        completed: completedMonthlyMap.get(key) || 0,
      });
    }

    const scheduledDailyMap = new Map(scheduledDailyRaw.map((item) => [item._id, item.count]));
    const completedDailyMap = new Map(completedDailyRaw.map((item) => [item._id, item.count]));
    const dailyHistory = [];
    for (let offset = -10; offset <= 2; offset += 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      const key = toLocalIsoKey(d);
      const shortLabel = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      dailyHistory.push({
        dateKey: key,
        label: shortLabel,
        fullLabel: `${shortLabel}/${d.getFullYear()}`,
        scheduled: scheduledDailyMap.get(key) || 0,
        completed: completedDailyMap.get(key) || 0,
      });
    }

    // Current calendar week Mon..Sun by exact YYYY-MM-DD activity timestamps
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const weeklyActivity = [];
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday + i);
      const key = toLocalIsoKey(d);
      const shortDate = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      weeklyActivity.push({
        day: dayNames[i],
        fullLabel: `${dayNames[i]} · ${shortDate}/${d.getFullYear()}`,
        dateKey: key,
        scheduled: scheduledDailyMap.get(key) || 0,
        completed: completedDailyMap.get(key) || 0,
      });
    }

    res.json({
      summary: {
        patients,
        doctors,
        activeDoctors,
        appointments,
        pending: pendingAppts,
        completed: completedAppts,
        todayAppointments,
        pendingLeaves,
        totalRevenue,
        ratios,
      },
      statusDistribution,
      appointmentTrends,
      dailyHistory,
      monthlyHistory,
      weeklyActivity,
      doctorPerformance: docPerformance
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const rescheduleAppointment = async (req, res) => {
  try {
    const { date, time } = req.body;
    if (!date || !time) {
      return res.status(400).json({ message: 'Missing required fields: date or time.' });
    }

    const effectiveTiming = await resolveHospitalTimingForDate(date);
    if (effectiveTiming.emergencyOnly) {
      return res.status(400).json({
        message: 'Routine appointments are closed on Sundays. Only 24/7 emergency care is open.'
      });
    }
    if (effectiveTiming.isClosed) {
      return res.status(400).json({ message: 'The hospital is closed on the selected date.' });
    }
    if (!effectiveTiming.slots.includes(String(time).trim())) {
      return res.status(400).json({
        message: `Invalid appointment slot. Hospital hours on this date: ${effectiveTiming.openTimeLabel} to ${effectiveTiming.closeTimeLabel}.`
      });
    }

    const appointment = await Appointment.findById(req.params.id)
      .populate('patientId', 'fullName email')
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'fullName' } });

    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    if (req.user.role === 'patient' && appointment.patientId?._id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to reschedule this appointment.' });
    }

    const { dayStart, dayEnd } = getUtcDayRange(date);
    const existingAppointment = await Appointment.findOne({
      doctorId: appointment.doctorId._id,
      date: { $gte: dayStart, $lte: dayEnd },
      time: time,
      status: { $in: ['pending', 'approved', 'pending_reschedule'] },
      _id: { $ne: appointment._id }
    });

    if (existingAppointment) {
      return res.status(409).json({ message: 'This time slot is already booked for the selected doctor.' });
    }

    appointment.date = dayStart;
    appointment.time = time;
    appointment.status = 'pending_reschedule';
    appointment.updatedAt = new Date();
    await appointment.save();

    // Remove previous outcome/schedule alerts for this appointment so only the updated time is shown
    await Notification.deleteMany({
      'meta.appointmentId': appointment._id,
      type: { $in: ['appointment_created', 'appointment_rescheduled', 'appointment_approved', 'appointment_rejected', 'appointment_cancelled'] }
    });

    // Notify the doctor about reschedule request
    await createNotification({
      userId: appointment.doctorId.userId._id,
      type: 'appointment_rescheduled',
      title: 'Appointment Reschedule Request',
      message: `${appointment.patientId.fullName} requested to reschedule their appointment to ${formatDate(date)} at ${time}.`,
      meta: { appointmentId: appointment._id }
    });

    // Socket Update
    try {
      const io = getIO();
      io.emit('data_updated', { type: 'appointments' });
    } catch (sErr) {}

    res.json(appointment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const payForAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });
    if (appointment.patientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (appointment.isPaid) {
      return res.status(400).json({ message: 'Appointment is already paid' });
    }

    if (!['approved', 'completed'].includes(appointment.status)) {
      return res.status(400).json({
        message: 'Payment is only available after the doctor approves your appointment.',
      });
    }

    // Generate unique transaction ID
    const transactionId = `TXN-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    // Create payment record
    const payment = await Payment.create({
      appointmentId: appointment._id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
      amount: appointment.chargeAmount || 1500,
      status: 'Paid',
      transactionId: transactionId
    });

    appointment.isPaid = true;
    appointment.isPrescriptionVisible = true;
    await appointment.save();

    try {
      const io = getIO();
      io.emit('data_updated', { type: 'payments' });
    } catch (sErr) {}

    res.json({ message: 'Payment successful', appointment, payment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPaymentByAppointment = async (req, res) => {
  try {
    const payment = await Payment.findOne({ appointmentId: req.params.id })
      .populate('patientId', 'fullName email')
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'fullName' } })
      .populate('appointmentId')
      .lean();
      
    if (!payment) return res.status(404).json({ message: 'Payment not found' });
    
    // Auth check
    if (req.user.role === 'patient' && payment.patientId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    
    res.json(payment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPatientPayments = async (req, res) => {
  try {
    const payments = await Payment.find({ patientId: req.user._id })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'fullName' } })
      .populate('appointmentId')
      .sort({ createdAt: -1 })
      .lean();
    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getDoctorPayments = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id }).lean();
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });
    
    const payments = await Payment.find({ doctorId: doctor._id })
      .populate('patientId', 'fullName email')
      .populate('appointmentId')
      .sort({ createdAt: -1 })
      .lean();
    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAllPayments = async (req, res) => {
  try {
    const payments = await Payment.find({})
      .populate('patientId', 'fullName email')
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'fullName' } })
      .populate('appointmentId')
      .sort({ createdAt: -1 })
      .lean();
    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const rateAppointment = async (req, res) => {
  try {
    const { rating, review } = req.body;
    const numericRating = Number(rating);

    if (
      !Number.isFinite(numericRating) ||
      numericRating < 1 ||
      numericRating > 5 ||
      Math.round(numericRating * 2) !== numericRating * 2
    ) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5 in 0.5 star steps.' });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (appointment.patientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the patient for this appointment can submit a rating.' });
    }

    if (appointment.status !== 'completed') {
      return res.status(400).json({ message: 'You can only rate completed appointments.' });
    }

    const now = new Date();
    const trimmedReview = typeof review === 'string' ? review.trim() : '';

    const reviewRecord = await Review.findOneAndUpdate(
      { appointmentId: appointment._id },
      {
        $set: {
          patientId: appointment.patientId,
          doctorId: appointment.doctorId,
          rating: numericRating,
          review: trimmedReview,
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: appointment.ratedAt || now,
        },
      },
      { upsert: true, new: true }
    );

    appointment.rating = numericRating;
    appointment.review = trimmedReview;
    appointment.ratedAt = appointment.ratedAt || now;
    appointment.updatedAt = now;
    await appointment.save();

    const doctorRating = await recalculateDoctorRating(appointment.doctorId);

    try {
      const io = getIO();
      io.emit('data_updated', { type: 'appointments', appointmentId: appointment._id });
      io.emit('data_updated', { type: 'doctors', doctorId: appointment.doctorId });
      io.emit('data_updated', { type: 'reviews', doctorId: appointment.doctorId, appointmentId: appointment._id });
    } catch {
      // Ignore socket broadcast errors
    }

    res.json({
      message: 'Rating submitted successfully',
      appointment,
      reviewRecord,
      doctorRating,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteAppointmentReview = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (appointment.patientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the patient for this appointment can delete this review.' });
    }

    await Review.findOneAndDelete({ appointmentId: appointment._id });

    appointment.rating = null;
    appointment.review = '';
    appointment.ratedAt = null;
    appointment.updatedAt = new Date();
    await appointment.save();

    const doctorRating = await recalculateDoctorRating(appointment.doctorId);

    try {
      const io = getIO();
      io.emit('data_updated', { type: 'appointments', appointmentId: appointment._id });
      io.emit('data_updated', { type: 'doctors', doctorId: appointment.doctorId });
      io.emit('data_updated', { type: 'reviews', doctorId: appointment.doctorId, appointmentId: appointment._id });
    } catch {
      // Ignore socket broadcast errors
    }

    res.json({
      message: 'Review deleted successfully',
      appointment,
      doctorRating,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const queryPaginatedReviews = async (req, baseFilter = {}) => {
  await syncMissingReviewsFromAppointments();

  const isPaginated = req.query.paginated === 'true' || req.query.page !== undefined || req.query.limit !== undefined;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const ratingFilter = String(req.query.rating || 'all');
  const sortKey = String(req.query.sort || 'newest');
  const searchTerm = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const filter = { ...baseFilter };

  if (['1', '2', '3', '4', '5'].includes(ratingFilter)) {
    const star = Number(ratingFilter);
    filter.rating = star === 5 ? { $gte: 5 } : { $gte: star, $lt: star + 1 };
  }

  if (searchTerm) {
    const regex = new RegExp(escapeRegex(searchTerm), 'i');
    const matchingUsers = await User.find({ fullName: regex }).select('_id').limit(200).lean();
    const userIds = matchingUsers.map((u) => u._id);
    filter.$or = userIds.length > 0
      ? [{ review: regex }, { patientId: { $in: userIds } }]
      : [{ review: regex }];
  }

  const sortSpec =
    sortKey === 'highest'
      ? { rating: -1, updatedAt: -1, createdAt: -1 }
      : sortKey === 'lowest'
        ? { rating: 1, updatedAt: -1, createdAt: -1 }
        : { updatedAt: -1, createdAt: -1 };

  const populateQuery = (q) =>
    q
      .populate('patientId', 'fullName avatarUrl')
      .populate({
        path: 'doctorId',
        select: 'specialization userId',
        populate: { path: 'userId', select: 'fullName' },
      })
      .populate('appointmentId', 'date time')
      .sort(sortSpec)
      .lean();

  if (!isPaginated) {
    const reviews = await populateQuery(Review.find(filter));
    return reviews;
  }

  const [items, total, summaryAgg] = await Promise.all([
    populateQuery(Review.find(filter).skip((page - 1) * limit).limit(limit)),
    Review.countDocuments(filter),
    Review.aggregate([
      { $match: baseFilter },
      {
        $group: {
          _id: { $floor: '$rating' },
          count: { $sum: 1 },
          sumRating: { $sum: '$rating' },
        },
      },
    ]),
  ]);

  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let totalCount = 0;
  let totalWeighted = 0;
  for (const row of summaryAgg) {
    const bucket = Math.min(5, Math.max(1, Number(row._id) || 1));
    breakdown[bucket] = (breakdown[bucket] || 0) + (row.count || 0);
    totalCount += row.count || 0;
    totalWeighted += row.sumRating || 0;
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    items,
    total,
    page,
    limit,
    totalPages,
    hasMore: page < totalPages,
    summary: {
      averageRating: totalCount > 0 ? Math.round((totalWeighted / totalCount) * 10) / 10 : 0,
      totalCount,
      breakdown,
    },
  };
};

export const getDoctorReviews = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const doctorObjectId = mongoose.Types.ObjectId.isValid(doctorId)
      ? new mongoose.Types.ObjectId(doctorId)
      : doctorId;
    const payload = await queryPaginatedReviews(req, { doctorId: doctorObjectId });
    res.json(payload);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAllReviews = async (req, res) => {
  try {
    const payload = await queryPaginatedReviews(req, {});
    res.json(payload);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
