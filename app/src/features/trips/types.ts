import type { FareCategory } from '@/domain/transaction';

/**
 * A trip as shown in today's list, projected from a Firestore transaction.
 * Carries just what the Today screen needs to render, edit and delete a fare.
 */
export interface TodayEntry {
  /** Firestore document id — the handle for edit and delete. */
  readonly id: string;
  readonly amount: number;
  readonly category: FareCategory;
  /** When it was logged, for the row's time and newest-first order. */
  readonly createdAt: Date;
}
