import { FARE_CATEGORIES } from '@/domain/category';
import type { FareCategory, Transaction } from '@/domain/transaction';
import {
  formatDayShort,
  formatMonthShort,
  formatMonthYear,
  parseISODate,
  toISODate,
} from '@/lib/date';

/** The periods the Stats tab can summarise. */
export const STATS_PERIODS = ['week', 'month', 'year'] as const;
export type StatsPeriod = (typeof STATS_PERIODS)[number];

/** One line of the ledger: a sub-period, its trip count and its takings. */
export interface LedgerRow {
  readonly label: string;
  readonly trips: number;
  /** Takings for the sub-period, in GBP. */
  readonly amount: number;
  /**
   * Per-category takings for the sub-period, in GBP, keyed by fare category, so
   * the ledger can draw each row as a Standard/School-run stacked bar (Phase 3).
   * The values sum to {@link LedgerRow.amount}.
   */
  readonly byCategory: Readonly<Record<FareCategory, number>>;
}

/** A category's share of the period's takings. */
export interface CategoryShare {
  readonly category: FareCategory;
  /** Takings in that category, in GBP. */
  readonly amount: number;
  /** Share of the period's takings, 0–100. */
  readonly percent: number;
}

/** The complete, view-ready summary for one period. */
export interface StatsSummary {
  readonly period: StatsPeriod;
  /** Which period this summarises: 0 is the current one, 1 the previous, and so on. */
  readonly offset: number;
  /** The period's canonical key (week → Monday `YYYY-MM-DD`, month → `YYYY-MM`, year → `YYYY`). */
  readonly key: string;
  /** Total takings for the period, in GBP. */
  readonly total: number;
  readonly trips: number;
  /** Mean takings per working day (a day with at least one fare), in GBP. */
  readonly avgPerDay: number;
  readonly bestDay: { readonly date: string | null; readonly amount: number };
  /** Percentage change against the previous period, or `null` with no prior data. */
  readonly comparison: number | null;
  /** How the previous period reads in the comparison chip, e.g. "last month". */
  readonly comparisonLabel: string;
  /** Ledger rows, in chronological order. */
  readonly rows: readonly LedgerRow[];
  readonly ledgerTitle: string;
  readonly ledgerSubtitle: string;
  readonly categories: readonly CategoryShare[];
}

/** Which periods (of a grain) actually hold fares, and how far back the stepper may go. */
export interface StatsBounds {
  /** Largest offset (≥ 0) that still contains fares; the stepper's back limit. */
  readonly maxOffset: number;
  /**
   * Canonical keys (see {@link StatsSummary.key}) of every period of this grain
   * that contains at least one fare, ascending. The picker greys the rest.
   */
  readonly periodsWithData: readonly string[];
}

/** Options for {@link computeStats}. */
export interface ComputeStatsOptions {
  /** Which period to summarise: 0 (default) is the current one, 1 the previous, and so on. */
  readonly offset?: number;
  /** The driver's local "today" as `YYYY-MM-DD`. Defaults to the real current day. */
  readonly today?: string;
}

/**
 * A stored fare projected to just the fields the maths needs. Stats read income
 * only, in a fare category, so historical `fuel` and `expense` records are
 * excluded from every figure (matching the Today loop's projection).
 */
interface FareRecord {
  readonly date: string;
  readonly amount: number;
  readonly category: FareCategory;
}

const FARE_CATEGORY_SET = new Set<string>(FARE_CATEGORIES);
const DAY_MS = 86_400_000;

function isFareCategory(category: string): category is FareCategory {
  return FARE_CATEGORY_SET.has(category);
}

function toFareRecords(transactions: readonly Transaction[]): FareRecord[] {
  const records: FareRecord[] = [];
  for (const transaction of transactions) {
    if (transaction.type !== 'income') continue;
    if (!isFareCategory(transaction.category)) continue;
    records.push({
      date: transaction.date,
      amount: transaction.amount,
      category: transaction.category,
    });
  }
  return records;
}

/** Money is summed in pennies throughout, then divided out, to avoid float drift. */
function toPennies(amount: number): number {
  return Math.round(amount * 100);
}

function sumPennies(records: readonly FareRecord[]): number {
  let pennies = 0;
  for (const record of records) pennies += toPennies(record.amount);
  return pennies;
}

// ── Calendar helpers ───────────────────────────────────────────────────────
// All arithmetic is on local calendar dates, so nothing shifts across a
// timezone boundary. Weeks run Monday to Sunday; months and years are real
// calendar periods.

function yearOf(iso: string): number {
  return Number(iso.slice(0, 4));
}

/** 1-based month (Jan = 1). */
function monthOf(iso: string): number {
  return Number(iso.slice(5, 7));
}

function dayOfMonth(iso: string): number {
  return Number(iso.slice(8, 10));
}

function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

function addDays(iso: string, days: number): string {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** Weekday index with Monday as 0 … Sunday as 6. */
function weekdayIndex(iso: string): number {
  return (parseISODate(iso).getDay() + 6) % 7;
}

/** Monday (ISO) of the week containing `iso`. */
function mondayOf(iso: string): string {
  return addDays(iso, -weekdayIndex(iso));
}

/** Days in a 1-based month of a year. */
function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** `YYYY-MM` for a 1-based year/month. */
function ymKey(year: number, month: number): string {
  return `${String(year)}-${String(month).padStart(2, '0')}`;
}

/** The seven ISO dates (Monday first) of the week starting at `monday`. */
function weekDates(monday: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/**
 * The canonical key of the period at `offset` for a grain. Offset 0 is the
 * current period; a positive offset steps into the past.
 */
export function periodKeyAt(period: StatsPeriod, offset: number, today: string): string {
  switch (period) {
    case 'week':
      return addDays(mondayOf(today), -7 * offset);
    case 'month': {
      const months = yearOf(today) * 12 + (monthOf(today) - 1) - offset;
      return ymKey(Math.floor(months / 12), (((months % 12) + 12) % 12) + 1);
    }
    case 'year':
      return String(yearOf(today) - offset);
  }
}

/** The canonical key of the period (of a grain) that a fare date falls in. */
function keyOfDate(period: StatsPeriod, iso: string): string {
  switch (period) {
    case 'week':
      return mondayOf(iso);
    case 'month':
      return monthKey(iso);
    case 'year':
      return String(yearOf(iso));
  }
}

/** How many periods back `key` is from the current (offset 0) period. */
export function offsetOfKey(period: StatsPeriod, key: string, today: string): number {
  switch (period) {
    case 'week': {
      const gap = parseISODate(mondayOf(today)).getTime() - parseISODate(key).getTime();
      return Math.round(gap / (7 * DAY_MS));
    }
    case 'month':
      return yearOf(today) * 12 + monthOf(today) - (yearOf(`${key}-01`) * 12 + monthOf(`${key}-01`));
    case 'year':
      return yearOf(today) - Number(key);
  }
}

// ── Period aggregation ─────────────────────────────────────────────────────

function emptyByCategory(): Record<FareCategory, number> {
  const pennies = {} as Record<FareCategory, number>;
  for (const category of FARE_CATEGORIES) pennies[category] = 0;
  return pennies;
}

/** Build one ledger row (with its category split) from the fares that fall in it. */
function toRow(label: string, records: readonly FareRecord[]): LedgerRow {
  const pennies = emptyByCategory();
  for (const record of records) pennies[record.category] += toPennies(record.amount);

  const byCategory = emptyByCategory();
  let totalPennies = 0;
  for (const category of FARE_CATEGORIES) {
    byCategory[category] = pennies[category] / 100;
    totalPennies += pennies[category];
  }
  return { label, trips: records.length, amount: totalPennies / 100, byCategory };
}

/** The distinct calendar days present in the records, ascending. */
function activeDays(records: readonly FareRecord[]): string[] {
  return [...new Set(records.map((record) => record.date))].sort();
}

/** The single highest-takings day. Ties keep the earliest day. */
function bestDay(records: readonly FareRecord[]): { date: string | null; amount: number } {
  const pennies = new Map<string, number>();
  for (const record of records) {
    pennies.set(record.date, (pennies.get(record.date) ?? 0) + toPennies(record.amount));
  }
  let best: string | null = null;
  let bestPennies = -1;
  for (const date of [...pennies.keys()].sort()) {
    const value = pennies.get(date) ?? 0;
    if (value > bestPennies) {
      bestPennies = value;
      best = date;
    }
  }
  return best === null ? { date: null, amount: 0 } : { date: best, amount: bestPennies / 100 };
}

function categorySplit(records: readonly FareRecord[], totalPennies: number): CategoryShare[] {
  const pennies = emptyByCategory();
  for (const record of records) pennies[record.category] += toPennies(record.amount);
  const denominator = totalPennies || 1;
  return FARE_CATEGORIES.map((category) => ({
    category,
    amount: pennies[category] / 100,
    percent: (pennies[category] / denominator) * 100,
  }));
}

/** What each period computation returns before the shared aggregates are applied. */
interface PeriodView {
  readonly key: string;
  /** The full current period's fares (all elapsed fares in it). */
  readonly subset: readonly FareRecord[];
  /**
   * The previous period's fares for the comparison. For the current period
   * (offset 0) this is truncated to the same to-date span, so a half-finished
   * period compares like-for-like; for a past period it is the full prior one.
   */
  readonly previous: readonly FareRecord[];
  readonly rows: readonly LedgerRow[];
  readonly ledgerTitle: string;
  readonly ledgerSubtitle: string;
  readonly comparisonLabel: string;
}

/** Week: Monday to Sunday, one ledger row per day (rest days shown as zero). */
function weekView(fares: readonly FareRecord[], offset: number, today: string): PeriodView {
  const monday = periodKeyAt('week', offset, today);
  const days = weekDates(monday);
  const currentDays = new Set(days);
  const subset = fares.filter((fare) => currentDays.has(fare.date));

  const byDate = new Map<string, FareRecord[]>();
  for (const fare of subset) {
    const bucket = byDate.get(fare.date);
    if (bucket) bucket.push(fare);
    else byDate.set(fare.date, [fare]);
  }
  const rows = days.map((date) =>
    toRow(formatDayShort(parseISODate(date)), byDate.get(date) ?? []),
  );

  const previousMonday = addDays(monday, -7);
  const previousDays =
    offset === 0
      ? weekDates(previousMonday).slice(0, weekdayIndex(today) + 1)
      : weekDates(previousMonday);
  const previousSet = new Set(previousDays);
  const previous = fares.filter((fare) => previousSet.has(fare.date));

  const sunday = days[6] ?? monday;
  return {
    key: monday,
    subset,
    previous,
    rows,
    ledgerTitle: weekRangeLabel(monday, sunday),
    ledgerSubtitle: 'Daily takings',
    comparisonLabel: 'last week',
  };
}

/** A compact "13–19 Jul" (or "29 Jun – 5 Jul" across a month boundary) week label. */
function weekRangeLabel(monday: string, sunday: string): string {
  const startMonth = formatMonthShort(parseISODate(monday));
  const endMonth = formatMonthShort(parseISODate(sunday));
  const start = dayOfMonth(monday);
  const end = dayOfMonth(sunday);
  return startMonth === endMonth
    ? `${String(start)}–${String(end)} ${endMonth}`
    : `${String(start)} ${startMonth} – ${String(end)} ${endMonth}`;
}

/** Month: a real calendar month split into weekly ledger rows (1–7, 8–14, …). */
function monthView(fares: readonly FareRecord[], offset: number, today: string): PeriodView {
  const key = periodKeyAt('month', offset, today);
  const year = yearOf(`${key}-01`);
  const month = monthOf(`${key}-01`);
  const dim = daysInMonth(year, month);
  const subset = fares.filter((fare) => monthKey(fare.date) === key);
  const shortMonth = formatMonthShort(parseISODate(`${key}-01`));

  const weeklyBounds: ReadonlyArray<readonly [number, number]> = [
    [1, 7],
    [8, 14],
    [15, 21],
    [22, 28],
    [29, dim],
  ];
  const rows = weeklyBounds
    .filter(([start]) => start <= dim)
    .map(([start, end]) => {
      const last = Math.min(end, dim);
      const inRange = subset.filter((fare) => {
        const day = dayOfMonth(fare.date);
        return day >= start && day <= last;
      });
      return toRow(`${String(start)}–${String(last)} ${shortMonth}`, inRange);
    });

  const previousKey = periodKeyAt('month', offset + 1, today);
  let previous: readonly FareRecord[];
  if (offset === 0) {
    const cap = Math.min(
      dayOfMonth(today),
      daysInMonth(yearOf(`${previousKey}-01`), monthOf(`${previousKey}-01`)),
    );
    previous = fares.filter(
      (fare) => monthKey(fare.date) === previousKey && dayOfMonth(fare.date) <= cap,
    );
  } else {
    previous = fares.filter((fare) => monthKey(fare.date) === previousKey);
  }

  return {
    key,
    subset,
    previous,
    rows,
    ledgerTitle: formatMonthYear(parseISODate(`${key}-01`)),
    ledgerSubtitle: 'Weekly takings',
    comparisonLabel: 'last month',
  };
}

/** Year: January to December, one ledger row per month (year-to-date if current). */
function yearView(fares: readonly FareRecord[], offset: number, today: string): PeriodView {
  const key = periodKeyAt('year', offset, today);
  const year = Number(key);
  const lastMonth = offset === 0 ? monthOf(today) : 12;
  const subset = fares.filter(
    (fare) => yearOf(fare.date) === year && monthOf(fare.date) <= lastMonth,
  );

  const rows = Array.from({ length: lastMonth }, (_, index) => {
    const mk = ymKey(year, index + 1);
    const inMonth = subset.filter((fare) => monthKey(fare.date) === mk);
    return toRow(formatMonthShort(parseISODate(`${mk}-01`)), inMonth);
  });

  const previousKey = periodKeyAt('year', offset + 1, today);
  const previousYear = Number(previousKey);
  const previous = fares.filter(
    (fare) =>
      yearOf(fare.date) === previousYear && (offset !== 0 || monthOf(fare.date) <= lastMonth),
  );

  return {
    key,
    subset,
    previous,
    rows,
    ledgerTitle: key,
    ledgerSubtitle: 'Monthly takings',
    comparisonLabel: 'last year',
  };
}

const PERIOD_VIEWS: Record<
  StatsPeriod,
  (fares: readonly FareRecord[], offset: number, today: string) => PeriodView
> = {
  week: weekView,
  month: monthView,
  year: yearView,
};

/**
 * Summarise takings for a period from the live transaction stream. Pure and
 * memoisable on `(transactions, period, offset, today)`; every figure derives
 * from fare income only. Handles an empty stream and a period with no prior
 * data gracefully.
 */
export function computeStats(
  transactions: readonly Transaction[],
  period: StatsPeriod,
  options: ComputeStatsOptions = {},
): StatsSummary {
  const offset = options.offset ?? 0;
  const today = options.today ?? toISODate(new Date());
  const fares = toFareRecords(transactions);
  const view = PERIOD_VIEWS[period](fares, offset, today);

  const totalPennies = sumPennies(view.subset);
  const previousPennies = sumPennies(view.previous);
  const workingDays = activeDays(view.subset).length || 1;

  return {
    period,
    offset,
    key: view.key,
    total: totalPennies / 100,
    trips: view.subset.length,
    avgPerDay: totalPennies / 100 / workingDays,
    bestDay: bestDay(view.subset),
    comparison:
      previousPennies > 0 ? ((totalPennies - previousPennies) / previousPennies) * 100 : null,
    comparisonLabel: view.comparisonLabel,
    rows: view.rows,
    ledgerTitle: view.ledgerTitle,
    ledgerSubtitle: view.ledgerSubtitle,
    categories: categorySplit(view.subset, totalPennies),
  };
}

/**
 * Which periods of a grain hold fares, and how far back the stepper may step.
 * Pure over the transaction stream; drives Phase 4's stepper bounds and picker
 * greying. Never allows stepping into the future (offsets are ≥ 0).
 */
export function computeBounds(
  transactions: readonly Transaction[],
  period: StatsPeriod,
  today: string = toISODate(new Date()),
): StatsBounds {
  const fares = toFareRecords(transactions);
  if (fares.length === 0) return { maxOffset: 0, periodsWithData: [] };

  const keys = new Set<string>();
  let earliest = fares[0]?.date ?? today;
  for (const fare of fares) {
    keys.add(keyOfDate(period, fare.date));
    if (fare.date < earliest) earliest = fare.date;
  }
  const maxOffset = offsetOfKey(period, keyOfDate(period, earliest), today);
  return { maxOffset: Math.max(0, maxOffset), periodsWithData: [...keys].sort() };
}
