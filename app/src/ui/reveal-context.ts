import { createContext } from 'react';

/**
 * A session-scoped record of which takings heroes have already played their
 * one-time count-up reveal. Keys are per figure (e.g. `today-total`,
 * `stats-total`), so revealing one figure never uses up another's flag.
 *
 * `useCountUp` reads and marks keys through this store to fire each hero's
 * reveal exactly once per app open. The store is held above the tabs (see
 * {@link RevealProvider}) so it survives a tab's unmount/remount and resets
 * only on a fresh open.
 */
export interface RevealStore {
  /** Has this figure's reveal already played this session? */
  has(key: string): boolean;
  /** Record that this figure's reveal has now played. */
  mark(key: string): void;
}

/**
 * Carries the shared {@link RevealStore} to every hero below
 * {@link RevealProvider}. `null` when no provider is present, in which case
 * `useCountUp`'s intro is inert and it behaves exactly as it always has.
 *
 * Held apart from the provider component so Fast Refresh stays happy (a module
 * may not export both a component and non-component values).
 */
export const RevealContext = createContext<RevealStore | null>(null);
