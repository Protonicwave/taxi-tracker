/**
 * Shared recovery logic for failed asset loads — the single source of truth for
 * both the React error boundary and the pre-React global guard in `main.tsx`, so
 * the two can never disagree or double-reload. A failed dynamic import (a
 * code-split chunk that a deploy has removed from cache and server, or a
 * transient network blip) is recoverable by a fresh page load: this module
 * detects such failures and performs one guarded, invisible reload per session.
 */

/**
 * sessionStorage key marking that this session has already spent its one-shot
 * recovery reload. Session-scoped so a genuinely broken build cannot reload-loop,
 * yet a fresh launch (new session) starts clean.
 */
const RELOAD_FLAG_KEY = 'taxi-tracker:chunk-reloaded';

/**
 * Substrings that identify a chunk / dynamic-import load failure across browsers:
 * Chrome/Node ('Failed to fetch dynamically imported module'), Firefox ('error
 * loading dynamically imported module'), Safari ('Importing a module script
 * failed'), and the classic webpack/Vite 'ChunkLoadError' name.
 */
const CHUNK_ERROR_PATTERNS = [
  'ChunkLoadError',
  'Failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'Importing a module script failed',
];

/** True when the given value looks like a chunk / dynamic-import load failure. */
export function isChunkLoadError(error: unknown): boolean {
  const parts: string[] = [];
  if (error instanceof Error) {
    parts.push(error.name, error.message);
  } else if (typeof error === 'string') {
    parts.push(error);
  } else if (error !== null && typeof error === 'object') {
    // A few browsers surface a plain object with name/message rather than an Error.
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
 * Reload the page once per session to recover from a chunk-load failure, guarded
 * by a sessionStorage flag so a still-broken app cannot loop. Returns true if it
 * triggered a reload, false if the one shot was already spent (so the caller can
 * fall back to a visible retry). `reload` is injectable for testing.
 */
export function reloadOnceForChunkError(reload: () => void = defaultReload): boolean {
  let alreadyReloaded = false;
  try {
    alreadyReloaded = sessionStorage.getItem(RELOAD_FLAG_KEY) === '1';
  } catch {
    // sessionStorage can be unavailable (private mode); treat as not-yet-reloaded.
  }
  if (alreadyReloaded) return false;
  try {
    sessionStorage.setItem(RELOAD_FLAG_KEY, '1');
  } catch {
    // If the flag cannot be persisted we cannot guard against a loop, so we must
    // not reload — let the visible retry fallback take over instead.
    return false;
  }
  reload();
  return true;
}

/**
 * Clear the one-shot flag once the app has loaded successfully, so a later update
 * failure in the same session can recover with its own single reload.
 */
export function clearChunkReloadFlag(): void {
  try {
    sessionStorage.removeItem(RELOAD_FLAG_KEY);
  } catch {
    // Nothing to do if sessionStorage is unavailable.
  }
}

/** True for a resource-load `error` event from a script or module preload/stylesheet. */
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
 * Recover from asset-load failures that escape React entirely — a failed entry
 * bundle or module preload that would blank the page before React can mount, or a
 * rejected dynamic import that no boundary caught. Registers two narrow window
 * listeners that trigger the same one-shot reload as the error boundary, and
 * deliberately ignores ordinary runtime errors and rejections.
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
