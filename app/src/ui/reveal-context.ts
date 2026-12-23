import { createContext } from 'react';

/**
 * Which figures (keyed per figure, e.g. `today-total`) have played their
 * opening this app open.
 */
export interface RevealStore {
  has(key: string): boolean;
  mark(key: string): void;
}

/**
 * `null` without a provider, which disables the opening. Kept apart
 * from the provider component for Fast Refresh.
 */
export const RevealContext = createContext<RevealStore | null>(null);
