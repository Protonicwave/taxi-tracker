import { createContext } from 'react';
import type { User } from 'firebase/auth';

export type AuthStatus = 'loading' | 'signed-in' | 'signed-out';

export interface AuthContextValue {
  /** `null` when signed out or still loading. */
  readonly user: User | null;
  readonly status: AuthStatus;
  readonly signInWithGoogle: () => Promise<void>;
  readonly signInWithEmail: (email: string, password: string) => Promise<void>;
  readonly signOut: () => Promise<void>;
}

/**
 * Kept apart from the provider because Fast Refresh needs component-only
 * modules.
 */
export const AuthContext = createContext<AuthContextValue | null>(null);
