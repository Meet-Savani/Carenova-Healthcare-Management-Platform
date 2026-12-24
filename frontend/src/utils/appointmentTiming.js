const APPOINTMENT_SLOT_DURATION_MINUTES = 30;
const AUTO_COMPLETE_AFTER_MINUTES = 30;

const parseAppointmentTime = (timeStr) => {
  if (!timeStr || typeof timeStr !== "string") return null;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const modifier = match[3].toUpperCase();

  if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59 || hours < 1 || hours > 12) {
    return null;
  }

  if (modifier === "PM" && hours < 12) hours += 12;
  if (modifier === "AM" && hours === 12) hours = 0;

  return { hours, minutes };
};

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

  const start = new Date(year, month, day, parsedTime.hours, parsedTime.minutes, 0, 0);
  const end = new Date(start.getTime() + APPOINTMENT_SLOT_DURATION_MINUTES * 60 * 1000);
  const autoCompleteAt = new Date(start.getTime() + AUTO_COMPLETE_AFTER_MINUTES * 60 * 1000);

  return { start, end, autoCompleteAt };
};

export const canDoctorCompleteAppointment = (appointment, now = Date.now()) => {
  if (!appointment || appointment.status !== "approved") return false;
  const window = getAppointmentWindow(appointment);
  if (!window) return false;
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  return nowMs >= window.start.getTime() && nowMs < window.end.getTime();
};

const PRESCRIPTION_UPDATE_WINDOW_MS = 24 * 60 * 60 * 1000;

export const canUpdatePrescription = (prescription, now = Date.now()) => {
  if (!prescription?.createdAt) return false;
  const createdMs = new Date(prescription.createdAt).getTime();
  if (Number.isNaN(createdMs)) return false;
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  return nowMs - createdMs <= PRESCRIPTION_UPDATE_WINDOW_MS;
};

export const canUpdateVitals = (appointment, now = Date.now()) => {
  if (!appointment?.vitals?.assignedAt) return false;
  const assignedMs = new Date(appointment.vitals.assignedAt).getTime();
  if (Number.isNaN(assignedMs)) return false;
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  return nowMs - assignedMs <= PRESCRIPTION_UPDATE_WINDOW_MS;
};
