import { FARE_CATEGORIES } from '@/domain/category';
import type { FareCategory, PaymentMethod, Transaction } from '@/domain/transaction';
import { parseISODate } from '@/lib/date';

/**
 * Pure selectors for the calendar Stats tab: per-day fare aggregation, the
 * driver's personal quartile bins, month/year summaries, navigation bounds and
 * the cash/card split of any date range.
 *
 * Everything derives from one pass over the live transaction stream via
 * {@link computeCalendar}, which is pure and memoisable on
 * `(transactions, today)`. The summarisers (`summariseMonth`, `summariseYear`,
 * `summariseDay`) are cheap pure functions over its result, so a screen memoises
 * the calendar once and derives whichever level it is showing.
 *
 * A worked day is a calendar day with at least one fare of amount > 0 — the
 * legacy migration imported explicit zero-amount rows as day-off markers, and
 * those must never count as worked, shade a cell or enter the quartiles. Money
 * is summed in pennies throughout.
 */

/** How many of the driver's most recent worked days feed the personal scale. */
export const BENCHMARK_WINDOW = 90;

/** Heat bin under the personal scale: 1 (quietest) … 5 (above p90). */
export type HeatBin = 1 | 2 | 3 | 4 | 5;

/**
 * How a calendar cell reads: `worked` (bin shade), `off` (past day with no
 * fares — dashed), `future` (after today — faint, not tappable). Today's ring
 * is carried separately as `isToday`, layered on top of whichever state holds.
 */
export type CalendarCellState = 'worked' | 'off' | 'future';

/** The personal quartile cuts, in GBP, over the last 90 worked days. */
export interface CalendarQuartiles {
  readonly p25: number;
  readonly median: number;
  readonly p75: number;
  readonly p90: number;
}

/** The driver's personal shading scale. Never configured, only derived. */
export interface CalendarBenchmarks {
  /** Worked days in the sample (at most {@link BENCHMARK_WINDOW}). */
  readonly sampleSize: number;
  /** The quartile cuts, or `null` when there are no worked days at all. */
  readonly quartiles: CalendarQuartiles | null;
}

/**
 * A day's takings in GBP split by how the fare was paid. `none` holds fares
 * carrying no method — legacy and pre-feature rows, never guessed at — so the
 * three values sum to the day's total while only `cash` and `card` are ever
 * reported as an answer.
 */
export type PaymentTakings = Readonly<Record<PaymentMethod | 'none', number>>;

/** One worked day's aggregated takings, ready for any zoom level. */
export interface CalendarWorkedDay {
  readonly date: string;
  /** The day's takings in GBP. */
  readonly total: number;
  /** Fares logged that day (amount > 0 rows only). */
  readonly trips: number;
  /** Per-category takings in GBP; the values sum to {@link total}. */
  readonly byCategory: Readonly<Record<FareCategory, number>>;
  /** Takings by payment method in GBP; the values sum to {@link total}. */
  readonly byMethod: PaymentTakings;
  /** The day's heat bin under the personal scale. */
  readonly bin: HeatBin;
  /** The day's fares, oldest first — the day view lists them chronologically. */
  readonly fares: readonly Transaction[];
}

/**
 * Where navigation may reach: steppers clamp to `[earliest…, current…]` at each
 * grain and never step into the future. With no data every bound collapses to
 * today, so the calendar still renders (one empty month) and cannot navigate.
 */
export interface CalendarBounds {
  readonly hasData: boolean;
  /** Earliest worked day, `YYYY-MM-DD`; today when there is no data. */
  readonly earliestDay: string;
  /** Earliest month with data, `YYYY-MM`. */
  readonly earliestMonth: string;
  /** Earliest year with data. */
  readonly earliestYear: number;
  readonly today: string;
  /** The month containing today, `YYYY-MM`. */
  readonly currentMonth: string;
  readonly currentYear: number;
}

/** Everything the calendar derives from the stream, computed in one pass. */
export interface CalendarData {
  readonly today: string;
  /** Worked days keyed by ISO date, ascending insertion order. */
  readonly workedDays: ReadonlyMap<string, CalendarWorkedDay>;
  readonly benchmarks: CalendarBenchmarks;
  readonly bounds: CalendarBounds;
  /**
   * The earliest worked date holding at least one fare with a payment method,
   * or `null` when no fare has one. Derived from the data, never configured:
   * tag an old fare by hand and the boundary moves on its own.
   */
  readonly methodFrom: string | null;
}

/** One cell of a month grid (or a year mini-month — same shape, same states). */
export interface CalendarMonthCell {
  readonly date: string;
  /** 1-based day of the month, the number inside the cell. */
  readonly day: number;
  readonly state: CalendarCellState;
  /** The heat bin when worked, `null` otherwise. */
  readonly bin: HeatBin | null;
  /** The day's takings in GBP, 0 when not worked. */
  readonly total: number;
  readonly isToday: boolean;
}

/** A month, ready to render: header totals plus one cell per day. */
export interface CalendarMonthSummary {
  readonly year: number;
  /** 1-based month (Jan = 1). */
  readonly month: number;
  /** `YYYY-MM`. */
  readonly key: string;
  /** The month's takings in GBP. */
  readonly total: number;
  readonly daysWorked: number;
  /** Mean takings per worked day in GBP, 0 with none. */
  readonly avgPerWorkedDay: number;
  /** Grid cells before day 1 in a Monday-first week (0–6). */
  readonly leadingBlanks: number;
  /** One cell per day of the month, in day order. */
  readonly cells: readonly CalendarMonthCell[];
}

/** A month inside the year view: the same summary plus the faint-future flag. */
export interface CalendarYearMonth extends CalendarMonthSummary {
  /** Strictly after the month containing today — faint and not tappable. */
  readonly isFuture: boolean;
}

/** A year, ready to render: header totals plus twelve mini months. */
export interface CalendarYearSummary {
  readonly year: number;
  /** The year's takings in GBP. */
  readonly total: number;
  readonly daysWorked: number;
  /** Mean takings per worked day in GBP, 0 with none. */
  readonly avgPerWorkedDay: number;
  /** Exactly twelve months, January first. */
  readonly months: readonly CalendarYearMonth[];
}

/** A single day, ready for the day level's headline and fare cards. */
export interface CalendarDaySummary {
  readonly date: string;
  readonly state: CalendarCellState;
  readonly isToday: boolean;
  /** The day's takings in GBP, 0 on a day off. */
  readonly total: number;
  readonly trips: number;
  /** Per-category takings in GBP (all zero on a day off). */
  readonly byCategory: Readonly<Record<FareCategory, number>>;
  /** The day's fares, oldest first; empty on a day off. */
  readonly fares: readonly Transaction[];
}

/**
 * The cash/card answer for a date range, already reduced to one of four states.
 * The gate is a date, never a threshold: a range is judged purely by where its
 * worked days sit relative to {@link CalendarData.methodFrom}.
 *
 * - `covered` — every worked day in the range is on or after the boundary.
 * - `narrowed` — the range straddles it, so the answer covers only the part on
 *   or after it, and says which dates that is.
 * - `locked` — every worked day predates the boundary (or there is none yet).
 * - `absent` — the range holds no worked days at all.
 */
export type PaymentSplitState = 'covered' | 'narrowed' | 'locked' | 'absent';

/** A real answer: exact over the covered range, never a partial percentage. */
export interface PaymentSplitAnswer {
  readonly state: 'covered' | 'narrowed';
  /** First covered worked date, `YYYY-MM-DD`. */
  readonly from: string;
  /** Last covered worked date, `YYYY-MM-DD`. */
  readonly to: string;
  /** Worked days inside the covered range. */
  readonly days: number;
  /** Covered takings paid in cash, GBP. */
  readonly cash: number;
  /** Covered takings paid by card, GBP. */
  readonly card: number;
  /**
   * `cash + card` in GBP. Deliberately not the period total: covered fares that
   * carry no method are not in it, and on a narrowed range neither is anything
   * before the boundary.
   */
  readonly recordedTotal: number;
  /** Whole percent, rounded; 0 when nothing is recorded. */
  readonly cashPercent: number;
  /** The remainder, so the two always sum to 100 (or both are 0). */
  readonly cardPercent: number;
}

/** No answer to give: everything in range predates recording. */
export interface PaymentSplitLocked {
  readonly state: 'locked';
  /** The boundary to name, or `null` when no fare carries a method yet. */
  readonly methodFrom: string | null;
}

/** Nothing worked in range: the strip holds its seat and says nothing. */
export interface PaymentSplitAbsent {
  readonly state: 'absent';
}

/** The result of {@link summarisePaymentSplit}. */
export type PaymentSplit = PaymentSplitAnswer | PaymentSplitLocked | PaymentSplitAbsent;

const FARE_CATEGORY_SET = new Set<string>(FARE_CATEGORIES);

function isFareCategory(category: string): category is FareCategory {
  return FARE_CATEGORY_SET.has(category);
}

/** Money is summed in pennies throughout, then divided out, to avoid float drift. */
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

/** The payment buckets mid-aggregation, in pennies. */
type MethodPennies = Record<PaymentMethod | 'none', number>;

function emptyByMethodPennies(): MethodPennies {
  return { cash: 0, card: 0, none: 0 };
}

function toGBPByMethod(pennies: MethodPennies): PaymentTakings {
  return { cash: pennies.cash / 100, card: pennies.card / 100, none: pennies.none / 100 };
}

// ── Calendar helpers ───────────────────────────────────────────────────────
// Local calendar dates only, so nothing shifts across a timezone boundary.
// Weeks run Monday to Sunday, matching the month grid's column headers.

function yearOf(iso: string): number {
  return Number(iso.slice(0, 4));
}

function monthKeyOf(iso: string): string {
  return iso.slice(0, 7);
}

/** `YYYY-MM` for a 1-based year/month. */
function ymKey(year: number, month: number): string {
  return `${String(year)}-${String(month).padStart(2, '0')}`;
}

/** `YYYY-MM-DD` for a 1-based year/month/day. */
function ymdKey(year: number, month: number, day: number): string {
  return `${ymKey(year, month)}-${String(day).padStart(2, '0')}`;
}

/** Days in a 1-based month of a year. */
function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Weekday index with Monday as 0 … Sunday as 6. */
function weekdayIndex(iso: string): number {
  return (parseISODate(iso).getDay() + 6) % 7;
}

// ── Benchmarks and bins ────────────────────────────────────────────────────

/**
 * Nearest-rank percentile over ascending values: the smallest value with at
 * least `p` of the sample at or below it. Always an observed value, so the
 * cuts are exact pennies and the bin comparisons never chase float error.
 */
function percentile(sorted: readonly number[], p: number): number {
  const index = Math.max(0, Math.ceil(p * sorted.length) - 1);
  return sorted[index] ?? 0;
}

/**
 * The heat bin for a day's takings under the personal scale: below p25 / below
 * median / below p75 / up to p90 (inclusive) / above p90. With no history at
 * all there is no scale, so every amount reads as typical (bin 3) — in
 * practice unreachable from {@link computeCalendar}, since a worked day
 * implies a non-empty sample.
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

// ── The single pass over the stream ────────────────────────────────────────

/** A worked day mid-aggregation, in pennies. */
interface DayAccumulator {
  pennies: number;
  trips: number;
  byCategory: Record<FareCategory, number>;
  byMethod: MethodPennies;
  fares: Transaction[];
}

/**
 * Aggregate the live stream into everything the calendar renders from: worked
 * days (with per-category splits and the day's fares), the personal quartile
 * benchmarks over the last {@link BENCHMARK_WINDOW} worked days, and the
 * navigation bounds. Pure and memoisable on `(transactions, today)`.
 *
 * Only fare income counts (income in a fare category), and only rows with
 * amount > 0 — the legacy zero-amount day-off markers are dropped, as is
 * anything dated after `today` (the calendar never shows future takings).
 *
 * `today` is required and has no default on purpose. It is the caller's
 * *working* day, which depends on the shared boundary setting — something a
 * pure selector cannot reach. A `toISODate(new Date())` default would be a
 * second, boundary-blind source of "what day is it now", and it would be
 * silent: the calendar would simply disagree with Today for the small hours.
 * The one home for that question is `shiftDate` in `lib/date`.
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

    // The boundary rides the same pass: the earliest counted fare with a method.
    if (transaction.paymentMethod && (methodFrom === null || transaction.date < methodFrom)) {
      methodFrom = transaction.date;
    }
  }

  const dates = [...accumulators.keys()].sort();

  // The personal scale: daily takings over the most recent worked days.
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

// ── Summarisers (cheap pure derivations over the calendar) ─────────────────

/**
 * One month of the calendar: header totals and a cell per day with its state,
 * bin and today flag. Works for any month — one before the data reads as all
 * days off, one after today as all future.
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

/**
 * One year of the calendar: twelve mini months (January first) with the faint
 * months after today flagged, plus the year's own totals.
 */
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

/**
 * One day of the calendar, for the day level: the headline figures, the
 * category split, and the day's fares oldest first. A day off carries zeros
 * and no fares; a date after today reads as `future`.
 */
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
 * How an inclusive date range was paid, as one of the four {@link PaymentSplit}
 * states. Works at any zoom: a year, a month or a single day is just a range.
 *
 * Only fares carrying a method are ever counted, so the answer is exact or it
 * is withheld. Nothing is inferred from the amount, the category or the date.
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

  // Worked days are keyed ascending, so the first and last covered fall out.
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

  // Round cash and take card as the remainder, so the pair always sums to 100.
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
