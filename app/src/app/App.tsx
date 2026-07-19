import { lazy, Suspense } from 'react';
import { AuthGate } from '@/features/auth/AuthGate';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { clearChunkReloadFlag } from '@/lib/chunkReload';
import { retryImport } from '@/lib/retryImport';
import { ErrorBoundary } from './ErrorBoundary';
import { Splash } from './Splash';

/**
 * The authenticated app (both tabs + the Firestore data layer) is code-split
 * into its own chunk and loaded only once the user is signed in, so the
 * sign-in shell stays on a small, fast bundle.
 *
 * The import is retried on a transient failure, and on success it clears the
 * one-shot reload guard — the chunk loaded, so a future update failure this
 * session can recover with its own single reload. If every retry still fails,
 * the surrounding ErrorBoundary takes over.
 */
const AuthedApp = lazy(() =>
  retryImport(() => import('./AuthedApp')).then((module) => {
    clearChunkReloadFlag();
    return module;
  }),
);

/**
 * App shell: the error boundary wraps the auth provider, gate and lazy app, so a
 * failed chunk load or any render error is caught (the sign-in shell included)
 * and can never leave a blank white screen. Signed-out users see the sign-in
 * screen; signed-in users get the app below.
 */
export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AuthGate>
          <Suspense fallback={<Splash />}>
            <AuthedApp />
          </Suspense>
        </AuthGate>
      </AuthProvider>
    </ErrorBoundary>
  );
}
