import { useRef, type ReactNode } from 'react';
import { RevealContext, type RevealStore } from './reveal-context';

/**
 * Holds the once-per-open reveal guard above the tabs. Because the tabs
 * unmount and remount their screen (and its hero) on every switch, the record
 * of "already revealed" figures must live here, above that switch, so it
 * survives. It is created once and lives for the mounted lifetime of the
 * authed app, so it resets naturally on a fresh open or after sign-out.
 *
 * The store is a plain `Set` behind a stable handle in a ref, so its identity
 * never changes across renders and consumers never re-run for its sake.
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
