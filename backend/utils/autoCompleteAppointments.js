import Appointment from '../models/Appointment.js';
import { getIO } from '../socket.js';
import { shouldAutoCompleteAppointment, getAppointmentAutoCompleteAt } from './appointmentTiming.js';

let activeRun = null;
let lastRunTimestamp = 0;
const AUTO_COMPLETE_COOLDOWN_MS = 15 * 1000;

/**
 * Transitions approved appointments past their 30-minute window (e.g. 10:30 AM for 10:00 AM)
 * to `completed` (even if payment is pending) and notifies connected panels.
 */
export const autoCompleteExpiredAppointments = async ({ force = false } = {}) => {
  if (activeRun) return activeRun;
  if (!force && Date.now() - lastRunTimestamp < AUTO_COMPLETE_COOLDOWN_MS) {
    return [];
  }

  activeRun = (async () => {
    try {
      lastRunTimestamp = Date.now();
      const now = new Date();
      // Upper-bound date by +24h to safely include all timezone offsets
      const dateUpperBound = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      const candidates = await Appointment.find({
        status: 'approved',
        date: { $lte: dateUpperBound }
      })
        .select('_id date time status')
        .lean();

      const expiredAppointments = candidates.filter((appt) => shouldAutoCompleteAppointment(appt, now));

      if (expiredAppointments.length === 0) return [];

      const completedAppointments = [];

      for (const appt of expiredAppointments) {
        const completedNow = new Date();
        // Store the exact appointment time + 30 min cutoff as completedAt
        const exactCompletedAt = getAppointmentAutoCompleteAt(appt) || completedNow;
        const updated = await Appointment.findOneAndUpdate(
          { _id: appt._id, status: 'approved' },
          { $set: { status: 'completed', completedAt: exactCompletedAt, updatedAt: completedNow } },
          { new: true }
        );

        if (!updated) continue;
        completedAppointments.push(updated);
      }

      if (completedAppointments.length > 0) {
        try {
          const io = getIO();
          io.emit('data_updated', {
            type: 'appointments',
            autoCompleted: true,
            appointmentIds: completedAppointments.map((a) => a._id)
          });
        } catch (sErr) {}
      }

      return completedAppointments;
    } catch (error) {
      console.error('Auto-complete appointments failed:', error.message);
      return [];
    } finally {
      activeRun = null;
    }
  })();

  return activeRun;
};
