/**
 * The single data-access layer for the quick-fare presets: the one shared
 * `settings/quickFares` document (the same sharing model as `transactions`,
 * so the allowlisted family sees one set of quick fares). It owns every
 * Firestore read and write for the presets and exposes them as a typed
 * real-time hook plus add/update/remove mutations. UI and features import
 * from here and never touch the Firebase SDK directly.
 *
 * Offline behaviour comes for free from Firestore's persistent cache
 * (configured in `lib/firebase`): mutations update the local cache
 * immediately, the subscription reflects them at once, and the writes sync
 * when back online. So the mutations are optimistic without any extra
 * client state.
 */
import { useContext, useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import type { DocumentSnapshot } from 'firebase/firestore';
import { z } from 'zod';
import { db } from '@/lib/firebase/db';
import { QuickFaresContext } from './quick-fares-context';

const quickFaresRef = doc(db, 'settings', 'quickFares');

/** What the driver sees before the document exists. Pounds, as displayed. */
export const QUICK_FARE_DEFAULTS: readonly number[] = [5, 10, 15];

/** At least one preset always remains (Remove is hidden on the last one). */
export const MIN_QUICK_FARES = 1;

/** A deliberate cap: the chips row above the keypad stays tappable-sized. */
export const MAX_QUICK_FARES = 4;

/**
 * The stored document: preset amounts in pounds (like `transactions.amount`),
 * ordered as displayed. Pennies strings are only ever an input representation.
 */
const storedQuickFaresSchema = z.object({
  amounts: z.array(z.number().finite().positive()).min(MIN_QUICK_FARES).max(MAX_QUICK_FARES),
});

/**
 * Firestore snapshot -> preset amounts. An absent document is the normal
 * starting state and an unreadable one must never break the console, so both
 * fall back to {@link QUICK_FARE_DEFAULTS}.
 */
function toAmounts(snapshot: DocumentSnapshot): readonly number[] {
  if (!snapshot.exists()) return QUICK_FARE_DEFAULTS;
  const parsed = storedQuickFaresSchema.safeParse(snapshot.data());
  if (!parsed.success) {
    if (import.meta.env.DEV) {
      console.warn('[quick-fares] unreadable settings document; using defaults');
    }
    return QUICK_FARE_DEFAULTS;
  }
  return parsed.data.amounts;
}

export type QuickFaresStatus = 'loading' | 'ready' | 'error';

export interface QuickFaresState {
  /** Preset amounts in pounds, ordered as displayed. Never empty. */
  readonly amounts: readonly number[];
  readonly status: QuickFaresStatus;
  readonly error: Error | null;
}

const INITIAL_STATE: QuickFaresState = {
  amounts: QUICK_FARE_DEFAULTS,
  status: 'loading',
  error: null,
};

/**
 * Subscribe to the shared presets live. The defaults are delivered
 * immediately (so the chips render with no flash), then the stored values
 * the moment the cache or server produces the document. On a subscription
 * error the last known amounts are kept usable.
 *
 * Internal: this opens the real Firestore stream and is called exactly once,
 * by `QuickFaresProvider`. Screens read the shared result through the
 * `useQuickFares` consumer hook below (mirrors `useTransactions`).
 */
export function useQuickFaresSubscription(): QuickFaresState {
  const [state, setState] = useState<QuickFaresState>(INITIAL_STATE);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      quickFaresRef,
      (snapshot) => {
        setState({ amounts: toAmounts(snapshot), status: 'ready', error: null });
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
 * Read the shared live {@link QuickFaresState}. The console chips and the
 * Settings sheet both use this, so an edit in the sheet updates the chips at
 * once. Must be used within a `QuickFaresProvider` (mirrors `useAuth`).
 */
export function useQuickFares(): QuickFaresState {
  const state = useContext(QuickFaresContext);
  if (state === null) {
    throw new Error('useQuickFares must be used within a QuickFaresProvider');
  }
  return state;
}

/** Reject a preset list the app must never write. */
function assertValidPresets(amounts: readonly number[]): void {
  if (amounts.length < MIN_QUICK_FARES) {
    throw new Error('The last quick fare cannot be removed');
  }
  if (amounts.length > MAX_QUICK_FARES) {
    throw new Error('No more than four quick fares');
  }
  for (const amount of amounts) {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('A quick fare must be more than £0.00');
    }
  }
}

function assertPresetIndex(amounts: readonly number[], index: number): void {
  if (!Number.isInteger(index) || index < 0 || index >= amounts.length) {
    throw new Error('No quick fare at that position');
  }
}

/**
 * Replace the stored document with the given presets. Resolves once the
 * write is acknowledged by the server; while offline the local cache and
 * subscription update immediately and the returned promise stays pending
 * until the connection returns, so callers should treat the live
 * subscription — not this promise — as their success signal and use a
 * rejection only to surface a genuine failure (mirrors `addFare`).
 */
async function writeQuickFares(amounts: readonly number[]): Promise<void> {
  assertValidPresets(amounts);
  await setDoc(quickFaresRef, { amounts: [...amounts] });
}

/** Append a new preset. Rejects at the cap of four or for a £0 amount. */
export async function addQuickFare(current: readonly number[], amount: number): Promise<void> {
  await writeQuickFares([...current, amount]);
}

/** Change one preset in place, keeping the display order. */
export async function updateQuickFare(
  current: readonly number[],
  index: number,
  amount: number,
): Promise<void> {
  assertPresetIndex(current, index);
  const next = current.slice();
  next[index] = amount;
  await writeQuickFares(next);
}

/** Remove one preset. Rejects for the last remaining one. */
export async function removeQuickFare(current: readonly number[], index: number): Promise<void> {
  assertPresetIndex(current, index);
  await writeQuickFares(current.filter((_, position) => position !== index));
}
