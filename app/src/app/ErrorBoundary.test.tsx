import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as chunkReload from '@/lib/chunkReload';
import { ErrorBoundary } from './ErrorBoundary';

/** A child that throws on render, driving the boundary. */
function Boom({ error }: { error: unknown }): never {
  throw error;
}

/** An error shaped like a real chunk / dynamic-import load failure. */
function chunkError(): Error {
  return Object.assign(new Error('Failed to fetch dynamically imported module'), {
    name: 'ChunkLoadError',
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ErrorBoundary', () => {
  it('shows the retry fallback for a generic error, without reloading', () => {
    const reloadSpy = vi.spyOn(chunkReload, 'reloadOnceForChunkError');
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <Boom error={new Error('a genuine render bug')} />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('triggers exactly one guarded reload for a chunk-load error and shows no fallback', () => {
    const reloadSpy = vi
      .spyOn(chunkReload, 'reloadOnceForChunkError')
      .mockReturnValue(true);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <Boom error={chunkError()} />
      </ErrorBoundary>,
    );

    expect(reloadSpy).toHaveBeenCalledTimes(1);
    // While the guarded reload is in flight, the boundary renders nothing.
    expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
  });

  it('shows the fallback instead of looping when the one-shot reload is spent', () => {
    const reloadSpy = vi
      .spyOn(chunkReload, 'reloadOnceForChunkError')
      .mockReturnValue(false);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <Boom error={chunkError()} />
      </ErrorBoundary>,
    );

    expect(reloadSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});
