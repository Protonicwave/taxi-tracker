import { useContext, useEffect, useState } from 'react';
import { RevealContext } from './reveal-context';

/**
 * Whether the figure under `key` should play its opening now. That happens once
 * per app open, when its data is `ready`, and never on a tab remount.
 */
export function useReveal(key: string, ready: boolean): boolean {
  const store = useContext(RevealContext);
  // Captured on mount, before the effect below marks the key.
  const [owed] = useState(() => store !== null && !store.has(key));

  useEffect(() => {
    if (ready) store?.mark(key);
  }, [store, key, ready]);

  return owed && ready;
}
