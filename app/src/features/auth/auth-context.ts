import { createContext } from 'react';
import type { User } from 'firebase/auth';

export type AuthStatus = 'loading' | 'signed-in' | 'signed-out';

export interface AuthContextValue {
  /** The signed-in Firebase user, or `null` when signed out or still loading. */
  readonly user: User | null;
  readonly status: AuthStatus;
  /** One-tap Google sign-in (the primary method). */
  readonly signInWithGoogle: () => Promise<void>;
  /** Email and password sign-in (the fallback). */
  readonly signInWithEmail: (email: string, password: string) => Promise<void>;
  readonly signOut: () => Promise<void>;
}

/**
 * Held separately from the provider component so Fast Refresh stays happy (a
 * module may not export both a component and non-component values).
 */
export const AuthContext = createContext<AuthContextValue | null>(null);
