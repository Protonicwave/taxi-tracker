import { FARE_CATEGORIES } from '@/domain/category';
import type { FareCategory, PaymentMethod, Transaction } from '@/domain/transaction';
import { parseISODate } from '@/lib/date';

// A worked day has at least one fare with amount > 0. Imported legacy data
// uses zero-amount rows as day-off markers, and those must never count as
// worked, shade a cell or enter the quartiles.

/** How many of the most recent worked days feed the personal scale. */
export const BENCHMARK_WINDOW = 90;

/** Heat bin under the personal scale: 1 (quietest) to 5 (above p90). */
export type HeatBin = 1 | 2 | 3 | 4 | 5;

/** Today is carried separately as `isToday`, on top of any state. */
export type CalendarCellState = 'worked' | 'off' | 'future';

/** The personal quartile cuts, in GBP. */
export interface CalendarQuartiles {
  readonly p25: number;
  readonly median: number;
  readonly p75: number;
  readonly p90: number;
}

export interface CalendarBenchmarks {
  readonly sampleSize: number;
  /** `null` when there are no worked days at all. */
  readonly quartiles: CalendarQuartiles | null;
}

/**
 * A day's takings in GBP by payment method. `none` holds fares with no method
 * recorded, so the three values sum to the day's total.
 */
export type PaymentTakings = Readonly<Record<PaymentMethod | 'none', number>>;

export interface CalendarWorkedDay {
  readonly date: string;
  readonly total: number;
  readonly trips: number;
  readonly byCategory: Readonly<Record<FareCategory, number>>;
  readonly byMethod: PaymentTakings;
  readonly bin: HeatBin;
  /** Oldest first. */
  readonly fares: readonly Transaction[];
}

/**
 * Navigation never steps past today. With no data every bound collapses to
 * today, so the calendar renders one empty month and cannot navigate.
 */
export interface CalendarBounds {
  readonly hasData: boolean;
  readonly earliestDay: string;
  readonly earliestMonth: string;
  readonly earliestYear: number;
  readonly today: string;
  readonly currentMonth: string;
  readonly currentYear: number;
}

export interface CalendarData {
  readonly today: string;
  /** Keyed by ISO date in ascending insertion order. */
  readonly workedDays: ReadonlyMap<string, CalendarWorkedDay>;
  readonly benchmarks: CalendarBenchmarks;
  readonly bounds: CalendarBounds;
  /**
   * The earliest worked date with a fare that records a payment method, or
   * `null` when none does. Derived from the data, so tagging an old fare moves
   * it.
   */
  readonly methodFrom: string | null;
}

export interface CalendarMonthCell {
  readonly date: string;
  readonly day: number;
  readonly state: CalendarCellState;
  readonly bin: HeatBin | null;
  readonly total: number;
  readonly isToday: boolean;
}

export interface CalendarMonthSummary {
  readonly year: number;
  /** 1-based month (Jan = 1). */
  readonly month: number;
  /** `YYYY-MM`. */
  readonly key: string;
  readonly total: number;
  readonly daysWorked: number;
  readonly avgPerWorkedDay: number;
  /** Grid cells before day 1 in a Monday-first week (0 to 6). */
  readonly leadingBlanks: number;
  readonly cells: readonly CalendarMonthCell[];
}

export interface CalendarYearMonth extends CalendarMonthSummary {
  /** Strictly after the month containing today. */
  readonly isFuture: boolean;
}

export interface CalendarYearSummary {
  readonly year: number;
  readonly total: number;
  readonly daysWorked: number;
  readonly avgPerWorkedDay: number;
  /** Exactly twelve months, January first. */
  readonly months: readonly CalendarYearMonth[];
}

export interface CalendarDaySummary {
  readonly date: string;
  readonly state: CalendarCellState;
  readonly isToday: boolean;
  readonly total: number;
  readonly trips: number;
  readonly byCategory: Readonly<Record<FareCategory, number>>;
  /** Oldest first; empty on a day off. */
  readonly fares: readonly Transaction[];
}

/**
 * The cash/card answer for a date range, judged by where its worked days sit
 * relative to {@link CalendarData.methodFrom}.
 *
 * - `covered`: every worked day is on or after the boundary.
 * - `narrowed`: the range straddles it, so the answer covers only the part on
 *   or after it.
 * - `locked`: every worked day predates the boundary, or there is none yet.
 * - `absent`: the range holds no worked days.
 */
export type PaymentSplitState = 'covered' | 'narrowed' | 'locked' | 'absent';

export interface PaymentSplitAnswer {
  readonly state: 'covered' | 'narrowed';
  /** First covered worked date. */
  readonly from: string;
  /** Last covered worked date. */
  readonly to: string;
  readonly days: number;
  readonly cash: number;
  readonly card: number;
  /**
   * `cash + card`, not the period total: it excludes covered fares with no
   * method and, on a narrowed range, anything before the boundary.
   */
  readonly recordedTotal: number;
  /** Whole percent; 0 when nothing is recorded. */
  readonly cashPercent: number;
  /** The remainder, so the two sum to 100, or both are 0. */
  readonly cardPercent: number;
}

export interface PaymentSplitLocked {
  readonly state: 'locked';
  /** `null` when no fare records a method yet. */
  readonly methodFrom: string | null;
}

export interface PaymentSplitAbsent {
  readonly state: 'absent';
}

export type PaymentSplit = PaymentSplitAnswer | PaymentSplitLocked | PaymentSplitAbsent;

const FARE_CATEGORY_SET = new Set<string>(FARE_CATEGORIES);

function isFareCategory(category: string): category is FareCategory {
  return FARE_CATEGORY_SET.has(category);
}

/** Money is summed in pennies to avoid float drift. */
function toPennies(amount: number): number {
  return Math.round(amount * 100);
}

function emptyByCategoryPennies(): Record<FareCategory, number> {
  const pennies = {} as Record<FareCategory, number>;
  for (const category of FARE_CATEGORIES) pennies[category] = 0;
  return pennies;
}

function toGBPByCategory(pennies: Record<FareCategory, number>): Record<FareCategory, number> {
  const gbp = {} as Record<FareCategory, number>;
  for (const category of FARE_CATEGORIES) gbp[category] = pennies[category] / 100;
  return gbp;
}

type MethodPennies = Record<PaymentMethod | 'none', number>;

function emptyByMethodPennies(): MethodPennies {
  return { cash: 0, card: 0, none: 0 };
}

function toGBPByMethod(pennies: MethodPennies): PaymentTakings {
  return { cash: pennies.cash / 100, card: pennies.card / 100, none: pennies.none / 100 };
}

// Local calendar dates only, so nothing shifts across a timezone boundary.
// Weeks run Monday to Sunday, matching the month grid's column headers.

function yearOf(iso: string): number {
  return Number(iso.slice(0, 4));
}

function monthKeyOf(iso: string): string {
  return iso.slice(0, 7);
}

function ymKey(year: number, month: number): string {
  return `${String(year)}-${String(month).padStart(2, '0')}`;
}

function ymdKey(year: number, month: number, day: number): string {
  return `${ymKey(year, month)}-${String(day).padStart(2, '0')}`;
}

/** Days in a 1-based month. */
function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Monday is 0, Sunday is 6. */
function weekdayIndex(iso: string): number {
  return (parseISODate(iso).getDay() + 6) % 7;
}

/**
 * Nearest-rank percentile over ascending values. It always returns an
 * observed value, so the cuts are exact pennies.
 */
function percentile(sorted: readonly number[], p: number): number {
  const index = Math.max(0, Math.ceil(p * sorted.length) - 1);
  return sorted[index] ?? 0;
}

/**
 * Bins split below p25, below median, below p75, up to and including p90, and
 * above p90. With no scale every amount reads as typical (bin 3).
 */
export function binForAmount(benchmarks: CalendarBenchmarks, amount: number): HeatBin {
  const quartiles = benchmarks.quartiles;
  if (quartiles === null) return 3;
  const pennies = toPennies(amount);
  if (pennies < toPennies(quartiles.p25)) return 1;
  if (pennies < toPennies(quartiles.median)) return 2;
  if (pennies < toPennies(quartiles.p75)) return 3;
  if (pennies <= toPennies(quartiles.p90)) return 4;
  return 5;
}

/** A worked day mid-aggregation, in pennies. */
interface DayAccumulator {
  pennies: number;
  trips: number;
  byCategory: Record<FareCategory, number>;
  byMethod: MethodPennies;
  fares: Transaction[];
}

/**
 * Aggregate fare income with amount > 0, dated on or before `today`.
 *
 * `today` has no default on purpose: it is the working day from `shiftDate`
 * in `lib/date`, which depends on the day boundary setting. A
 * `toISODate(new Date())` default would make the calendar disagree with Today
 * between midnight and the boundary.
 */
export function computeCalendar(transactions: readonly Transaction[], today: string): CalendarData {
  const accumulators = new Map<string, DayAccumulator>();
  let methodFrom: string | null = null;
  for (const transaction of transactions) {
    if (transaction.type !== 'income') continue;
    if (!isFareCategory(transaction.category)) continue;
    if (transaction.amount <= 0) continue;
    if (transaction.date > today) continue;

    let accumulator = accumulators.get(transaction.date);
    if (!accumulator) {
      accumulator = {
        pennies: 0,
        trips: 0,
        byCategory: emptyByCategoryPennies(),
        byMethod: emptyByMethodPennies(),
        fares: [],
      };
      accumulators.set(transaction.date, accumulator);
    }
    const pennies = toPennies(transaction.amount);
    accumulator.pennies += pennies;
    accumulator.trips += 1;
    accumulator.byCategory[transaction.category] += pennies;
    accumulator.byMethod[transaction.paymentMethod ?? 'none'] += pennies;
    accumulator.fares.push(transaction);

    if (transaction.paymentMethod && (methodFrom === null || transaction.date < methodFrom)) {
      methodFrom = transaction.date;
    }
  }

  const dates = [...accumulators.keys()].sort();

  const sample = dates.slice(-BENCHMARK_WINDOW);
  const sortedPennies = sample
    .map((date) => accumulators.get(date)?.pennies ?? 0)
    .sort((a, b) => a - b);
  const benchmarks: CalendarBenchmarks =
    sample.length === 0
      ? { sampleSize: 0, quartiles: null }
      : {
          sampleSize: sample.length,
          quartiles: {
            p25: percentile(sortedPennies, 0.25) / 100,
            median: percentile(sortedPennies, 0.5) / 100,
            p75: percentile(sortedPennies, 0.75) / 100,
            p90: percentile(sortedPennies, 0.9) / 100,
          },
        };

  const workedDays = new Map<string, CalendarWorkedDay>();
  for (const date of dates) {
    const accumulator = accumulators.get(date);
    if (!accumulator) continue;
    workedDays.set(date, {
      date,
      total: accumulator.pennies / 100,
      trips: accumulator.trips,
      byCategory: toGBPByCategory(accumulator.byCategory),
      byMethod: toGBPByMethod(accumulator.byMethod),
      bin: binForAmount(benchmarks, accumulator.pennies / 100),
      fares: [...accumulator.fares].sort(
        (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
      ),
    });
  }

  const earliestDay = dates[0] ?? today;
  const bounds: CalendarBounds = {
    hasData: dates.length > 0,
    earliestDay,
    earliestMonth: monthKeyOf(earliestDay),
    earliestYear: yearOf(earliestDay),
    today,
    currentMonth: monthKeyOf(today),
    currentYear: yearOf(today),
  };

  return { today, workedDays, benchmarks, bounds, methodFrom };
}

/**
 * Works for any month: one before the data reads as all days off, one after
 * today as all future.
 */
export function summariseMonth(
  calendar: CalendarData,
  year: number,
  month: number,
): CalendarMonthSummary {
  const key = ymKey(year, month);
  const cells: CalendarMonthCell[] = [];
  let totalPennies = 0;
  let daysWorked = 0;

  for (let day = 1; day <= daysInMonth(year, month); day += 1) {
    const date = ymdKey(year, month, day);
    const worked = calendar.workedDays.get(date);
    if (worked) {
      totalPennies += toPennies(worked.total);
      daysWorked += 1;
    }
    cells.push({
      date,
      day,
      state: date > calendar.today ? 'future' : worked ? 'worked' : 'off',
      bin: worked?.bin ?? null,
      total: worked?.total ?? 0,
      isToday: date === calendar.today,
    });
  }

  return {
    year,
    month,
    key,
    total: totalPennies / 100,
    daysWorked,
    avgPerWorkedDay: daysWorked > 0 ? totalPennies / 100 / daysWorked : 0,
    leadingBlanks: weekdayIndex(`${key}-01`),
    cells,
  };
}

export function summariseYear(calendar: CalendarData, year: number): CalendarYearSummary {
  const months: CalendarYearMonth[] = Array.from({ length: 12 }, (_, index) => ({
    ...summariseMonth(calendar, year, index + 1),
    isFuture: ymKey(year, index + 1) > calendar.bounds.currentMonth,
  }));

  let totalPennies = 0;
  let daysWorked = 0;
  for (const month of months) {
    totalPennies += toPennies(month.total);
    daysWorked += month.daysWorked;
  }

  return {
    year,
    total: totalPennies / 100,
    daysWorked,
    avgPerWorkedDay: daysWorked > 0 ? totalPennies / 100 / daysWorked : 0,
    months,
  };
}

export function summariseDay(calendar: CalendarData, date: string): CalendarDaySummary {
  const worked = calendar.workedDays.get(date);
  return {
    date,
    state: date > calendar.today ? 'future' : worked ? 'worked' : 'off',
    isToday: date === calendar.today,
    total: worked?.total ?? 0,
    trips: worked?.trips ?? 0,
    byCategory: worked?.byCategory ?? toGBPByCategory(emptyByCategoryPennies()),
    fares: worked?.fares ?? [],
  };
}

/**
 * How an inclusive date range was paid. Only fares that record a method are
 * counted, so the answer is exact or withheld.
 */
export function summarisePaymentSplit(
  calendar: CalendarData,
  from: string,
  to: string,
): PaymentSplit {
  const methodFrom = calendar.methodFrom;
  let workedDays = 0;
  let coveredDays = 0;
  let firstCovered = '';
  let lastCovered = '';
  let cashPennies = 0;
  let cardPennies = 0;

  // Worked days are keyed ascending, which gives first and last covered.
  for (const day of calendar.workedDays.values()) {
    if (day.date < from || day.date > to) continue;
    workedDays += 1;
    if (methodFrom === null || day.date < methodFrom) continue;
    coveredDays += 1;
    if (firstCovered === '') firstCovered = day.date;
    lastCovered = day.date;
    cashPennies += toPennies(day.byMethod.cash);
    cardPennies += toPennies(day.byMethod.card);
  }

  if (workedDays === 0) return { state: 'absent' };
  if (coveredDays === 0) return { state: 'locked', methodFrom };

  // Card is the remainder, so the pair always sums to 100.
  const recordedPennies = cashPennies + cardPennies;
  const cashPercent =
    recordedPennies === 0 ? 0 : Math.round((cashPennies / recordedPennies) * 100);

  return {
    state: coveredDays === workedDays ? 'covered' : 'narrowed',
    from: firstCovered,
    to: lastCovered,
    days: coveredDays,
    cash: cashPennies / 100,
    card: cardPennies / 100,
    recordedTotal: recordedPennies / 100,
    cashPercent,
    cardPercent: recordedPennies === 0 ? 0 : 100 - cashPercent,
  };
}
