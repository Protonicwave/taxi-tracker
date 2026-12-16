import type { ReactNode } from 'react';
import { Splash } from '@/app/Splash';
import { useAuth } from './useAuth';
import { SignInScreen } from './SignInScreen';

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
