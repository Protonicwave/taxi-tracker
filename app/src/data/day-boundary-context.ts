import { createContext } from 'react';
import type { DayBoundaryState } from './day-boundary';

/**
 * Shares one day-boundary subscription per session. Kept apart from the
 * provider component because Fast Refresh needs component-only modules.
 */
export const DayBoundaryContext = createContext<DayBoundaryState | null>(null);
