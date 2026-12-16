import { lazy, Suspense } from 'react';
import { AuthGate } from '@/features/auth/AuthGate';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { clearChunkReloadFlag } from '@/lib/chunkReload';
import { retryImport } from '@/lib/retryImport';
import { ErrorBoundary } from './ErrorBoundary';
import { Splash } from './Splash';

/**
 * Split out so the sign-in shell stays on a small bundle. A successful load
 * clears the one-shot reload guard so a later chunk failure this session can
 * recover with its own reload.
 */
const AuthedApp = lazy(() =>
  retryImport(() => import('./AuthedApp')).then((module) => {
    clearChunkReloadFlag();
    return module;
  }),
);

/**
 * The boundary sits outermost so a failed chunk load or render error,
 * including in the sign-in shell, never leaves a blank screen.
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
