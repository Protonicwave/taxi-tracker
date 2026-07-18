import { lazy, Suspense } from 'react';
import { AuthGate } from '@/features/auth/AuthGate';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { Splash } from './Splash';

/**
 * The authenticated app (both tabs + the Firestore data layer) is code-split
 * into its own chunk and loaded only once the user is signed in, so the
 * sign-in shell stays on a small, fast bundle.
 */
const AuthedApp = lazy(() => import('./AuthedApp'));

/**
 * App shell: the auth provider and gate wrap the two-tab layout. Signed-out
 * users see the sign-in screen; signed-in users get the app below.
 */
export function App() {
  return (
    <AuthProvider>
      <AuthGate>
        <Suspense fallback={<Splash />}>
          <AuthedApp />
        </Suspense>
      </AuthGate>
    </AuthProvider>
  );
}
