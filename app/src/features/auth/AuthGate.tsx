import type { ReactNode } from 'react';
import { Splash } from '@/app/Splash';
import { useAuth } from './useAuth';
import { SignInScreen } from './SignInScreen';

/**
 * Guards the app behind sign-in. Shows a brief splash while the persisted
 * session is restored, the sign-in screen when signed out, and the app itself
 * once authenticated.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();

  if (status === 'loading') {
    return <Splash />;
  }

  if (status === 'signed-out') {
    return <SignInScreen />;
  }

  return <>{children}</>;
}
