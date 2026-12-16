import type { FareCategory, Transaction } from '@/domain/transaction';
import type { TodayEntry } from './types';

/** The categories a fare can be logged under, for narrowing stored records. */
const FARE_CATEGORY_SET = new Set<string>(['standard_fare', 'school_run']);

function isFareCategory(category: string): category is FareCategory {
  return FARE_CATEGORY_SET.has(category);
}

export interface TodaySelection {
  /** Today's fares, newest first. */
  readonly entries: readonly TodayEntry[];
  /** Sum of today's takings in GBP, rounded to the penny. */
  readonly total: number;
  readonly tripCount: number;
}

/**
 * Select today's income in a fare category; legacy `fuel` and `expense`
 * records are excluded. Expects `transactions` newest first and keeps that
 * order. The total is summed in pennies to avoid float drift.
 */
export function selectTodayEntries(
  transactions: readonly Transaction[],
  todayISO: string,
): TodaySelection {
  const entries: TodayEntry[] = [];
  let pennies = 0;

  for (const transaction of transactions) {
    if (transaction.type !== 'income') continue;
    if (transaction.date !== todayISO) continue;
    if (!isFareCategory(transaction.category)) continue;

    entries.push({
      id: transaction.id,
      amount: transaction.amount,
      category: transaction.category,
      createdAt: transaction.createdAt,
      // exactOptionalPropertyTypes forbids an explicit undefined here.
      ...(transaction.paymentMethod !== undefined
        ? { paymentMethod: transaction.paymentMethod }
        : {}),
    });
    pennies += Math.round(transaction.amount * 100);
  }

  return { entries, total: pennies / 100, tripCount: entries.length };
}
