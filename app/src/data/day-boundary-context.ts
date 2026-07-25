import { createContext } from 'react';
import type { DayBoundaryState } from './day-boundary';

/**
 * Carries the single live {@link DayBoundaryState} to every screen below
 * {@link DayBoundaryProvider}, so the Firestore subscription is created once
 * per session and both tabs and the Settings sheet agree on when the working
 * day ends.
 *
 * Held separately from the provider component so Fast Refresh stays happy (a
 * module may not export both a component and non-component values). The
 * type-only import of `DayBoundaryState` creates no runtime cycle.
 */
export const DayBoundaryContext = createContext<DayBoundaryState | null>(null);
