import { createContext } from 'react';
import type { TransactionsState } from './transactions';

/**
 * Carries the single live {@link TransactionsState} to every screen below
 * {@link TransactionsProvider}, so the Firestore subscription is created once
 * per session and tab switches read from memory instead of re-subscribing.
 *
 * Held separately from the provider component so Fast Refresh stays happy (a
 * module may not export both a component and non-component values). The
 * type-only import of `TransactionsState` creates no runtime cycle.
 */
export const TransactionsContext = createContext<TransactionsState | null>(null);
