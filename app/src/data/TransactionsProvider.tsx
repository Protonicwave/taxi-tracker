import type { ReactNode } from 'react';
import { useTransactionsSubscription } from './transactions';
import { TransactionsContext } from './transactions-context';

/**
 * Opens the single Firestore fares subscription for the whole signed-in session
 * and supplies its live value to every descendant. Placed above the tabs so
 * switching Today <-> Stats reads from memory instead of re-subscribing.
 *
 * It renders `children` straight through and adds no global loading gate: each
 * screen keeps its own loading, empty and error branches. When the authed app
 * unmounts on sign-out, the subscription's cleanup runs `unsubscribe`, so no
 * stream leaks.
 */
export function TransactionsProvider({ children }: { children: ReactNode }) {
  const state = useTransactionsSubscription();
  return <TransactionsContext.Provider value={state}>{children}</TransactionsContext.Provider>;
}
