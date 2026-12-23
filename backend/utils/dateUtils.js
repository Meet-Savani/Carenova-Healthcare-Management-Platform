/**
 * Formats a date value as DD/MM/YYYY (Indian standard date format).
 */
export const formatDate = (value) => {
  if (!value) return '';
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

  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
};
