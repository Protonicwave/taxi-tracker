import type { ReactNode } from 'react';
import { useDayBoundarySubscription } from './day-boundary';
import { DayBoundaryContext } from './day-boundary-context';

/**
 * No loading gate: the state starts at the 3:00 am default, so no screen waits
 * on it or flashes the wrong day.
 */
export function DayBoundaryProvider({ children }: { children: ReactNode }) {
  const state = useDayBoundarySubscription();
  return <DayBoundaryContext.Provider value={state}>{children}</DayBoundaryContext.Provider>;
}
