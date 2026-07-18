import type { FareCategory, TransactionCategory } from './transaction';

/** Accent token key, mapped to a CSS colour variable by the ui layer. */
export type AccentToken = 'amber' | 'teal' | 'red';

export interface CategoryMeta {
  readonly label: string;
  readonly accent: AccentToken;
}

/** Display metadata for every category, keyed by its stored value. */
export const CATEGORY_META: Readonly<Record<TransactionCategory, CategoryMeta>> = {
  standard_fare: { label: 'Standard Fare', accent: 'amber' },
  school_run: { label: 'School Run', accent: 'teal' },
  fuel: { label: 'Fuel', accent: 'red' },
};

/** The categories offered when logging a fare, in display order. */
export const FARE_CATEGORIES: readonly FareCategory[] = ['standard_fare', 'school_run'];
