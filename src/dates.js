// Local calendar-day arithmetic.
//
// A day is identified by a local "YYYY-MM-DD" key. Parsing uses local noon so that
// adding days never lands on a DST gap, and differences go through UTC day serials so a
// 23- or 25-hour day still counts as exactly one day.

export function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

export function isDateKey(k) {
  return typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && dateKey(parseDay(k)) === k;
}

export function parseDay(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(k, n) {
  const d = parseDay(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

function utcSerial(k) {
  const [y, m, d] = k.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

export function daysBetween(a, b) {
  return Math.round(utcSerial(b) - utcSerial(a));
}

// Continuous day number (2000-01-01 = 0). Used for content rotation so that schedules do
// not restart on 1 January.
export function daySerial(k) {
  return daysBetween('2000-01-01', k);
}

export function ordinal(k) {
  return daysBetween(`${k.slice(0, 4)}-01-01`, k) + 1;
}

export function daysInYear(k) {
  return ordinal(`${k.slice(0, 4)}-12-31`);
}

// Milliseconds until the next local midnight (plus a small margin so the new date is
// definitely in effect when the timer fires).
export function msUntilNextDay(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
  return Math.max(1000, next - now);
}
