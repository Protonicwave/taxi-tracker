import type { ReactNode } from 'react';
import { useDayBoundarySubscription } from './day-boundary';
import { DayBoundaryContext } from './day-boundary-context';

/**
 * Opens the single working-day-boundary subscription for the whole signed-in
 * session and supplies its live value to every descendant. Placed above the
 * tabs (like `QuickFaresProvider`) so both screens and the Settings sheet
 * reason about the same boundary with no second load.
 *
 * It renders `children` straight through and adds no loading gate: the state
 * carries the 3:00 am default from the first render, so nothing waits on it and
 * no screen flashes the wrong day. When the authed app unmounts on sign-out,
 * the subscription's cleanup runs `unsubscribe`, so no stream leaks.
 */
export function DayBoundaryProvider({ children }: { children: ReactNode }) {
  const state = useDayBoundarySubscription();
  return <DayBoundaryContext.Provider value={state}>{children}</DayBoundaryContext.Provider>;
}
