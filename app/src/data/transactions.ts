/**
 * Data access for the `transactions` collection. Mutations are optimistic
 * through Firestore's persistent cache, with no extra client state.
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
  type NewCost,
  type NewFare,
  type Transaction,
} from '@/domain/transaction';
import { TransactionsContext } from './transactions-context';

const COLLECTION = 'transactions';
const transactionsRef = collection(db, COLLECTION);

/**
 * Tolerant reader: the historical import holds several generations of messy
 * data, and older records may lack `note`.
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
 * Returns `null` for an unreadable document so one bad row never breaks the
 * list. `serverTimestamps: 'estimate'` gives a just-written fare a usable
 * `createdAt` while the server timestamp is pending.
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
    // Absent on legacy fares and never guessed. Omitted rather than set to
    // undefined because of exactOptionalPropertyTypes.
    ...(stored.paymentMethod !== undefined && { paymentMethod: stored.paymentMethod }),
  };
}

export type TransactionsStatus = 'loading' | 'ready' | 'error';

export interface TransactionsState {
  /** Newest first. Records that failed validation are excluded. */
  readonly transactions: readonly Transaction[];
  readonly status: TransactionsStatus;
  /** Served from the offline cache, not yet confirmed by the server. */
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
 * Opens the Firestore stream, newest first. Called once, by
 * `TransactionsProvider`; screens use {@link useTransactions}.
 */
export function useTransactionsSubscription(): TransactionsState {
  const [state, setState] = useState<TransactionsState>(INITIAL_STATE);

  useEffect(() => {
    // Document id to parsed fare, or `null` for a known unreadable one, so each
    // document is validated once. Created per subscription because StrictMode
    // mounts effects twice in development.
    const parsed = new Map<string, Transaction | null>();

    const subscribedAt = import.meta.env.DEV ? performance.now() : 0;
    let firstReadyLogged = false;

    const q = query(transactionsRef, orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        const handlerStart = import.meta.env.DEV ? performance.now() : 0;

        // `docChanges()` excludes metadata-only changes by default, so a fire
        // that only flips the cache or pending flags parses nothing. A resolved
        // server timestamp counts as a data change and re-parses its document.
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
          // Return the same reference when nothing changed so no consumer
          // re-renders and no total or calendar recomputes.
          if (
            !dataChanged &&
            previous.status === 'ready' &&
            previous.fromCache === fromCache &&
            previous.pendingWrites === pendingWrites
          ) {
            return previous;
          }

          // Rebuild in the query's order from the parse cache. With no data
          // change the array keeps its identity and only the flags move.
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
              console.warn(`[transactions] dropped ${String(droppedCount)} unreadable document(s)`);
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

export function useTransactions(): TransactionsState {
  const state = useContext(TransactionsContext);
  if (state === null) {
    throw new Error('useTransactions must be used within a TransactionsProvider');
  }
  return state;
}

/**
 * Offline, the promise stays pending until reconnection while the cache and
 * subscription update at once. Treat the subscription as the success signal
 * and a rejection as a genuine failure.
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

/** Offline behaviour as for {@link addFare}. */
export async function addCost(cost: NewCost): Promise<void> {
  await addDoc(transactionsRef, {
    date: cost.date,
    amount: cost.amount,
    type: 'expense',
    category: cost.category,
    note: '',
    createdAt: serverTimestamp(),
  });
}

/** Writes only the provided fields. */
export async function editFare(id: string, changes: FareEdit): Promise<void> {
  const payload: Record<string, string | number> = {};
  if (changes.amount !== undefined) payload.amount = changes.amount;
  if (changes.category !== undefined) payload.category = changes.category;
  if (changes.paymentMethod !== undefined) payload.paymentMethod = changes.paymentMethod;
  if (changes.date !== undefined) payload.date = changes.date;
  if (changes.note !== undefined) payload.note = changes.note;
  await updateDoc(doc(db, COLLECTION, id), payload);
}

export async function deleteFare(id: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTION, id));
}
