/**
 * The single data-access layer for the working-day boundary: the one shared
 * `settings/day` document that says when the working day ends (3:00 am by
 * default). It owns every Firestore read and write for that setting and
 * exposes it as a typed real-time hook plus one mutation. UI and features
 * import from here and never touch the Firebase SDK directly.
 *
 * Shared rather than per-device on purpose. The boundary decides what gets
 * written into `transaction.date`, so it cannot live in `localStorage` like
 * the theme or the accent: two phones disagreeing about it would file the same
 * fare under different days.
 *
 * Offline behaviour comes for free from Firestore's persistent cache
 * (configured in `lib/firebase`), exactly as for the quick fares: the write
 * updates the local cache immediately, the subscription reflects it at once,
 * and it syncs when back online.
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
 * The stored document: minutes past midnight, in half hours from midnight to
 * 6:00 am. The bounds live in `lib/date` so the rule, this schema, the Settings
 * stepper and `firestore.rules` all describe the same range.
 */
const storedDayBoundarySchema = z.object({
  boundaryMinutes: z
    .number()
    .int()
    .min(DAY_BOUNDARY_MIN_MINUTES)
    .max(DAY_BOUNDARY_MAX_MINUTES)
    .refine((value) => value % DAY_BOUNDARY_STEP_MINUTES === 0),
});

/**
 * Firestore snapshot -> boundary minutes. An absent document is the normal
 * starting state, and an unreadable or out-of-range one must never leave a
 * screen reasoning against a nonsense boundary, so all three fall back to
 * {@link DAY_BOUNDARY_DEFAULT_MINUTES}.
 */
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
 * Subscribe to the shared boundary live. The 3:00 am default is delivered on
 * the very first render, so no screen ever paints against an empty or wrong
 * boundary, then the stored value arrives the moment the cache or server
 * produces the document. On a subscription error the last known boundary stays
 * usable.
 *
 * Internal: this opens the real Firestore stream and is called exactly once, by
 * `DayBoundaryProvider`. Screens read the shared result through the
 * `useDayBoundary` consumer hook below (mirrors `useQuickFares`).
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

/**
 * Read the shared live {@link DayBoundaryState}. Both tabs and the Settings
 * sheet use this, so a change in the sheet moves the whole app at once. Must be
 * used within a `DayBoundaryProvider` (mirrors `useQuickFares`).
 */
export function useDayBoundary(): DayBoundaryState {
  const state = useContext(DayBoundaryContext);
  if (state === null) {
    throw new Error('useDayBoundary must be used within a DayBoundaryProvider');
  }
  return state;
}

/**
 * Store a new boundary. Resolves once the write is acknowledged by the server;
 * while offline the local cache and subscription update immediately and the
 * returned promise stays pending until the connection returns, so callers
 * should treat the live subscription — not this promise — as their success
 * signal and use a rejection only to surface a genuine failure (mirrors
 * `writeQuickFares`).
 */
export async function setDayBoundary(boundaryMinutes: number): Promise<void> {
  if (!isDayBoundaryMinutes(boundaryMinutes)) {
    throw new Error('The working day must start on the half hour, between midnight and 6:00 am');
  }
  await setDoc(dayBoundaryRef, { boundaryMinutes });
}
