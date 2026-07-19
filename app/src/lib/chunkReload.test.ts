import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearChunkReloadFlag, isChunkLoadError, reloadOnceForChunkError } from './chunkReload';

afterEach(() => {
  sessionStorage.clear();
});

describe('isChunkLoadError', () => {
  it('matches known chunk / dynamic-import load failures across browsers', () => {
    expect(isChunkLoadError(Object.assign(new Error('x'), { name: 'ChunkLoadError' }))).toBe(true);
    expect(isChunkLoadError(new Error('Failed to fetch dynamically imported module: /a.js'))).toBe(
      true,
    );
    expect(isChunkLoadError(new Error('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError('Failed to fetch dynamically imported module')).toBe(true);
  });

  it('ignores ordinary runtime errors and non-errors', () => {
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
    expect(isChunkLoadError('some unrelated string')).toBe(false);
  });
});

describe('reloadOnceForChunkError', () => {
  it('reloads once, then refuses to loop until the flag is cleared', () => {
    const reload = vi.fn();

    // First failure: one guarded reload.
    expect(reloadOnceForChunkError(reload)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);

    // Second failure in the same session: no reload (loop guard).
    expect(reloadOnceForChunkError(reload)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);

    // Once a successful load clears the flag, a fresh failure may reload again.
    clearChunkReloadFlag();
    expect(reloadOnceForChunkError(reload)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });
});
