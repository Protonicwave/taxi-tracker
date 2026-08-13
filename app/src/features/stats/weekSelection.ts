import { parseISODate, toISODate } from '@/lib/date';
import type {
  CalendarCellState,
  CalendarData,
  CalendarWorkedDay,
  HeatBin,
} from './calendarSelection';

/**
 * Pure selectors for Monday-to-Sunday weeks: the week totals index behind the
 * month grid's rail, a week's own seven days, the rail's rows, the driver's
 * usual week and the week level's navigation bounds.
 *
 * These are a derivation over {@link CalendarData}, never a change to it.
 * {@link computeCalendar} keeps its single pass over the live stream, and
 * {@link computeWeekIndex} adds one further walk over the worked days it
 * produced, memoised beside it. Everything else here is map lookups.
 *
 * Weeks are true Monday to Sunday, so a week straddling a month keeps its real
 * total and the weeks of a month do not sum to the month. That is deliberate:
 * the rail answers "what did that week earn", not "what did that week
 * contribute to this month".
 *
 * A worked day is one with at least one fare of amount > 0, exactly as in
 * `calendarSelection` — the legacy zero-amount day-off markers never reach
 * `workedDays`, so nothing here has to know about them. Money is summed in
 * pennies and divided out at the edge.
 */

/** One week's takings, keyed in the index by its Monday. */
export interface CalendarWeekTotal {
  /** The week's Monday, `YYYY-MM-DD`. */
  readonly weekStart: string;
  /** The week's takings in GBP, over its true Monday-to-Sunday span. */
  readonly total: number;
  readonly daysWorked: number;
}

/**
 * Every week holding at least one worked day, keyed by its Monday in ascending
 * order. Weeks the driver did not work are absent rather than zero, so the
 * benchmark can count back over real weeks without filtering.
 */
export type CalendarWeekIndex = ReadonlyMap<string, CalendarWeekTotal>;

/** One day inside a week row: the month grid's cell, plus its weekday slot. */
export interface CalendarWeekDay {
  readonly date: string;
  /** 1-based day of the month, the number inside the cell. */
  readonly day: number;
  /** Monday as 0 … Sunday as 6. */
  readonly weekday: number;
  readonly state: CalendarCellState;
  /** The heat bin when worked, `null` otherwise. */
  readonly bin: HeatBin | null;
  /** The day's takings in GBP, 0 when not worked. */
  readonly total: number;
  /** Fares logged that day, 0 when not worked. */
  readonly trips: number;
  readonly isToday: boolean;
  /**
   * Does the day belong to the month being rendered? Only a rail row can
   * answer that, so it is always `true` at the week level, where there is no
   * month for a day to fall outside of.
   */
  readonly inMonth: boolean;
}

/** A week, ready for the week level: header totals plus its seven days. */
export interface CalendarWeekSummary {
  /** The week's Monday, `YYYY-MM-DD`. */
  readonly weekStart: string;
  /** The week's Sunday, `YYYY-MM-DD`. */
  readonly weekEnd: string;
  /** The week's takings in GBP. */
  readonly total: number;
  readonly daysWorked: number;
  /** Mean takings per worked day in GBP, 0 with none. */
  readonly avgPerWorkedDay: number;
  /** Exactly seven days, Monday first. */
  readonly days: readonly CalendarWeekDay[];
}

/** One row of the month grid: seven day cells and the rail's week total. */
export interface CalendarWeekRow {
  /** The week's Monday, `YYYY-MM-DD`. */
  readonly weekStart: string;
  /** The week's true takings in GBP, including any day outside the month. */
  readonly total: number;
  readonly daysWorked: number;
  /** Exactly seven days, Monday first, spill days flagged `inMonth: false`. */
  readonly days: readonly CalendarWeekDay[];
  /** Every day of the row is still to come, so the rail shows nothing. */
  readonly isFuture: boolean;
}

/** How many recent weeks the usual-week benchmark looks back over. */
export const USUAL_WEEK_WINDOW = 8;

/** Below this many worked weeks the benchmark is withheld, not estimated. */
export const USUAL_WEEK_MINIMUM = 4;

/** The driver's usual week, when enough weeks exist to say. */
export interface CalendarUsualWeek {
  /** The median week's takings in GBP. */
  readonly usual: number;
  /** Worked weeks behind the figure, {@link USUAL_WEEK_MINIMUM} … 8. */
  readonly sampleSize: number;
  /** The week on screen less the usual week, in GBP; negative is below. */
  readonly difference: number;
}

/**
 * Where the week steppers may reach. With no data both bounds collapse onto
 * the week containing today, so the level still renders and cannot navigate.
 */
export interface CalendarWeekBounds {
  readonly hasData: boolean;
  /** Monday of the earliest week holding a worked day. */
  readonly earliestWeek: string;
  /** Monday of the week containing today. */
  readonly currentWeek: string;
}

/** Money is summed in pennies throughout, then divided out, to avoid float drift. */
function toPennies(amount: number): number {
  return Math.round(amount * 100);
}

/**
 * The calendar day `delta` days away, crossing months, years and British
 * Summer Time. Deliberately calendar arithmetic: a local day is 23 or 25 hours
 * long on the two changeovers, so a `delta * 86400000` offset lands in the
 * wrong day twice a year.
 */
function shiftDay(date: string, delta: number): string {
  const day = parseISODate(date);
  day.setDate(day.getDate() + delta);
  return toISODate(day);
}

/** Weekday index with Monday as 0 … Sunday as 6. */
function weekdayIndex(date: string): number {
  return (parseISODate(date).getDay() + 6) % 7;
}

/** The Monday of the week owning a date, `YYYY-MM-DD`. */
export function weekStartOf(date: string): string {
  return shiftDay(date, -weekdayIndex(date));
}

/**
 * Bucket the worked days into their weeks, keyed by each week's Monday in
 * ascending order. One walk over `workedDays`, so O(worked days); the rail, the
 * week level and the benchmark are all map lookups over the result.
 *
 * Pure, and memoisable on the calendar it came from.
 */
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

  // Worked days arrive ascending, so their Mondays do too: insertion order is
  // already the order the rail and the benchmark want.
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
 * The seven days of a week, Monday first. `monthKey` (`YYYY-MM`) marks which of
 * them belong to the month being rendered; pass `null` where there is no month,
 * and every day reads as inside. The one place a week's cells are built, so the
 * rail rows and the week level cannot drift apart.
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
 * One week of the calendar: the header totals and its seven days. Works for any
 * Monday — a week before the data reads as seven days off, one after today as
 * seven future days, and the current week shows only the days that have
 * happened.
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

/**
 * The rows of a month's grid: every week touching the month, from the one
 * owning the 1st to the one owning the last day. Each row carries its seven
 * days with the neighbouring month's spill days flagged, and the week's own
 * true total for the rail.
 */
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
 * The driver's usual week against the week starting `weekStart`: the median
 * takings of the last {@link USUAL_WEEK_WINDOW} worked weeks before it. Weeks
 * he did not work are absent from the index, so they neither count towards the
 * eight nor drag the median down.
 *
 * Withheld entirely (`null`) below {@link USUAL_WEEK_MINIMUM} such weeks: a
 * comparison drawn from two or three weeks says more about the sample than
 * about the week on screen.
 *
 * The median is nearest-rank, as the personal shading scale is, so the figure
 * is always a week he actually had rather than an average of two.
 */
export function summariseUsualWeek(
  index: CalendarWeekIndex,
  weekStart: string,
): CalendarUsualWeek | null {
  const sample: number[] = [];
  for (const week of index.values()) {
    if (week.weekStart >= weekStart) break; // keys ascend: nothing later qualifies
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

/**
 * How far the week steppers may go: back to the week of the first fare, forward
 * to the week containing today. Derived from the calendar's own bounds, so the
 * week level clamps exactly as the month and day levels do.
 */
export function computeWeekBounds(calendar: CalendarData): CalendarWeekBounds {
  return {
    hasData: calendar.bounds.hasData,
    earliestWeek: weekStartOf(calendar.bounds.earliestDay),
    currentWeek: weekStartOf(calendar.today),
  };
}
