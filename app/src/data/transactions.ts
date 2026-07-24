/**
 * The single data-access layer for the `transactions` collection. It owns every
 * Firestore read and write for fares and exposes them as a typed real-time hook
 * plus add/edit/delete mutations. UI and features import from here and never
 * touch the Firebase SDK directly.
 *
 * Offline behaviour comes for free from Firestore's persistent cache (configured
 * in `lib/firebase`): mutations update the local cache immediately, the
 * subscription reflects them at once, and the writes sync when back online. So
 * `add/edit/delete` are optimistic without any extra client state.
 */
import { useContext, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { z } from 'zod';
import { db } from '@/lib/firebase/db';
import {
  PAYMENT_METHODS,
  TRANSACTION_CATEGORIES,
  TRANSACTION_TYPES,
  type FareEdit,
  type NewFare,
  type Transaction,
} from '@/domain/transaction';
import { TransactionsContext } from './transactions-context';

const COLLECTION = 'transactions';
const transactionsRef = collection(db, COLLECTION);

/**
 * Tolerant reader for a stored document. The historical import spans several
 * generations of messy data, so this accepts what is genuinely usable (and the
 * mapper drops anything that is not) rather than assuming every legacy row is
 * pristine. `note` is optional here because older records may lack it.
 */
const storedFareSchema = z.object({
  date: z.string(),
  amount: z.number().finite(),
  type: z.enum(TRANSACTION_TYPES),
  category: z.enum(TRANSACTION_CATEGORIES),
  createdAt: z.instanceof(Timestamp),
  note: z.string().optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
});

/**
 * Firestore snapshot -> domain {@link Transaction}. Returns `null` for a
 * document that cannot be read as a valid fare, so one bad legacy row never
 * breaks the whole list. `serverTimestamps: 'estimate'` gives a usable
 * `createdAt` for a just-written doc whose server timestamp is still pending.
 */
function toTransaction(snapshot: QueryDocumentSnapshot): Transaction | null {
  const parsed = storedFareSchema.safeParse(snapshot.data({ serverTimestamps: 'estimate' }));
  if (!parsed.success) return null;
  const stored = parsed.data;
  return {
    id: snapshot.id,
    date: stored.date,
    amount: stored.amount,
    type: stored.type,
    category: stored.category,
    createdAt: stored.createdAt.toDate(),
    note: stored.note ?? '',
    // Absent for legacy and imported fares; passed through when present. Never
    // guessed. Kept off the object entirely when absent (exactOptionalPropertyTypes).
    ...(stored.paymentMethod !== undefined && { paymentMethod: stored.paymentMethod }),
  };
}

export type TransactionsStatus = 'loading' | 'ready' | 'error';

export interface TransactionsState {
  /** Newest first. Records that failed validation are excluded. */
  readonly transactions: readonly Transaction[];
  readonly status: TransactionsStatus;
  /** Data is being served from the offline cache, not confirmed by the server. */
  readonly fromCache: boolean;
  /** There are local writes not yet acknowledged by the server. */
  readonly pendingWrites: boolean;
  /** How many stored documents could not be read as valid fares. */
  readonly droppedCount: number;
  readonly error: Error | null;
}

const INITIAL_STATE: TransactionsState = {
  transactions: [],
  status: 'loading',
  fromCache: true,
  pendingWrites: false,
  droppedCount: 0,
  error: null,
};

/**
 * Subscribe to all fares live, newest first. Re-renders on every local or
 * remote change, including offline writes, from Firestore's single snapshot
 * stream. Aggregation (Stats) runs as pure functions over this array.
 *
 * Internal: this opens the real Firestore stream and is called exactly once, by
 * `TransactionsProvider`. Screens read the shared result through the
 * `useTransactions` consumer hook below, so only one subscription ever exists
 * per signed-in session.
 */
export function useTransactionsSubscription(): TransactionsState {
  const [state, setState] = useState<TransactionsState>(INITIAL_STATE);

  useEffect(() => {
    // Parse cache for the life of this one subscription. Maps a document id to
    // its parsed fare, or to `null` meaning "known unreadable" so a bad legacy
    // row is validated once and never re-checked on later fires. Created inside
    // the effect because StrictMode mounts effects twice in development and each
    // subscription must own its own cache (never a module-level singleton).
    const parsed = new Map<string, Transaction | null>();

    // Dev-only timing so a real before/after can be captured on the driver's
    // phone (Phase 2). Behind the same DEV guard as the dropped-docs warning,
    // so it ships harmlessly.
    const subscribedAt = import.meta.env.DEV ? performance.now() : 0;
    let firstReadyLogged = false;

    const q = query(transactionsRef, orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        const handlerStart = import.meta.env.DEV ? performance.now() : 0;

        // Parse only the documents Firestore reports as genuinely changed.
        // `docChanges()` with default options excludes metadata-only changes,
        // so a fire that merely flipped the cache/pending flags parses nothing.
        // A resolved server timestamp is a real data change, so that one
        // document appears here and re-parses (landing its true `createdAt`).
        const changes = snapshot.docChanges();
        let parsedCount = 0;
        for (const change of changes) {
          if (change.type === 'removed') {
            parsed.delete(change.doc.id);
          } else {
            parsed.set(change.doc.id, toTransaction(change.doc));
            parsedCount += 1;
          }
        }
        const dataChanged = changes.length > 0;

        const fromCache = snapshot.metadata.fromCache;
        const pendingWrites = snapshot.metadata.hasPendingWrites;

        setState((previous) => {
          // No-op bailout: a fire that changed no document and left the served
          // flags untouched returns the previous state by reference, so no
          // consumer re-renders and no total or calendar recomputes.
          if (
            !dataChanged &&
            previous.status === 'ready' &&
            previous.fromCache === fromCache &&
            previous.pendingWrites === pendingWrites
          ) {
            return previous;
          }

          // Rebuild the newest-first array from the snapshot's own (query-
          // sorted) order by reading the cache, with no parsing. Reuse the
          // previous array by reference when this fire carried no data change,
          // so only the served flags move (the sync indicator stays responsive
          // without the list identity changing).
          let transactions = previous.transactions;
          let droppedCount = previous.droppedCount;
          if (dataChanged || previous.status !== 'ready') {
            const rebuilt: Transaction[] = [];
            for (const docSnapshot of snapshot.docs) {
              const transaction = parsed.get(docSnapshot.id);
              if (transaction) rebuilt.push(transaction);
            }
            transactions = rebuilt;
            droppedCount = snapshot.size - rebuilt.length;
            if (import.meta.env.DEV && droppedCount > 0) {
              console.warn(
                `[transactions] dropped ${String(droppedCount)} unreadable document(s)`,
              );
            }
          }

          if (import.meta.env.DEV) {
            const elapsed = performance.now() - handlerStart;
            if (!firstReadyLogged) {
              firstReadyLogged = true;
              console.info(
                `[transactions] first snapshot ready in ` +
                  `${(performance.now() - subscribedAt).toFixed(1)}ms ` +
                  `(parsed ${String(parsedCount)} of ${String(snapshot.size)} ` +
                  `document(s) in ${elapsed.toFixed(1)}ms)`,
              );
            } else if (parsedCount > 0) {
              console.debug(
                `[transactions] parsed ${String(parsedCount)} changed ` +
                  `document(s) in ${elapsed.toFixed(1)}ms`,
              );
            }
          }

          return {
            transactions,
            status: 'ready',
            fromCache,
            pendingWrites,
            droppedCount,
            error: null,
          };
        });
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
 * Read the shared live {@link TransactionsState}. Both screens use this, so a
 * tab switch renders from data already in memory with no second load. Must be
 * used within a `TransactionsProvider` (mirrors `useAuth`).
 */
export function useTransactions(): TransactionsState {
  const state = useContext(TransactionsContext);
  if (state === null) {
    throw new Error('useTransactions must be used within a TransactionsProvider');
  }
  return state;
}

/**
 * Log a new fare. Resolves once the write is acknowledged by the server; while
 * offline the local cache and subscription update immediately and the returned
 * promise stays pending until the connection returns, so callers should treat
 * the live subscription — not this promise — as their success signal and use a
 * rejection only to surface a genuine failure.
 */
export async function addFare(fare: NewFare): Promise<void> {
  await addDoc(transactionsRef, {
    date: fare.date,
    amount: fare.amount,
    type: 'income',
    category: fare.category,
    paymentMethod: fare.paymentMethod,
    note: fare.note ?? '',
    createdAt: serverTimestamp(),
  });
}

/** Change fields on an existing fare. Only the provided fields are written. */
export async function editFare(id: string, changes: FareEdit): Promise<void> {
  const payload: Record<string, string | number> = {};
  if (changes.amount !== undefined) payload.amount = changes.amount;
  if (changes.category !== undefined) payload.category = changes.category;
  if (changes.paymentMethod !== undefined) payload.paymentMethod = changes.paymentMethod;
  if (changes.date !== undefined) payload.date = changes.date;
  if (changes.note !== undefined) payload.note = changes.note;
  await updateDoc(doc(db, COLLECTION, id), payload);
}

/** Remove a fare. */
export async function deleteFare(id: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTION, id));
}
