/**
 * Framework-free domain types mirroring the Firestore `transactions`
 * documents. The data layer converts `Timestamp` to `Date` before anything
 * here sees it.
 */
import { z } from 'zod';

/** Money moving in (a fare) or out (a historical expense). */
export const TRANSACTION_TYPES = ['income', 'expense'] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

/** `fuel` exists only on imported records and is excluded from takings. */
export const TRANSACTION_CATEGORIES = ['standard_fare', 'school_run', 'fuel'] as const;
export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number];

export type FareCategory = Extract<TransactionCategory, 'standard_fare' | 'school_run'>;

/**
 * Independent of {@link FareCategory}. Optional on the stored shape because
 * imported fares have none and are never backfilled with a guess.
 */
export const PAYMENT_METHODS = ['cash', 'card'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** `YYYY-MM-DD`, the local calendar day a fare counts for. */
export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A single fare or expense, as used throughout the app. */
export interface Transaction {
  readonly id: string;
  /** The day it counts for, as `YYYY-MM-DD`. */
  readonly date: string;
  /** Amount in GBP, always positive. */
  readonly amount: number;
  readonly type: TransactionType;
  readonly category: TransactionCategory;
  readonly createdAt: Date;
  readonly note: string;
  /** Absent on legacy and imported fares. */
  readonly paymentMethod?: PaymentMethod;
}

/**
 * The strict shape the app writes. The data layer has its own tolerant reader
 * for historical documents.
 */
export const transactionSchema = z.object({
  id: z.string().min(1),
  date: z.string().regex(ISO_DATE),
  amount: z.number().finite().nonnegative(),
  type: z.enum(TRANSACTION_TYPES),
  category: z.enum(TRANSACTION_CATEGORIES),
  createdAt: z.date(),
  note: z.string(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
});

/** A new fare to log. Always written as `type: "income"`. */
export interface NewFare {
  readonly date: string;
  readonly amount: number;
  readonly category: FareCategory;
  readonly paymentMethod: PaymentMethod;
  readonly note?: string;
}

export interface FareEdit {
  readonly amount?: number;
  readonly category?: FareCategory;
  readonly paymentMethod?: PaymentMethod;
  readonly date?: string;
  readonly note?: string;
}
