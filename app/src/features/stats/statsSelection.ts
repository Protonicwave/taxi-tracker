import { FARE_CATEGORIES } from '@/domain/category';
import type { FareCategory, Transaction } from '@/domain/transaction';
import {
  formatDayShort,
  formatMonthShort,
  formatMonthShortYear,
  formatMonthYear,
  parseISODate,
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
  /** Total takings for the period, in GBP. */
  readonly total: number;
  readonly trips: number;
  /** Mean takings per active day, in GBP. */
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

function monthKey(date: string): string {
  return date.slice(0, 7);
}

function dayOfMonth(date: string): number {
  return Number(date.slice(8, 10));
}

/** The distinct calendar days present in the records, ascending. */
function activeDays(records: readonly FareRecord[]): string[] {
  return [...new Set(records.map((record) => record.date))].sort();
}

interface DayAggregate {
  trips: number;
  pennies: number;
}

function aggregateByDate(records: readonly FareRecord[]): Map<string, DayAggregate> {
  const byDate = new Map<string, DayAggregate>();
  for (const record of records) {
    const aggregate = byDate.get(record.date) ?? { trips: 0, pennies: 0 };
    aggregate.trips += 1;
    aggregate.pennies += toPennies(record.amount);
    byDate.set(record.date, aggregate);
  }
  return byDate;
}

/** The single highest-takings day. Ties keep the first day encountered. */
function bestDay(records: readonly FareRecord[]): { date: string | null; amount: number } {
  let best: string | null = null;
  let bestPennies = -1;
  for (const [date, aggregate] of aggregateByDate(records)) {
    if (aggregate.pennies > bestPennies) {
      bestPennies = aggregate.pennies;
      best = date;
    }
  }
  return best === null ? { date: null, amount: 0 } : { date: best, amount: bestPennies / 100 };
}

function categorySplit(records: readonly FareRecord[], totalPennies: number): CategoryShare[] {
  const pennies = new Map<FareCategory, number>(FARE_CATEGORIES.map((category) => [category, 0]));
  for (const record of records) {
    pennies.set(record.category, (pennies.get(record.category) ?? 0) + toPennies(record.amount));
  }
  const denominator = totalPennies || 1;
  return FARE_CATEGORIES.map((category) => {
    const categoryPennies = pennies.get(category) ?? 0;
    return {
      category,
      amount: categoryPennies / 100,
      percent: (categoryPennies / denominator) * 100,
    };
  });
}

/** What each period computation returns before the shared aggregates are applied. */
interface PeriodView {
  readonly subset: readonly FareRecord[];
  readonly previous: readonly FareRecord[];
  readonly rows: readonly LedgerRow[];
  readonly ledgerTitle: string;
  readonly ledgerSubtitle: string;
  readonly comparisonLabel: string;
}

function emptyView(
  ledgerTitle: string,
  ledgerSubtitle: string,
  comparisonLabel: string,
): PeriodView {
  return { subset: [], previous: [], rows: [], ledgerTitle, ledgerSubtitle, comparisonLabel };
}

/** Week: the last seven active days, one ledger row per day. */
function weekView(fares: readonly FareRecord[]): PeriodView {
  const days = activeDays(fares);
  const current = days.slice(-7);
  const priorDays = new Set(days.slice(-14, -7));
  const currentDays = new Set(current);

  const subset = fares.filter((fare) => currentDays.has(fare.date));
  const previous = fares.filter((fare) => priorDays.has(fare.date));
  const byDate = aggregateByDate(subset);

  const rows = current.map((date): LedgerRow => {
    const aggregate = byDate.get(date) ?? { trips: 0, pennies: 0 };
    return {
      label: formatDayShort(parseISODate(date)),
      trips: aggregate.trips,
      amount: aggregate.pennies / 100,
    };
  });

  return {
    subset,
    previous,
    rows,
    ledgerTitle: 'Last 7 active days',
    ledgerSubtitle: 'Daily takings',
    comparisonLabel: 'prev. 7 days',
  };
}

/**
 * Month: the most recent month with real activity (at least ten fares), falling
 * back to the latest month present, split into weekly ledger rows. Compared
 * against the preceding calendar month.
 */
function monthView(fares: readonly FareRecord[]): PeriodView {
  const counts = new Map<string, number>();
  for (const fare of fares) {
    const key = monthKey(fare.date);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const keysDescending = [...counts.keys()].sort().reverse();
  const key = keysDescending.find((k) => (counts.get(k) ?? 0) >= 10) ?? keysDescending[0];
  if (key === undefined) return emptyView('This month', 'Weekly takings', 'last month');

  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7));
  let previousMonth = month - 1;
  let previousYear = year;
  if (previousMonth < 1) {
    previousMonth = 12;
    previousYear -= 1;
  }
  const previousKey = `${String(previousYear)}-${String(previousMonth).padStart(2, '0')}`;

  const subset = fares.filter((fare) => monthKey(fare.date) === key);
  const previous = fares.filter((fare) => monthKey(fare.date) === previousKey);

  const daysInMonth = new Date(year, month, 0).getDate();
  const shortMonth = formatMonthShort(parseISODate(`${key}-01`));
  const weeklyBounds: ReadonlyArray<readonly [number, number]> = [
    [1, 7],
    [8, 14],
    [15, 21],
    [22, 28],
    [29, daysInMonth],
  ];

  const rows = weeklyBounds
    .filter(([start]) => start <= daysInMonth)
    .map(([start, end]): LedgerRow => {
      const last = Math.min(end, daysInMonth);
      const inRange = subset.filter((fare) => {
        const day = dayOfMonth(fare.date);
        return day >= start && day <= last;
      });
      return {
        label: `${String(start)}–${String(last)} ${shortMonth}`,
        trips: inRange.length,
        amount: sumPennies(inRange) / 100,
      };
    });

  return {
    subset,
    previous,
    rows,
    ledgerTitle: formatMonthYear(parseISODate(`${key}-01`)),
    ledgerSubtitle: 'Weekly takings',
    comparisonLabel: 'last month',
  };
}

/** Twelve consecutive months ending at the anchor. */
function monthsEndingAt(anchorYear: number, anchorMonth: number, offset: number): string[] {
  const keys: string[] = [];
  for (let back = 11 + offset; back >= offset; back -= 1) {
    let month = anchorMonth - 1 - back;
    let year = anchorYear;
    while (month < 0) {
      month += 12;
      year -= 1;
    }
    keys.push(`${String(year)}-${String(month + 1).padStart(2, '0')}`);
  }
  return keys;
}

/** Year: the last twelve months up to the most recent activity, one row each. */
function yearView(fares: readonly FareRecord[]): PeriodView {
  const days = activeDays(fares);
  const anchor = days[days.length - 1];
  if (anchor === undefined) return emptyView('Last 12 months', 'Monthly takings', 'prev. 12 months');

  const anchorYear = Number(anchor.slice(0, 4));
  const anchorMonth = Number(anchor.slice(5, 7));
  const current = monthsEndingAt(anchorYear, anchorMonth, 0);
  const previousMonths = new Set(monthsEndingAt(anchorYear, anchorMonth, 12));
  const currentMonths = new Set(current);

  const subset = fares.filter((fare) => currentMonths.has(monthKey(fare.date)));
  const previous = fares.filter((fare) => previousMonths.has(monthKey(fare.date)));

  const rows = current.map((key): LedgerRow => {
    const inMonth = subset.filter((fare) => monthKey(fare.date) === key);
    return {
      label: formatMonthShortYear(parseISODate(`${key}-01`)),
      trips: inMonth.length,
      amount: sumPennies(inMonth) / 100,
    };
  });

  return {
    subset,
    previous,
    rows,
    ledgerTitle: 'Last 12 months',
    ledgerSubtitle: 'Monthly takings',
    comparisonLabel: 'prev. 12 months',
  };
}

const PERIOD_VIEWS: Record<StatsPeriod, (fares: readonly FareRecord[]) => PeriodView> = {
  week: weekView,
  month: monthView,
  year: yearView,
};

/**
 * Summarise takings for a period from the live transaction stream. Pure and
 * memoisable on `(transactions, period)`; every figure derives from fare income
 * only. Handles an empty stream and a period with no prior data gracefully.
 */
export function computeStats(
  transactions: readonly Transaction[],
  period: StatsPeriod,
): StatsSummary {
  const fares = toFareRecords(transactions);
  const view = PERIOD_VIEWS[period](fares);

  const totalPennies = sumPennies(view.subset);
  const previousPennies = sumPennies(view.previous);
  const activeDayCount = activeDays(view.subset).length || 1;

  return {
    period,
    total: totalPennies / 100,
    trips: view.subset.length,
    avgPerDay: totalPennies / 100 / activeDayCount,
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
