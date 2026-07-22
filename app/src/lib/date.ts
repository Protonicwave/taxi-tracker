/** Date/time formatting helpers, all UK locale. Pure and unit-tested. */

const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });
const DAY_MONTH = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });
const DAY_SHORT = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const MONTH_LONG_YEAR = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
const MONTH_LONG = new Intl.DateTimeFormat('en-GB', { month: 'long' });
const MONTH_SHORT = new Intl.DateTimeFormat('en-GB', { month: 'short' });
const MONTH_SHORT_YEAR_2 = new Intl.DateTimeFormat('en-GB', { month: 'short', year: '2-digit' });
const WEEKDAY_SHORT_DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric' });

/** `"Monday"`. */
export function formatWeekday(date: Date): string {
  return WEEKDAY.format(date);
}

/** `"18 July"`. */
export function formatDayMonth(date: Date): string {
  return DAY_MONTH.format(date);
}

/** `"Sat, 18 Jul"` — a compact weekday-and-date label for ledger rows. */
export function formatDayShort(date: Date): string {
  return DAY_SHORT.format(date);
}

/** `"July 2026"`. */
export function formatMonthYear(date: Date): string {
  return MONTH_LONG_YEAR.format(date);
}

/** `"July"` — the calendar's month crumb and cell labels. */
export function formatMonthLong(date: Date): string {
  return MONTH_LONG.format(date);
}

/** `"Jul"`. */
export function formatMonthShort(date: Date): string {
  return MONTH_SHORT.format(date);
}

/** `"Wed 22"` — the calendar's day crumb. */
export function formatWeekdayDay(date: Date): string {
  return WEEKDAY_SHORT_DAY.format(date);
}

/** `"Jul 26"`. */
export function formatMonthShortYear(date: Date): string {
  return MONTH_SHORT_YEAR_2.format(date);
}

/**
 * Parse a `YYYY-MM-DD` string as a **local** calendar date, so formatting never
 * shifts the day across a timezone boundary (unlike `new Date("YYYY-MM-DD")`,
 * which is parsed as UTC midnight).
 */
export function parseISODate(iso: string): Date {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  return new Date(year, month - 1, day);
}

/** 24-hour `"HH:MM"`, e.g. `"08:42"`. */
export function formatTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/** Local calendar day as `YYYY-MM-DD` (not UTC, so it matches the driver's day). */
export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
