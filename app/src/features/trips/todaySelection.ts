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
 * Project the full transaction stream down to today's loggable fares: income
 * only, dated today, in a fare category (historical `fuel`/`expense` records
 * are excluded from the driver's daily loop). Pure, so it is unit-tested.
 *
 * `transactions` is expected newest-first (as the data layer provides), and the
 * order is preserved. The total is summed in pennies to avoid float drift.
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
      // Only carry the method when the fare actually recorded one; legacy fares
      // stay method-less (exactOptionalPropertyTypes forbids an explicit
      // undefined here).
      ...(transaction.paymentMethod !== undefined
        ? { paymentMethod: transaction.paymentMethod }
        : {}),
    });
    pennies += Math.round(transaction.amount * 100);
  }

  return { entries, total: pennies / 100, tripCount: entries.length };
}
