/** Date and time helpers, all UK locale. */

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
const DAY_MONTH_SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** `"Monday"`. */
export function formatWeekday(date: Date): string {
  return WEEKDAY.format(date);
}

/** `"18 July"`. */
export function formatDayMonth(date: Date): string {
  return DAY_MONTH.format(date);
}

/** `"Sat, 18 Jul"`. */
export function formatDayShort(date: Date): string {
  return DAY_SHORT.format(date);
}

/** `"24 Jul"`. */
export function formatDayMonthShort(date: Date): string {
  return DAY_MONTH_SHORT.format(date);
}

/** `"July 2026"`. */
export function formatMonthYear(date: Date): string {
  return MONTH_LONG_YEAR.format(date);
}

/** `"July"`. */
export function formatMonthLong(date: Date): string {
  return MONTH_LONG.format(date);
}

/** `"Jul"`. */
export function formatMonthShort(date: Date): string {
  return MONTH_SHORT.format(date);
}

/** `"Wed 22"`. */
export function formatWeekdayDay(date: Date): string {
  return WEEKDAY_SHORT_DAY.format(date);
}

/** `"Jul 26"`. */
export function formatMonthShortYear(date: Date): string {
  return MONTH_SHORT_YEAR_2.format(date);
}

/**
 * Parses as a local date. `new Date("YYYY-MM-DD")` parses as UTC midnight and
 * can shift the day.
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

/** Local calendar day as `YYYY-MM-DD`, not UTC. */
export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/*
 * The working day. A fare at 00:40 belongs to the night before, so the day
 * runs from one boundary to the next, measured in minutes past midnight. The
 * default of 3:00 am falls when no shift is running. These helpers are the
 * only place that rule lives; callers must not re-derive the offset.
 */

export const DAY_BOUNDARY_DEFAULT_MINUTES = 180;

/** Midnight, which turns the feature off. */
export const DAY_BOUNDARY_MIN_MINUTES = 0;

export const DAY_BOUNDARY_MAX_MINUTES = 360;

export const DAY_BOUNDARY_STEP_MINUTES = 30;

/** Half hours from midnight to 6:00 am, also enforced by `firestore.rules`. */
export function isDayBoundaryMinutes(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= DAY_BOUNDARY_MIN_MINUTES &&
    value <= DAY_BOUNDARY_MAX_MINUTES &&
    value % DAY_BOUNDARY_STEP_MINUTES === 0
  );
}

function minutesOfDay(instant: Date): number {
  return instant.getHours() * 60 + instant.getMinutes();
}

/**
 * True before the boundary in the small hours. Always false for a midnight
 * boundary, so the off setting shows no night marker.
 */
export function isNightWindow(instant: Date, boundaryMinutes: number): boolean {
  if (boundaryMinutes <= 0) return false;
  return minutesOfDay(instant) < boundaryMinutes;
}

/**
 * Uses calendar arithmetic, stepping the day number back and letting `Date`
 * normalise. Subtracting milliseconds would break on the British Summer Time
 * changeovers, when a local day is 23 or 25 hours long. Apply only to the
 * current instant, never to a date already chosen such as a calendar cell or
 * a stored `transaction.date`.
 */
export function shiftDate(instant: Date, boundaryMinutes: number): string {
  if (!isNightWindow(instant, boundaryMinutes)) return toISODate(instant);
  const previousDay = new Date(instant.getFullYear(), instant.getMonth(), instant.getDate() - 1);
  return toISODate(previousDay);
}

/**
 * Hand-rolled rather than `Intl` to control spacing and casing. Valid
 * boundaries are always morning hours, hence the fixed `am`.
 */
export function formatDayBoundary(boundaryMinutes: number): string {
  if (boundaryMinutes <= 0) return 'Midnight';
  const hours = Math.floor(boundaryMinutes / 60) % 12 || 12;
  const minutes = boundaryMinutes % 60;
  return `${hours}:${String(minutes).padStart(2, '0')} am`;
}
