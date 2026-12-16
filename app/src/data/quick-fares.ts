/**
 * Data access for the shared `settings/quickFares` document, so every
 * allowlisted user sees the same presets.
 */
import { useContext, useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import type { DocumentSnapshot } from 'firebase/firestore';
import { z } from 'zod';
import { db } from '@/lib/firebase/db';
import { QuickFaresContext } from './quick-fares-context';

const quickFaresRef = doc(db, 'settings', 'quickFares');

/** Shown before the document exists. Pounds. */
export const QUICK_FARE_DEFAULTS: readonly number[] = [5, 10, 15];

/** At least one preset always remains (Remove is hidden on the last one). */
export const MIN_QUICK_FARES = 1;

/** Keeps the chips row above the keypad at a tappable size. */
export const MAX_QUICK_FARES = 4;

/** Amounts in pounds, like `transactions.amount`, in display order. */
const storedQuickFaresSchema = z.object({
  amounts: z.array(z.number().finite().positive()).min(MIN_QUICK_FARES).max(MAX_QUICK_FARES),
});

/** Absent and unreadable documents both fall back to the defaults. */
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
 * Opens the Firestore stream. Called once, by `QuickFaresProvider`; screens
 * use {@link useQuickFares}. On error the last known amounts stay usable.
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

export function useQuickFares(): QuickFaresState {
  const state = useContext(QuickFaresContext);
  if (state === null) {
    throw new Error('useQuickFares must be used within a QuickFaresProvider');
  }
  return state;
}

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
 * Offline, the promise stays pending until reconnection while the cache and
 * subscription update at once. Treat the subscription as the success signal
 * and a rejection as a genuine failure.
 */
async function writeQuickFares(amounts: readonly number[]): Promise<void> {
  assertValidPresets(amounts);
  await setDoc(quickFaresRef, { amounts: [...amounts] });
}

/** Append a new preset. Rejects at the cap of four or for a £0 amount. */
export async function addQuickFare(current: readonly number[], amount: number): Promise<void> {
  await writeQuickFares([...current, amount]);
}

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

export async function removeQuickFare(current: readonly number[], index: number): Promise<void> {
  assertPresetIndex(current, index);
  await writeQuickFares(current.filter((_, position) => position !== index));
}
