import type { ReactNode } from 'react';
import { useTransactionsSubscription } from './transactions';
import { TransactionsContext } from './transactions-context';

/**
 * Sits above the tabs so switching Today and Stats does not re-subscribe.
 * Each screen handles its own loading, empty and error states.
 */
export function TransactionsProvider({ children }: { children: ReactNode }) {
  const state = useTransactionsSubscription();
  return <TransactionsContext.Provider value={state}>{children}</TransactionsContext.Provider>;
}
