/**
 * Extracts normalized YYYY-MM-DD key matching formatDate UTC-midnight handling.
 */
export const toIsoDateKey = (value) => {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";

  const isUtcMidnight =
    d.getUTCHours() === 0 &&
    d.getUTCMinutes() === 0 &&
    d.getUTCSeconds() === 0 &&
    d.getUTCMilliseconds() === 0;

  const day = isUtcMidnight ? d.getUTCDate() : d.getDate();
  const month = (isUtcMidnight ? d.getUTCMonth() : d.getMonth()) + 1;
  const year = isUtcMidnight ? d.getUTCFullYear() : d.getFullYear();

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
};

/**
 * Formats a date value as DD/MM/YYYY (Indian standard date format).
 */
export const formatDate = (value) => {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);

  const isUtcMidnight =
    d.getUTCHours() === 0 &&
    d.getUTCMinutes() === 0 &&
    d.getUTCSeconds() === 0 &&
    d.getUTCMilliseconds() === 0;

  const day = isUtcMidnight ? d.getUTCDate() : d.getDate();
  const month = (isUtcMidnight ? d.getUTCMonth() : d.getMonth()) + 1;
  const year = isUtcMidnight ? d.getUTCFullYear() : d.getFullYear();

  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
};

/**
 * Builds accurate daily (-10d..+2d), current Mon..Sun week, and rolling 3-month series
 * from appointment and optional payment arrays.
 */
export const buildDashboardSeries = (appointments = [], payments = []) => {
  const dateMap = new Map();
  const monthMap = new Map();

  for (const a of appointments) {
    if (["rejected", "cancelled"].includes(a.status)) continue;

    // Scheduled At = actual date and time booking was created
    const scheduledKey = toIsoDateKey(a.createdAt || a.date);
    if (scheduledKey) {
      if (!dateMap.has(scheduledKey)) dateMap.set(scheduledKey, { scheduled: 0, completed: 0, revenue: 0 });
      dateMap.get(scheduledKey).scheduled += 1;

      const scheduledMonthKey = scheduledKey.slice(0, 7);
      if (!monthMap.has(scheduledMonthKey)) monthMap.set(scheduledMonthKey, { scheduled: 0, completed: 0, revenue: 0 });
      monthMap.get(scheduledMonthKey).scheduled += 1;
    }

    // Completed = exact completedAt (appointment time + 30m on auto-complete, or manual click time; fallback to appointment date for legacy records)
    if (a.status === "completed") {
      const completedKey = toIsoDateKey(a.completedAt || a.date);
      if (completedKey) {
        if (!dateMap.has(completedKey)) dateMap.set(completedKey, { scheduled: 0, completed: 0, revenue: 0 });
        dateMap.get(completedKey).completed += 1;

        const completedMonthKey = completedKey.slice(0, 7);
        if (!monthMap.has(completedMonthKey)) monthMap.set(completedMonthKey, { scheduled: 0, completed: 0, revenue: 0 });
        monthMap.get(completedMonthKey).completed += 1;
      }
    }
  }

  for (const p of payments) {
    const key = toIsoDateKey(p.appointmentId?.date || p.createdAt);
    if (!key) continue;
    const amt = Number(p.amount) || 0;
    if (!dateMap.has(key)) dateMap.set(key, { scheduled: 0, completed: 0, revenue: 0 });
    dateMap.get(key).revenue += amt;

    const mKey = key.slice(0, 7);
    if (!monthMap.has(mKey)) monthMap.set(mKey, { scheduled: 0, completed: 0, revenue: 0 });
    monthMap.get(mKey).revenue += amt;
  }

  const now = new Date();
  const dailyHistory = [];
  for (let offset = -10; offset <= 2; offset += 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const match = dateMap.get(key);
    const shortLabel = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
    dailyHistory.push({
      dateKey: key,
      label: shortLabel,
      fullLabel: `${shortLabel}/${d.getFullYear()}`,
      scheduled: match?.scheduled || 0,
      completed: match?.completed || 0,
      revenue: match?.revenue || 0,
    });
  }

  const dayOfWeek = now.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const weeklyActivity = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday + i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const match = dateMap.get(key);
    const shortDate = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
    weeklyActivity.push({
      day: dayNames[i],
      fullLabel: `${dayNames[i]} · ${shortDate}/${d.getFullYear()}`,
      dateKey: key,
      scheduled: match?.scheduled || 0,
      completed: match?.completed || 0,
    });
  }

  const monthlyHistory = [];
  for (let i = 2; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const match = monthMap.get(mKey);
    monthlyHistory.push({
      label: d.toLocaleString("en-US", { month: "short" }),
      fullLabel: d.toLocaleString("en-US", { month: "long", year: "numeric" }),
      monthKey: mKey,
      scheduled: match?.scheduled || 0,
      completed: match?.completed || 0,
      revenue: match?.revenue || 0,
    });
  }

  return { dailyHistory, weeklyActivity, monthlyHistory };
};
