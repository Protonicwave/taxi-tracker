/**
 * Recovery from failed chunk loads, shared by the React error boundary and the
 * pre-React guard in `main.tsx` so the two cannot double-reload. A missing
 * chunk is fixed by a fresh page load, allowed once per session.
 */

/** Per session, so a broken build cannot loop but a new launch starts clean. */
const RELOAD_FLAG_KEY = 'taxi-tracker:chunk-reloaded';

/**
 * Chunk-load failure messages: Vite/webpack name, then Chrome, Firefox and
 * Safari wording.
 */
const CHUNK_ERROR_PATTERNS = [
  'ChunkLoadError',
  'Failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'Importing a module script failed',
];

export function isChunkLoadError(error: unknown): boolean {
  const parts: string[] = [];
  if (error instanceof Error) {
    parts.push(error.name, error.message);
  } else if (typeof error === 'string') {
    parts.push(error);
  } else if (error !== null && typeof error === 'object') {
    // Some browsers surface a plain object rather than an Error.
    const maybe = error as { name?: unknown; message?: unknown };
    if (typeof maybe.name === 'string') parts.push(maybe.name);
    if (typeof maybe.message === 'string') parts.push(maybe.message);
  }
  const haystack = parts.join(' ');
  return CHUNK_ERROR_PATTERNS.some((pattern) => haystack.includes(pattern));
}

function defaultReload(): void {
  window.location.reload();
}

/**
 * Reload once per session. Returns false if the reload was already spent, so
 * the caller can fall back to a visible retry.
 */
export function reloadOnceForChunkError(reload: () => void = defaultReload): boolean {
  let alreadyReloaded = false;
  try {
    alreadyReloaded = sessionStorage.getItem(RELOAD_FLAG_KEY) === '1';
  } catch {
    // sessionStorage can be unavailable in private mode.
  }
  if (alreadyReloaded) return false;
  try {
    sessionStorage.setItem(RELOAD_FLAG_KEY, '1');
  } catch {
    // Without the flag a reload could loop, so leave it to the visible retry.
    return false;
  }
  reload();
  return true;
}

/** Call after a successful load so a later failure gets its own reload. */
export function clearChunkReloadFlag(): void {
  try {
    sessionStorage.removeItem(RELOAD_FLAG_KEY);
  } catch {
    // Nothing to do if sessionStorage is unavailable.
  }
}

function isAssetLoadErrorEvent(event: Event): boolean {
  const target = event.target;
  if (target instanceof HTMLScriptElement) {
    return true;
  }
  if (target instanceof HTMLLinkElement) {
    return target.rel === 'modulepreload' || target.rel === 'stylesheet';
  }
  return false;
}

/**
 * Catch asset-load failures that escape React, such as a failed entry bundle
 * before mount or an uncaught dynamic-import rejection. Ordinary runtime
 * errors are ignored.
 */
export function installChunkLoadRecovery(): void {
  // Resource-load errors do not bubble, so listen in the capture phase.
  window.addEventListener(
    'error',
    (event) => {
      if (isAssetLoadErrorEvent(event)) {
        reloadOnceForChunkError();
      }
    },
    true,
  );
  window.addEventListener('unhandledrejection', (event) => {
    if (isChunkLoadError(event.reason)) {
      reloadOnceForChunkError();
    }
  });
}
