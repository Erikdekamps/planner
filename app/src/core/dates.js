/**
 * Dates as plain text: 'YYYY-MM-DD'. No time, no time zone.
 * All maths runs in UTC, so a summer-time switch can never shift a day.
 */

const DAY = 86400000;
const SHAPE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True when `text` is a real calendar date written as YYYY-MM-DD. */
export function isDate(text) {
  const m = SHAPE.exec(String(text));
  if (!m) return false;
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return new Date(ms).toISOString().slice(0, 10) === text;
}

function toMs(date) {
  if (!isDate(date)) throw new RangeError(`Not a date: ${date}`);
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** The date `days` after `date`. A negative number goes back. */
export function addDays(date, days) {
  return new Date(toMs(date) + days * DAY).toISOString().slice(0, 10);
}

/** How many days `to` is after `from`. Negative when it is before. */
export function diffDays(from, to) {
  return Math.round((toMs(to) - toMs(from)) / DAY);
}

/** Today in the computer's own time zone, as YYYY-MM-DD. */
export function today(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
