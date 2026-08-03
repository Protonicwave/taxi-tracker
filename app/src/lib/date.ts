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
const DAY_MONTH_SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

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

/** `"24 Jul"` — the payment split strip's boundary date, said in passing. */
export function formatDayMonthShort(date: Date): string {
  return DAY_MONTH_SHORT.format(date);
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

/*
 * ---------------------------------------------------------------------------
 * The working day (the shift day, not the calendar day)
 * ---------------------------------------------------------------------------
 * The driver works past midnight, so a calendar day is the wrong unit: a fare
 * taken at 00:40 belongs to the night before. The working day therefore runs
 * from one boundary to the next, the boundary being a number of minutes past
 * midnight (3:00 am by default — a window he is reliably not working, so a
 * fixed cutoff never splits a real shift).
 *
 * `transaction.date` has always meant "the day it counts for" rather than a
 * calendar date, so nothing about the stored shape changes here; only the rule
 * that picks the value does. These are the single home for that rule — no
 * caller anywhere may re-derive the offset for itself.
 */

/** The working day ends at 3:00 am unless the shared setting says otherwise. */
export const DAY_BOUNDARY_DEFAULT_MINUTES = 180;

/** Midnight: the feature turned off, behaving exactly as a calendar day. */
export const DAY_BOUNDARY_MIN_MINUTES = 0;

/** 6:00 am, past which a boundary would start eating into the next morning. */
export const DAY_BOUNDARY_MAX_MINUTES = 360;

/** The boundary is chosen in half hours, so the stepper has ~12 stops. */
export const DAY_BOUNDARY_STEP_MINUTES = 30;

/**
 * Is this a boundary the app is allowed to store? Whole half hours from
 * midnight to 6:00 am. Both the data layer and `firestore.rules` enforce it.
 */
export function isDayBoundaryMinutes(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= DAY_BOUNDARY_MIN_MINUTES &&
    value <= DAY_BOUNDARY_MAX_MINUTES &&
    value % DAY_BOUNDARY_STEP_MINUTES === 0
  );
}

/** How far into its local day an instant is, in minutes. */
function minutesOfDay(instant: Date): number {
  return instant.getHours() * 60 + instant.getMinutes();
}

/**
 * Is this instant in the small-hours window that still counts for the night
 * before? False whenever the boundary is midnight, so the off setting has no
 * night marker and no relabelled hero.
 *
 * The header, the hero label and {@link shiftDate} all read this; nothing else
 * should work it out again.
 */
export function isNightWindow(instant: Date, boundaryMinutes: number): boolean {
  if (boundaryMinutes <= 0) return false;
  return minutesOfDay(instant) < boundaryMinutes;
}

/**
 * The working day an instant counts towards, as `YYYY-MM-DD`. At or after the
 * boundary this is simply the local calendar day; before it, the previous one.
 * With a boundary of 0 it is indistinguishable from {@link toISODate}.
 *
 * Deliberately **calendar** arithmetic: it steps the day number back by one and
 * lets the `Date` constructor normalise across months, years and leap days.
 * Subtracting `boundaryMinutes` worth of milliseconds from the timestamp would
 * look equivalent and be wrong — on the British Summer Time changeovers a local
 * day is 23 or 25 hours long, so an offset lands in the wrong day (at 03:30 on
 * 29 March, and at 02:30 on 25 October).
 *
 * Only ever applied to *now*. A date that has already been chosen — a calendar
 * cell, a stored `transaction.date` — must never be run through this.
 */
export function shiftDate(instant: Date, boundaryMinutes: number): string {
  if (!isNightWindow(instant, boundaryMinutes)) return toISODate(instant);
  const previousDay = new Date(instant.getFullYear(), instant.getMonth(), instant.getDate() - 1);
  return toISODate(previousDay);
}

/**
 * The boundary as the Settings sheet shows it: `"Midnight"` for the off
 * setting, otherwise a 12-hour time such as `"3:00 am"` or `"12:30 am"` (the
 * mockup's wording). Hand-rolled rather than `Intl` so the exact spacing and
 * casing are ours; only ever called with a valid boundary, which is always a
 * morning hour, hence the fixed `am`.
 */
export function formatDayBoundary(boundaryMinutes: number): string {
  if (boundaryMinutes <= 0) return 'Midnight';
  const hours = Math.floor(boundaryMinutes / 60) % 12 || 12;
  const minutes = boundaryMinutes % 60;
  return `${hours}:${String(minutes).padStart(2, '0')} am`;
}
