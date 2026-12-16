import { createContext } from 'react';
import type { TransactionsState } from './transactions';

/**
 * Shares one fares subscription per session, so tab switches read from memory.
 * Kept apart from the provider because Fast Refresh needs component-only
 * modules.
 */
export const TransactionsContext = createContext<TransactionsState | null>(null);
