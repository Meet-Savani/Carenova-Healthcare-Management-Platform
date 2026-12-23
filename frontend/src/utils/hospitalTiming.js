export const INTERVAL_OPTIONS = [
  { value: 15, label: "15 min" },
  { value: 20, label: "20 min" },
  { value: 30, label: "30 min" },
];

export const DEFAULT_FALLBACK_SLOTS = [
  "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM",
  "11:00 AM", "11:30 AM", "12:00 PM", "12:30 PM",
  "05:00 PM", "05:30 PM", "06:00 PM", "06:30 PM",
  "07:00 PM", "07:30 PM",
];

export const parseHHMMToMinutes = (hhmm) => {
  if (!hhmm || typeof hhmm !== "string") return null;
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
  const modifier = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${modifier}`;
};

export const formatHHMMTo12h = (hhmm) => {
  const mins = parseHHMMToMinutes(hhmm);
  if (mins === null) return hhmm || "--";
  return formatMinutesTo12h(mins);
};

export const generateHospitalSlots = ({
  isClosed = false,
  openTime = "09:00",
  closeTime = "20:00",
  intervalMinutes = 30,
  breakEnabled = true,
  breakStart = "13:00",
  breakEnd = "17:00",
}) => {
  if (isClosed) return [];
  const openMin = parseHHMMToMinutes(openTime);
  const closeMin = parseHHMMToMinutes(closeTime);
  const interval = Number(intervalMinutes) || 30;
  if (openMin === null || closeMin === null || interval <= 0 || closeMin <= openMin) {
    return [];
  }

  const bStart = breakEnabled ? parseHHMMToMinutes(breakStart) : null;
  const bEnd = breakEnabled ? parseHHMMToMinutes(breakEnd) : null;
  const hasValidBreak =
    Boolean(breakEnabled) && bStart !== null && bEnd !== null && bEnd > bStart;

  const slots = [];
  for (let m = openMin; m + interval <= closeMin; m += interval) {
    const slotEnd = m + interval;
    if (hasValidBreak && m < bEnd && slotEnd > bStart) continue;
    slots.push(formatMinutesTo12h(m));
  }
  return slots;
};

/**
 * Computes current live hospital OPD status from an effective timing payload.
 */
export const getLiveOpdStatus = (timing, now = new Date()) => {
  if (!timing) {
    return {
      state: "open",
      label: "OPD Active",
      hoursText: "Mon–Fri 09:00 AM – 08:00 PM • Sat 09:00 AM – 01:00 PM",
      breakText: "Break: 01:00 PM – 05:00 PM",
    };
  }

  if (timing.isClosed || timing.isSunday || timing.emergencyOnly) {
    return {
      state: "emergency",
      label: "24/7 Emergency",
      hoursText: timing.label || "Routine OPD Closed Today • 24/7 Emergency Open",
      breakText: "",
    };
  }

  const openMin = parseHHMMToMinutes(timing.openTime) ?? 540;
  const closeMin = parseHHMMToMinutes(timing.closeTime) ?? 1200;
  const bStart = timing.breakEnabled ? parseHHMMToMinutes(timing.breakStart) : null;
  const bEnd = timing.breakEnabled ? parseHHMMToMinutes(timing.breakEnd) : null;
  const hasBreak = Boolean(timing.breakEnabled) && bStart !== null && bEnd !== null && bEnd > bStart;

  const currentMin = now.getHours() * 60 + now.getMinutes();
  const hoursText = `${timing.openTimeLabel || formatHHMMTo12h(timing.openTime)} – ${
    timing.closeTimeLabel || formatHHMMTo12h(timing.closeTime)
  }`;
  const breakText = hasBreak
    ? `Break: ${timing.breakStartLabel || formatHHMMTo12h(timing.breakStart)} – ${
        timing.breakEndLabel || formatHHMMTo12h(timing.breakEnd)
      }`
    : "";

  if (hasBreak && currentMin >= bStart && currentMin < bEnd) {
    return {
      state: "break",
      label: "Afternoon Break",
      hoursText,
      breakText,
    };
  }

  if (currentMin >= openMin && currentMin < closeMin) {
    return {
      state: "open",
      label: "OPD Live",
      hoursText,
      breakText,
    };
  }

  return {
    state: "closed",
    label: "After OPD Hours",
    hoursText,
    breakText,
  };
};
