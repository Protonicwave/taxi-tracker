import { createContext } from 'react';
import type { QuickFaresState } from './quick-fares';

/**
 * Shares one quick-fares subscription per session. Kept apart from the
 * provider component because Fast Refresh needs component-only modules.
 */
export const QuickFaresContext = createContext<QuickFaresState | null>(null);
