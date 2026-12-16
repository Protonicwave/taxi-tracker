import type { FareCategory, PaymentMethod } from '@/domain/transaction';

/** A trip in today's list, projected from a Firestore transaction. */
export interface TodayEntry {
  /** Firestore document id. */
  readonly id: string;
  readonly amount: number;
  readonly category: FareCategory;
  /** When it was logged, for the row's time and newest-first order. */
  readonly createdAt: Date;
  /** How the fare was paid; absent on legacy fares. */
  readonly paymentMethod?: PaymentMethod;
}
