import { formatDayMonthShort, parseISODate, toISODate } from '@/lib/date';
import type {
  CalendarCellState,
  CalendarData,
  CalendarWorkedDay,
  HeatBin,
} from './calendarSelection';

// Weeks run Monday to Sunday, so a week straddling two months keeps its full
// total and the weeks of a month do not sum to the month. That is deliberate:
// the rail shows what each week earned.

export interface CalendarWeekTotal {
  /** The week's Monday. */
  readonly weekStart: string;
  readonly total: number;
  readonly daysWorked: number;
}

/**
 * Weeks with at least one worked day, keyed by Monday in ascending order.
 * Unworked weeks are absent rather than zero, so the usual-week benchmark
 * counts back over real weeks without filtering.
 */
export type CalendarWeekIndex = ReadonlyMap<string, CalendarWeekTotal>;

export interface CalendarWeekDay {
  readonly date: string;
  readonly day: number;
  /** Monday is 0, Sunday is 6. */
  readonly weekday: number;
  readonly state: CalendarCellState;
  readonly bin: HeatBin | null;
  readonly total: number;
  readonly trips: number;
  readonly isToday: boolean;
  /** Always `true` at the week level, where there is no month. */
  readonly inMonth: boolean;
}

export interface CalendarWeekSummary {
  readonly weekStart: string;
  readonly weekEnd: string;
  readonly total: number;
  readonly daysWorked: number;
  readonly avgPerWorkedDay: number;
  /** Exactly seven days, Monday first. */
  readonly days: readonly CalendarWeekDay[];
}

export interface CalendarWeekRow {
  readonly weekStart: string;
  /** The full week's takings, including days outside the month. */
  readonly total: number;
  readonly daysWorked: number;
  /** Days from the neighbouring month have `inMonth: false`. */
  readonly days: readonly CalendarWeekDay[];
  readonly isFuture: boolean;
}

export const USUAL_WEEK_WINDOW = 8;

/** Below this many worked weeks the benchmark is withheld. */
export const USUAL_WEEK_MINIMUM = 4;

export interface CalendarUsualWeek {
  readonly usual: number;
  readonly sampleSize: number;
  /** The week on screen less the usual week; negative is below. */
  readonly difference: number;
}

/** With no data both bounds collapse onto the week containing today. */
export interface CalendarWeekBounds {
  readonly hasData: boolean;
  readonly earliestWeek: string;
  readonly currentWeek: string;
}

/** Money is summed in pennies to avoid float drift. */
function toPennies(amount: number): number {
  return Math.round(amount * 100);
}

/**
 * Calendar arithmetic rather than a `delta * 86400000` offset: a local day is
 * 23 or 25 hours long at the British Summer Time changeovers.
 */
export function shiftDay(date: string, delta: number): string {
  const day = parseISODate(date);
  day.setDate(day.getDate() + delta);
  return toISODate(day);
}

/** Monday is 0, Sunday is 6. */
function weekdayIndex(date: string): number {
  return (parseISODate(date).getDay() + 6) % 7;
}

/** The Monday of the week containing a date. */
export function weekStartOf(date: string): string {
  return shiftDay(date, -weekdayIndex(date));
}

/** Bucket the worked days into weeks keyed by Monday. */
export function computeWeekIndex(calendar: CalendarData): CalendarWeekIndex {
  interface WeekAccumulator {
    pennies: number;
    daysWorked: number;
  }

  const accumulators = new Map<string, WeekAccumulator>();
  for (const day of calendar.workedDays.values()) {
    const weekStart = weekStartOf(day.date);
    let accumulator = accumulators.get(weekStart);
    if (!accumulator) {
      accumulator = { pennies: 0, daysWorked: 0 };
      accumulators.set(weekStart, accumulator);
    }
    accumulator.pennies += toPennies(day.total);
    accumulator.daysWorked += 1;
  }

  // Worked days arrive ascending, so insertion order is already sorted.
  const index = new Map<string, CalendarWeekTotal>();
  for (const [weekStart, accumulator] of accumulators) {
    index.set(weekStart, {
      weekStart,
      total: accumulator.pennies / 100,
      daysWorked: accumulator.daysWorked,
    });
  }
  return index;
}

/**
 * The seven days of a week, Monday first. `monthKey` marks which belong to the
 * month being rendered; `null` marks every day as inside. Shared by the month
 * rows and the week level so the two cannot drift apart.
 */
function buildWeekDays(
  calendar: CalendarData,
  weekStart: string,
  monthKey: string | null,
): CalendarWeekDay[] {
  const days: CalendarWeekDay[] = [];
  for (let weekday = 0; weekday < 7; weekday += 1) {
    const date = weekday === 0 ? weekStart : shiftDay(weekStart, weekday);
    const worked: CalendarWorkedDay | undefined = calendar.workedDays.get(date);
    days.push({
      date,
      day: Number(date.slice(8, 10)),
      weekday,
      state: date > calendar.today ? 'future' : worked ? 'worked' : 'off',
      bin: worked?.bin ?? null,
      total: worked?.total ?? 0,
      trips: worked?.trips ?? 0,
      isToday: date === calendar.today,
      inMonth: monthKey === null || date.slice(0, 7) === monthKey,
    });
  }
  return days;
}

/**
 * Works for any Monday: a week before the data reads as seven days off, one
 * after today as seven future days.
 */
export function summariseWeek(calendar: CalendarData, weekStart: string): CalendarWeekSummary {
  const days = buildWeekDays(calendar, weekStart, null);

  let totalPennies = 0;
  let daysWorked = 0;
  for (const day of days) {
    if (day.state !== 'worked') continue;
    totalPennies += toPennies(day.total);
    daysWorked += 1;
  }

  return {
    weekStart,
    weekEnd: shiftDay(weekStart, 6),
    total: totalPennies / 100,
    daysWorked,
    avgPerWorkedDay: daysWorked > 0 ? totalPennies / 100 / daysWorked : 0,
    days,
  };
}

/** Every week touching the month, from the week of the 1st to the last day. */
export function summariseMonthWeeks(
  calendar: CalendarData,
  index: CalendarWeekIndex,
  year: number,
  month: number,
): readonly CalendarWeekRow[] {
  const monthKey = `${String(year)}-${String(month).padStart(2, '0')}`;
  const monthEnd = `${monthKey}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`;

  const rows: CalendarWeekRow[] = [];
  for (
    let weekStart = weekStartOf(`${monthKey}-01`);
    weekStart <= monthEnd;
    weekStart = shiftDay(weekStart, 7)
  ) {
    const week = index.get(weekStart);
    const days = buildWeekDays(calendar, weekStart, monthKey);
    rows.push({
      weekStart,
      total: week?.total ?? 0,
      daysWorked: week?.daysWorked ?? 0,
      days,
      isFuture: days.every((day) => day.state === 'future'),
    });
  }
  return rows;
}

/**
 * The median of the last {@link USUAL_WEEK_WINDOW} worked weeks before
 * `weekStart`, or `null` below {@link USUAL_WEEK_MINIMUM} weeks. The median is
 * nearest-rank, so it is always a real week rather than an average of two.
 */
export function summariseUsualWeek(
  index: CalendarWeekIndex,
  weekStart: string,
): CalendarUsualWeek | null {
  const sample: number[] = [];
  for (const week of index.values()) {
    if (week.weekStart >= weekStart) break; // keys ascend
    sample.push(toPennies(week.total));
  }

  const recent = sample.slice(-USUAL_WEEK_WINDOW);
  if (recent.length < USUAL_WEEK_MINIMUM) return null;

  const sorted = [...recent].sort((a, b) => a - b);
  const usualPennies = sorted[Math.ceil(0.5 * sorted.length) - 1] ?? 0;
  const thisWeekPennies = toPennies(index.get(weekStart)?.total ?? 0);

  return {
    usual: usualPennies / 100,
    sampleSize: recent.length,
    difference: (thisWeekPennies - usualPennies) / 100,
  };
}

export function computeWeekBounds(calendar: CalendarData): CalendarWeekBounds {
  return {
    hasData: calendar.bounds.hasData,
    earliestWeek: weekStartOf(calendar.bounds.earliestDay),
    currentWeek: weekStartOf(calendar.today),
  };
}

/** A week's line in a list. An unworked week totals 0. */
export interface CalendarWeekListItem {
  readonly weekStart: string;
  readonly total: number;
}

/** How many weeks the week level lists below the one on screen. */
export const EARLIER_WEEKS = 6;

/** The weeks before `weekStart`, newest first, back to the first recorded one. */
export function listEarlierWeeks(
  index: CalendarWeekIndex,
  weekStart: string,
  earliestWeek: string,
): readonly CalendarWeekListItem[] {
  const weeks: CalendarWeekListItem[] = [];
  for (let back = 1; back <= EARLIER_WEEKS; back += 1) {
    const start = shiftDay(weekStart, -7 * back);
    if (start < earliestWeek) break;
    weeks.push({ weekStart: start, total: index.get(start)?.total ?? 0 });
  }
  return weeks;
}

/** `20 to 26 Jul`, or `29 Jun to 5 Jul` when the week straddles a month. */
export function formatWeekRange(weekStart: string): string {
  const from = parseISODate(weekStart);
  const to = parseISODate(shiftDay(weekStart, 6));
  const lead =
    from.getMonth() === to.getMonth() ? String(from.getDate()) : formatDayMonthShort(from);
  return `${lead} to ${formatDayMonthShort(to)}`;
}
