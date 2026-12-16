import type { ReactNode } from 'react';
import { useQuickFaresSubscription } from './quick-fares';
import { QuickFaresContext } from './quick-fares-context';

/** No loading gate: the state starts with the default presets. */
export function QuickFaresProvider({ children }: { children: ReactNode }) {
  const state = useQuickFaresSubscription();
  return <QuickFaresContext.Provider value={state}>{children}</QuickFaresContext.Provider>;
}
