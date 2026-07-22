import { createContext } from 'react';
import type { QuickFaresState } from './quick-fares';

/**
 * Carries the single live {@link QuickFaresState} to every screen below
 * {@link QuickFaresProvider}, so the Firestore subscription is created once per
 * session and the console chips and the Settings sheet read the same values.
 *
 * Held separately from the provider component so Fast Refresh stays happy (a
 * module may not export both a component and non-component values). The
 * type-only import of `QuickFaresState` creates no runtime cycle.
 */
export const QuickFaresContext = createContext<QuickFaresState | null>(null);
