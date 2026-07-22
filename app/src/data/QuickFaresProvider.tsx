import type { ReactNode } from 'react';
import { useQuickFaresSubscription } from './quick-fares';
import { QuickFaresContext } from './quick-fares-context';

/**
 * Opens the single quick-fares settings subscription for the whole signed-in
 * session and supplies its live value to every descendant. Placed above the
 * tabs (like `TransactionsProvider`) so the console chips and the Settings
 * sheet share one set of values with no second load.
 *
 * It renders `children` straight through and adds no loading gate: the state
 * carries the default presets from the first render, so nothing waits on it.
 * When the authed app unmounts on sign-out, the subscription's cleanup runs
 * `unsubscribe`, so no stream leaks.
 */
export function QuickFaresProvider({ children }: { children: ReactNode }) {
  const state = useQuickFaresSubscription();
  return <QuickFaresContext.Provider value={state}>{children}</QuickFaresContext.Provider>;
}
