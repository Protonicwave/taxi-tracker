import { useRef, type ReactNode } from 'react';
import { RevealContext, type RevealStore } from './reveal-context';

/**
 * Sits above the tabs because each tab switch remounts its screen, so the
 * reveal record must outlive that. It resets on a fresh open or sign-out.
 */
export function RevealProvider({ children }: { children: ReactNode }) {
  const store = useRef<RevealStore | null>(null);
  if (store.current === null) {
    const revealed = new Set<string>();
    store.current = {
      has: (key) => revealed.has(key),
      mark: (key) => {
        revealed.add(key);
      },
    };
  }
  return <RevealContext.Provider value={store.current}>{children}</RevealContext.Provider>;
}
