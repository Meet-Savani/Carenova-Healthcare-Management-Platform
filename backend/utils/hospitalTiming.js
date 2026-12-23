import HospitalTiming from '../models/HospitalTiming.js';
import { emitDataUpdate } from '../socket.js';

export const DEFAULT_WEEKDAY_TIMING = {
  isDefault: true,
  scope: 'weekday',
  label: 'Weekday Hours (Mon - Fri)',
  isClosed: false,
  openTime: '09:00',
  closeTime: '20:00',
  intervalMinutes: 30,
  breakEnabled: true,
  breakStart: '13:00',
  breakEnd: '17:00'
};

export const DEFAULT_SATURDAY_TIMING = {
  isDefault: true,
  scope: 'saturday',
  label: 'Weekend Hours (Saturday)',
  isClosed: false,
  openTime: '09:00',
  closeTime: '13:00',
  intervalMinutes: 30,
  breakEnabled: false,
  breakStart: '',
  breakEnd: ''
};

export const parseHHMMToMinutes = (hhmm) => {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
};

const formatMinutesTo12h = (totalMinutes) => {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  let hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  const modifier = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${modifier}`;
};

const generateHospitalSlots = (timing) => {
  if (!timing || timing.isClosed) return [];

  const openMin = parseHHMMToMinutes(timing.openTime);
  const closeMin = parseHHMMToMinutes(timing.closeTime);
  const interval = Number(timing.intervalMinutes) || 30;

  if (openMin === null || closeMin === null || interval <= 0 || closeMin <= openMin) {
    return [];
  }

  const breakEnabled = Boolean(timing.breakEnabled);
  const breakStartMin = breakEnabled ? parseHHMMToMinutes(timing.breakStart) : null;
  const breakEndMin = breakEnabled ? parseHHMMToMinutes(timing.breakEnd) : null;
  const hasValidBreak =
    breakEnabled &&
    breakStartMin !== null &&
    breakEndMin !== null &&
    breakEndMin > breakStartMin;

  const slots = [];
  for (let m = openMin; m + interval <= closeMin; m += interval) {
    const slotEnd = m + interval;
    if (hasValidBreak && m < breakEndMin && slotEnd > breakStartMin) {
      continue;
    }
    slots.push(formatMinutesTo12h(m));
  }

  return slots;
};

export const normalizeUtcDate = (dateInput) => {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
};

export const getTodayUtcMidnight = (now = new Date()) =>
  new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0));

export const cleanupExpiredHospitalTimingOverrides = async () => {
  try {
    const todayUtc = getTodayUtcMidnight();
    const result = await HospitalTiming.deleteMany({
      isDefault: false,
      scope: { $in: ['single-day', 'multi-day'] },
      endDate: { $lt: todayUtc }
    });
    if (result.deletedCount > 0) {
      emitDataUpdate('hospital_timing', { expiredRemoved: result.deletedCount });
    }
    return result.deletedCount || 0;
  } catch (error) {
    console.error('Cleanup expired hospital timings failed:', error.message);
    return 0;
  }
};

export const resolveHospitalTimingForDate = async (dateInput) => {
  const queryDate = normalizeUtcDate(dateInput || new Date());
  const dayOfWeek = queryDate ? queryDate.getUTCDay() : new Date().getDay();

  // Sunday: scheduled appointments do not exist; only 24/7 emergency is open
  if (dayOfWeek === 0) {
    return {
      scope: 'sunday',
      dayType: 'sunday',
      label: 'Sunday Closed — Only 24/7 Emergency Open',
      isClosed: true,
      isSunday: true,
      emergencyOnly: true,
      openTime: '00:00',
      closeTime: '00:00',
      openTimeLabel: 'Closed',
      closeTimeLabel: 'Closed',
      intervalMinutes: 30,
      breakEnabled: false,
      breakStart: '',
      breakEnd: '',
      breakStartLabel: '',
      breakEndLabel: '',
      slots: []
    };
  }

  let override = null;
  if (queryDate) {
    override = await HospitalTiming.findOne({
      isDefault: false,
      scope: { $in: ['single-day', 'multi-day'] },
      startDate: { $lte: queryDate },
      endDate: { $gte: queryDate }
    })
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean();
  }

  let selectedDoc = override;
  const isSaturday = dayOfWeek === 6;

  if (!selectedDoc) {
    if (isSaturday) {
      selectedDoc =
        (await HospitalTiming.findOne({ scope: 'saturday' }).lean()) ||
        DEFAULT_SATURDAY_TIMING;
    } else {
      selectedDoc =
        (await HospitalTiming.findOne({ scope: { $in: ['weekday', 'default'] } })
          .sort({ updatedAt: -1 })
          .lean()) || DEFAULT_WEEKDAY_TIMING;
    }
  }

  const slots = generateHospitalSlots(selectedDoc);

  const breakActive = Boolean(selectedDoc.breakEnabled);
  return {
    scope: selectedDoc.scope || (override ? 'single-day' : isSaturday ? 'saturday' : 'weekday'),
    dayType: isSaturday ? 'saturday' : 'weekday',
    label: selectedDoc.label || '',
    isClosed: Boolean(selectedDoc.isClosed),
    isSunday: false,
    emergencyOnly: false,
    openTime: selectedDoc.openTime,
    closeTime: selectedDoc.closeTime,
    openTimeLabel: formatMinutesTo12h(parseHHMMToMinutes(selectedDoc.openTime) ?? 540),
    closeTimeLabel: formatMinutesTo12h(parseHHMMToMinutes(selectedDoc.closeTime) ?? (isSaturday ? 780 : 1200)),
    intervalMinutes: Number(selectedDoc.intervalMinutes) || 30,
    breakEnabled: breakActive,
    breakStart: breakActive ? (selectedDoc.breakStart || '13:00') : '',
    breakEnd: breakActive ? (selectedDoc.breakEnd || '17:00') : '',
    breakStartLabel: breakActive ? formatMinutesTo12h(parseHHMMToMinutes(selectedDoc.breakStart) ?? 780) : '',
    breakEndLabel: breakActive ? formatMinutesTo12h(parseHHMMToMinutes(selectedDoc.breakEnd) ?? 1020) : '',
    slots
  };
};
