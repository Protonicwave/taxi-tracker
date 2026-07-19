import { lazy, Suspense, type ComponentType } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as chunkReload from '@/lib/chunkReload';
import { retryImport } from '@/lib/retryImport';
import { ErrorBoundary } from './ErrorBoundary';

/**
 * End-to-end reproduction of the deploy-swap white screen, at the code level.
 *
 * The HTTP-level reproduction (scratchpad/repro.mjs) proves the trigger: after a
 * deploy, the still-open client's `import('./AuthedApp')` fetches a hashed chunk
 * that now 404s, so the browser rejects it with "Failed to fetch dynamically
 * imported module". This test drives that exact rejection through the real
 * recovery path — retryImport -> Suspense -> ErrorBoundary — and asserts the app
 * recovers with a single guarded reload instead of a blank screen.
 */

/** The error a browser throws when a lazy chunk 404s after a deploy. */
function dynamicImportRejection(): Error {
  return Object.assign(new Error('Failed to fetch dynamically imported module: /assets/AuthedApp-abc123.js'), {
    name: 'ChunkLoadError',
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('deploy-swap recovery (end to end)', () => {
  it('recovers a 404ing lazy chunk with exactly one guarded reload, never a blank screen', async () => {
    // Stub the actual reload so the test does not navigate; assert it fires once.
    const reloadSpy = vi.spyOn(chunkReload, 'reloadOnceForChunkError').mockReturnValue(true);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    let attempts = 0;
    // Mirrors App.tsx: the lazy import is wrapped in retryImport. Every attempt
    // 404s (backoff 0 to keep the test fast), so retryImport exhausts and rejects,
    // exactly as it would when the deployed chunk is gone for good.
    const StaleChunk = lazy(() =>
      retryImport<{ default: ComponentType }>(() => {
        attempts += 1;
        return Promise.reject(dynamicImportRejection());
      }, 2, 0),
    );

    render(
      <ErrorBoundary>
        <Suspense fallback={<span>loading</span>}>
          <StaleChunk />
        </Suspense>
      </ErrorBoundary>,
    );

    // One guarded reload fired; retryImport made all 3 attempts first.
    await waitFor(() => expect(reloadSpy).toHaveBeenCalledTimes(1));
    expect(attempts).toBe(3);

    // While the guarded reload is in flight the boundary renders nothing — no
    // "Try again" fallback flash, and crucially never a blank crashed tree.
    expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
  });

  it('falls back to a tappable retry (no loop) when the one-shot reload is already spent', async () => {
    // Second failure in the same session: the guard refuses to reload again.
    const reloadSpy = vi.spyOn(chunkReload, 'reloadOnceForChunkError').mockReturnValue(false);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const StaleChunk = lazy(() =>
      retryImport<{ default: ComponentType }>(
        () => Promise.reject(dynamicImportRejection()),
        2,
        0,
      ),
    );

    render(
      <ErrorBoundary>
        <Suspense fallback={<span>loading</span>}>
          <StaleChunk />
        </Suspense>
      </ErrorBoundary>,
    );

    // Calm, tappable recovery instead of a blank screen or a reload loop.
    expect(await screen.findByRole('button', { name: /try again/i })).toBeInTheDocument();
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });
});
