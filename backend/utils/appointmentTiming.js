const APPOINTMENT_SLOT_DURATION_MINUTES = 30;
const AUTO_COMPLETE_AFTER_MINUTES = 30;
// Default to IST (+05:30) so UTC hosts like Render match hospital wall-clock times.
const HOSPITAL_TZ_OFFSET_MINUTES = Number(process.env.HOSPITAL_TZ_OFFSET_MINUTES ?? 330);

/**
 * Parse 12-hour slot strings such as "10:00 AM" or "02:30 PM" into 24h hours/minutes.
 */
const parseAppointmentTime = (timeStr) => {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const modifier = match[3].toUpperCase();

  if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59 || hours < 1 || hours > 12) {
    return null;
  }

  if (modifier === 'PM' && hours < 12) hours += 12;
  if (modifier === 'AM' && hours === 12) hours = 0;

  return { hours, minutes };
};

/**
 * Compute start, nominal end (+30m), and auto-complete cutoff (+30m) in hospital wall time (IST by default).
 */
const getAppointmentWindow = (appointment) => {
  if (!appointment?.date || !appointment?.time) return null;
  const dateObj = new Date(appointment.date);
  if (Number.isNaN(dateObj.getTime())) return null;

  const parsedTime = parseAppointmentTime(appointment.time);
  if (!parsedTime) return null;

  const isUtcMidnight =
    dateObj.getUTCHours() === 0 &&
    dateObj.getUTCMinutes() === 0 &&
    dateObj.getUTCSeconds() === 0 &&
    dateObj.getUTCMilliseconds() === 0;

  const year = isUtcMidnight ? dateObj.getUTCFullYear() : dateObj.getFullYear();
  const month = isUtcMidnight ? dateObj.getUTCMonth() : dateObj.getMonth();
  const day = isUtcMidnight ? dateObj.getUTCDate() : dateObj.getDate();

  const startMs =
    Date.UTC(year, month, day, parsedTime.hours, parsedTime.minutes, 0, 0) -
    HOSPITAL_TZ_OFFSET_MINUTES * 60 * 1000;
  const start = new Date(startMs);
  const end = new Date(start.getTime() + APPOINTMENT_SLOT_DURATION_MINUTES * 60 * 1000);
  const autoCompleteAt = new Date(start.getTime() + AUTO_COMPLETE_AFTER_MINUTES * 60 * 1000);

  return { start, end, autoCompleteAt };
};

export const canDoctorCompleteAppointment = (appointment, now = new Date()) => {
  if (!appointment || appointment.status !== 'approved') return false;
  const window = getAppointmentWindow(appointment);
  if (!window) return false;
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  return nowMs >= window.start.getTime() && nowMs < window.end.getTime();
};

export const shouldAutoCompleteAppointment = (appointment, now = new Date()) => {
  if (!appointment || appointment.status !== 'approved') return false;
  const window = getAppointmentWindow(appointment);
  if (!window) return false;
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  return nowMs >= window.autoCompleteAt.getTime();
};

export const getAppointmentAutoCompleteAt = (appointment) => {
  const window = getAppointmentWindow(appointment);
  return window ? window.autoCompleteAt : null;
};
