import HospitalTiming from '../models/HospitalTiming.js';
import { emitDataUpdate } from '../socket.js';
import {
  DEFAULT_WEEKDAY_TIMING,
  DEFAULT_SATURDAY_TIMING,
  parseHHMMToMinutes,
  normalizeUtcDate,
  getTodayUtcMidnight,
  cleanupExpiredHospitalTimingOverrides,
  resolveHospitalTimingForDate
} from '../utils/hospitalTiming.js';

const ALLOWED_INTERVALS = [15, 20, 30];

const validateTimingFields = ({
  isClosed = false,
  openTime,
  closeTime,
  intervalMinutes,
  breakEnabled = false,
  breakStart,
  breakEnd
}) => {
  if (isClosed) return null;

  const openMin = parseHHMMToMinutes(openTime);
  const closeMin = parseHHMMToMinutes(closeTime);
  if (openMin === null || closeMin === null || closeMin <= openMin) {
    return 'Closing time must be later than opening time.';
  }

  const interval = Number(intervalMinutes);
  if (!ALLOWED_INTERVALS.includes(interval)) {
    return 'Appointment interval must be 15, 20, or 30 minutes.';
  }

  if (closeMin - openMin < interval) {
    return 'Opening hours must fit at least one consultation interval.';
  }

  if (breakEnabled) {
    const bStart = parseHHMMToMinutes(breakStart);
    const bEnd = parseHHMMToMinutes(breakEnd);
    if (bStart === null || bEnd === null || bEnd <= bStart) {
      return 'Break end time must be later than break start time.';
    }
    if (bStart < openMin || bEnd > closeMin) {
      return 'Noon break time must stay within opening and closing hours (or click No Break).';
    }
  }

  return null;
};

export const getHospitalTimings = async (req, res) => {
  try {
    await cleanupExpiredHospitalTimingOverrides();
    const todayUtc = getTodayUtcMidnight();

    const [weekdayDoc, saturdayDoc, overrides] = await Promise.all([
      HospitalTiming.findOne({ scope: { $in: ['weekday', 'default'] } })
        .sort({ updatedAt: -1 })
        .lean(),
      HospitalTiming.findOne({ scope: 'saturday' }).lean(),
      HospitalTiming.find({
        isDefault: false,
        scope: { $in: ['single-day', 'multi-day'] },
        endDate: { $gte: todayUtc }
      })
        .sort({ startDate: 1, createdAt: -1 })
        .lean()
    ]);

    const weekdayTiming = weekdayDoc || DEFAULT_WEEKDAY_TIMING;
    const saturdayTiming = saturdayDoc || DEFAULT_SATURDAY_TIMING;

    res.json({
      defaultTiming: weekdayTiming,
      weekdayTiming,
      saturdayTiming,
      sundayPolicy: {
        isClosed: true,
        emergencyOnly: true,
        label: 'Only 24/7 Emergency Open'
      },
      overrides
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getEffectiveHospitalTiming = async (req, res) => {
  try {
    const effective = await resolveHospitalTimingForDate(req.query.date);
    res.json(effective);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const upsertRegularHospitalTiming = async (req, res, forcedScope = null) => {
  try {
    const targetScope = forcedScope || (req.body.scope === 'saturday' ? 'saturday' : 'weekday');
    const isSaturday = targetScope === 'saturday';

    const {
      isClosed = false,
      openTime = '09:00',
      closeTime = isSaturday ? '13:00' : '20:00',
      intervalMinutes = 30,
      breakEnabled = !isSaturday,
      breakStart = isSaturday ? '' : '13:00',
      breakEnd = isSaturday ? '' : '17:00',
      label = isSaturday ? 'Weekend Hours (Saturday)' : 'Weekday Hours (Mon - Fri)'
    } = req.body;

    const effectiveClosed = isSaturday ? Boolean(isClosed) : false;

    const validationError = validateTimingFields({
      isClosed: effectiveClosed,
      openTime,
      closeTime,
      intervalMinutes,
      breakEnabled: Boolean(breakEnabled),
      breakStart,
      breakEnd
    });

    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const query =
      targetScope === 'weekday'
        ? { scope: { $in: ['weekday', 'default'] } }
        : { scope: 'saturday' };

    const updated = await HospitalTiming.findOneAndUpdate(
      query,
      {
        $set: {
          isDefault: true,
          scope: targetScope,
          label: String(label || (isSaturday ? 'Weekend Hours (Saturday)' : 'Weekday Hours (Mon - Fri)')).trim(),
          isClosed: effectiveClosed,
          openTime: effectiveClosed ? '00:00' : openTime,
          closeTime: effectiveClosed ? '00:00' : closeTime,
          intervalMinutes: Number(intervalMinutes),
          breakEnabled: Boolean(!effectiveClosed && breakEnabled),
          breakStart: !effectiveClosed && breakEnabled ? breakStart : '',
          breakEnd: !effectiveClosed && breakEnabled ? breakEnd : '',
          updatedAt: new Date()
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    emitDataUpdate('hospital_timing', { scope: targetScope });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const upsertDefaultHospitalTiming = (req, res) => upsertRegularHospitalTiming(req, res, null);
export const upsertWeekdayHospitalTiming = (req, res) => upsertRegularHospitalTiming(req, res, 'weekday');
export const upsertSaturdayHospitalTiming = (req, res) => upsertRegularHospitalTiming(req, res, 'saturday');

export const createHospitalTimingOverride = async (req, res) => {
  try {
    const {
      scope = 'single-day',
      label = '',
      startDate,
      endDate,
      isClosed = false,
      openTime = '09:00',
      closeTime = '20:00',
      intervalMinutes = 30,
      breakEnabled = true,
      breakStart = '13:00',
      breakEnd = '17:00'
    } = req.body;

    if (!['single-day', 'multi-day'].includes(scope)) {
      return res.status(400).json({ message: 'Invalid schedule scope.' });
    }

    const normStart = normalizeUtcDate(startDate);
    const normEnd = scope === 'single-day' ? normStart : normalizeUtcDate(endDate);

    if (!normStart || !normEnd) {
      return res.status(400).json({ message: 'Valid start and end dates are required.' });
    }

    if (normEnd.getTime() < getTodayUtcMidnight().getTime()) {
      return res.status(400).json({ message: 'Schedule date cannot be in the past.' });
    }

    if (scope === 'single-day' && normStart.getUTCDay() === 0) {
      return res.status(400).json({
        message: 'Sundays are always closed for scheduled appointments (only 24/7 emergency care is open).'
      });
    }

    if (normEnd.getTime() < normStart.getTime()) {
      return res.status(400).json({ message: 'End date cannot be earlier than start date.' });
    }

    const validationError = validateTimingFields({
      isClosed: Boolean(isClosed),
      openTime,
      closeTime,
      intervalMinutes,
      breakEnabled: Boolean(breakEnabled),
      breakStart,
      breakEnd
    });

    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const created = await HospitalTiming.create({
      isDefault: false,
      scope,
      label: String(label || '').trim(),
      startDate: normStart,
      endDate: normEnd,
      isClosed: Boolean(isClosed),
      openTime: isClosed ? '00:00' : openTime,
      closeTime: isClosed ? '00:00' : closeTime,
      intervalMinutes: Number(intervalMinutes) || 30,
      breakEnabled: Boolean(!isClosed && breakEnabled),
      breakStart: !isClosed && breakEnabled ? breakStart : '',
      breakEnd: !isClosed && breakEnabled ? breakEnd : ''
    });

    emitDataUpdate('hospital_timing', { scope, id: created._id });
    res.status(201).json(created);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteHospitalTimingOverride = async (req, res) => {
  try {
    const deleted = await HospitalTiming.findOneAndDelete({
      _id: req.params.id,
      isDefault: false
    });
    if (!deleted) {
      return res.status(404).json({ message: 'Schedule entry not found.' });
    }

    emitDataUpdate('hospital_timing', { id: req.params.id });
    res.json({ message: 'Hospital schedule override removed.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
