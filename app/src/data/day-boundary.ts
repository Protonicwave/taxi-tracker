/**
 * Data access for the shared `settings/day` document, which says when the
 * working day ends. It is shared rather than kept in `localStorage` because it
 * decides `transaction.date`: two phones disagreeing would file the same fare
 * under different days.
 */
import { useContext, useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import type { DocumentSnapshot } from 'firebase/firestore';
import { z } from 'zod';
import { db } from '@/lib/firebase/db';
import {
  DAY_BOUNDARY_DEFAULT_MINUTES,
  DAY_BOUNDARY_MAX_MINUTES,
  DAY_BOUNDARY_MIN_MINUTES,
  DAY_BOUNDARY_STEP_MINUTES,
  isDayBoundaryMinutes,
} from '@/lib/date';
import { DayBoundaryContext } from './day-boundary-context';

const dayBoundaryRef = doc(db, 'settings', 'day');

/**
 * Minutes past midnight, in half hours up to 6:00 am. The bounds live in
 * `lib/date` and must match `firestore.rules`.
 */
const storedDayBoundarySchema = z.object({
  boundaryMinutes: z
    .number()
    .int()
    .min(DAY_BOUNDARY_MIN_MINUTES)
    .max(DAY_BOUNDARY_MAX_MINUTES)
    .refine((value) => value % DAY_BOUNDARY_STEP_MINUTES === 0),
});

/** Absent, unreadable and out-of-range documents all fall back to 3:00 am. */
function toBoundaryMinutes(snapshot: DocumentSnapshot): number {
  if (!snapshot.exists()) return DAY_BOUNDARY_DEFAULT_MINUTES;
  const parsed = storedDayBoundarySchema.safeParse(snapshot.data());
  if (!parsed.success) {
    if (import.meta.env.DEV) {
      console.warn('[day-boundary] unreadable settings document; using the 3:00 am default');
    }
    return DAY_BOUNDARY_DEFAULT_MINUTES;
  }
  return parsed.data.boundaryMinutes;
}

export type DayBoundaryStatus = 'loading' | 'ready' | 'error';

export interface DayBoundaryState {
  /** Minutes past midnight at which the working day ends. 0 means midnight. */
  readonly boundaryMinutes: number;
  readonly status: DayBoundaryStatus;
  readonly error: Error | null;
}

const INITIAL_STATE: DayBoundaryState = {
  boundaryMinutes: DAY_BOUNDARY_DEFAULT_MINUTES,
  status: 'loading',
  error: null,
};

/**
 * Opens the Firestore stream. Called once, by `DayBoundaryProvider`; screens
 * use {@link useDayBoundary}. On error the last known boundary stays usable.
 */
export function useDayBoundarySubscription(): DayBoundaryState {
  const [state, setState] = useState<DayBoundaryState>(INITIAL_STATE);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      dayBoundaryRef,
      (snapshot) => {
        setState({ boundaryMinutes: toBoundaryMinutes(snapshot), status: 'ready', error: null });
      },
      (error) => {
        setState((previous) => ({ ...previous, status: 'error', error }));
      },
    );
    return unsubscribe;
  }, []);

  return state;
}

export function useDayBoundary(): DayBoundaryState {
  const state = useContext(DayBoundaryContext);
  if (state === null) {
    throw new Error('useDayBoundary must be used within a DayBoundaryProvider');
  }
  return state;
}

/**
 * Offline, the promise stays pending until reconnection while the cache and
 * subscription update at once. Treat the subscription as the success signal
 * and a rejection as a genuine failure.
 */
export async function setDayBoundary(boundaryMinutes: number): Promise<void> {
  if (!isDayBoundaryMinutes(boundaryMinutes)) {
    throw new Error('The working day must start on the half hour, between midnight and 6:00 am');
  }
  await setDoc(dayBoundaryRef, { boundaryMinutes });
}
