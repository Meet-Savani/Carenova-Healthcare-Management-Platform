import Notification from '../models/Notification.js';
import { getIO } from '../socket.js';

const IMPORTANT_TYPES = [
  'appointment_created',
  'appointment_approved',
  'appointment_rejected',
  'appointment_cancelled',
  'appointment_rescheduled',
  'prescription_generated',
  'blog_approved',
  'blog_rejected',
  'blog_published',
  'leave_requested',
  'leave_approved',
  'leave_rejected',
];

const REDUNDANT_TITLES = [
  'Appointment Request Sent',
  'Reschedule Request Submitted',
  'Appointment Completed',
  'Payment Successful',
  'Payment Successful 💳',
];

const SCHEDULE_REQUEST_TYPES = ['appointment_created', 'appointment_rescheduled'];
const SCHEDULE_OUTCOME_TYPES = ['appointment_approved', 'appointment_rejected', 'appointment_cancelled'];

const deduplicateScheduleNotifications = async (notifications) => {
  const seenKeys = new Set();
  const duplicateIds = [];
  const filtered = [];

  for (const notif of notifications) {
    const apptId = notif?.meta?.appointmentId ? String(notif.meta.appointmentId) : null;
    if (apptId) {
      let group = null;
      if (SCHEDULE_REQUEST_TYPES.includes(notif.type)) group = `req:${apptId}`;
      else if (SCHEDULE_OUTCOME_TYPES.includes(notif.type)) group = `out:${apptId}`;

      if (group) {
        if (seenKeys.has(group)) {
          duplicateIds.push(notif._id);
          continue;
        }
        seenKeys.add(group);
      }
    }
    filtered.push(notif);
  }

  if (duplicateIds.length > 0) {
    await Notification.deleteMany({ _id: { $in: duplicateIds } });
  }

  return filtered;
};

export const getNotifications = async (req, res) => {
  try {
    // Remove legacy low-priority or self-confirmation notifications so only important alerts remain
    await Notification.deleteMany({
      userId: req.user._id,
      $or: [
        { type: { $nin: IMPORTANT_TYPES } },
        { title: { $in: REDUNDANT_TITLES } },
      ],
    });

    const notifications = await Notification.find({
      userId: req.user._id,
      type: { $in: IMPORTANT_TYPES },
      title: { $nin: REDUNDANT_TITLES },
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const deduped = await deduplicateScheduleNotifications(notifications);
    res.json(deduped);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const markAsRead = async (req, res) => {
  try {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { read: true }
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const markAllRead = async (req, res) => {
  try {
    await Notification.updateMany({ userId: req.user._id, read: false }, { read: true });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteNotification = async (req, res) => {
  try {
    await Notification.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Helper: called internally from other controllers
export const createNotification = async ({ userId, type, title, message, meta = {} }) => {
  try {
    if (!IMPORTANT_TYPES.includes(type) || REDUNDANT_TITLES.includes(title)) {
      return null;
    }

    const apptId = meta?.appointmentId ? String(meta.appointmentId) : null;
    if (apptId) {
      if (SCHEDULE_REQUEST_TYPES.includes(type)) {
        await Notification.deleteMany({
          userId,
          type: { $in: SCHEDULE_REQUEST_TYPES },
          'meta.appointmentId': meta.appointmentId,
        });
      } else if (SCHEDULE_OUTCOME_TYPES.includes(type)) {
        await Notification.deleteMany({
          userId,
          type: { $in: SCHEDULE_OUTCOME_TYPES },
          'meta.appointmentId': meta.appointmentId,
        });
      }
    }

    const notification = await Notification.create({ userId, type, title, message, meta });

    // Emit real-time notification
    try {
      const io = getIO();
      io.to(userId.toString()).emit('new_notification', notification);
    } catch (socketErr) {
      console.error('Socket notification emit failed:', socketErr.message);
    }
    return notification;
  } catch (err) {
    console.error('Notification creation failed:', err.message);
    return null;
  }
};
