import type { CostCategory, FareCategory, TransactionCategory } from './transaction';

/** Accent token key, mapped to a CSS colour variable by the ui layer. */
export type AccentToken = 'amber' | 'teal' | 'red';

export interface CategoryMeta {
  readonly label: string;
  readonly accent: AccentToken;
}

export const CATEGORY_META: Readonly<Record<TransactionCategory, CategoryMeta>> = {
  standard_fare: { label: 'Standard Fare', accent: 'amber' },
  school_run: { label: 'School Run', accent: 'teal' },
  fuel: { label: 'Fuel', accent: 'red' },
  other_cost: { label: 'Other', accent: 'red' },
};

/** Categories offered when logging a fare, in display order. */
export const FARE_CATEGORIES: readonly FareCategory[] = ['standard_fare', 'school_run'];

/** Categories offered when logging a cost, in display order. */
export const COST_CATEGORIES: readonly CostCategory[] = ['fuel', 'other_cost'];
