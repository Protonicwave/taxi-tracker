/**
 * Framework-free domain types and runtime schemas. These mirror the Firestore
 * `transactions` document shape and are imported across data, features and ui.
 * No React, no Firebase — Firestore's `Timestamp` is converted to a plain
 * `Date` at the data-layer boundary before anything here validates it.
 */
import { z } from 'zod';

/** Money moving in (a fare) or out (a historical expense). */
export const TRANSACTION_TYPES = ['income', 'expense'] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

/**
 * Fare and expense categories. New entries are only ever `standard_fare` or
 * `school_run`; `fuel` exists solely for the imported historical records and
 * is excluded from takings.
 */
export const TRANSACTION_CATEGORIES = ['standard_fare', 'school_run', 'fuel'] as const;
export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number];

/** The categories a driver can log today. */
export type FareCategory = Extract<TransactionCategory, 'standard_fare' | 'school_run'>;

/** `YYYY-MM-DD`, the local calendar day a fare counts for. */
export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A single fare or expense, as used throughout the app. */
export interface Transaction {
  /** Firestore document id. */
  readonly id: string;
  /** The day it counts for, as `YYYY-MM-DD`. */
  readonly date: string;
  /** Amount in GBP, always positive. */
  readonly amount: number;
  readonly type: TransactionType;
  readonly category: TransactionCategory;
  /** When the record was written. */
  readonly createdAt: Date;
  readonly note: string;
}

/**
 * Canonical schema for a fully-formed {@link Transaction}. Used to validate a
 * mapped record (its `createdAt` already a `Date`). The data layer keeps its
 * own tolerant reader for messy historical documents; this is the strict shape
 * the app writes and relies on.
 */
export const transactionSchema = z.object({
  id: z.string().min(1),
  date: z.string().regex(ISO_DATE),
  amount: z.number().finite().nonnegative(),
  type: z.enum(TRANSACTION_TYPES),
  category: z.enum(TRANSACTION_CATEGORIES),
  createdAt: z.date(),
  note: z.string(),
});

/** A new fare to log. Always written as `type: "income"`. */
export interface NewFare {
  /** The day it counts for, as `YYYY-MM-DD`. */
  readonly date: string;
  /** Amount in GBP, positive. */
  readonly amount: number;
  readonly category: FareCategory;
  /** Optional free-text note. */
  readonly note?: string;
}

/** Fields that may be changed on an existing fare. */
export interface FareEdit {
  readonly amount?: number;
  readonly category?: FareCategory;
  readonly date?: string;
  readonly note?: string;
}
