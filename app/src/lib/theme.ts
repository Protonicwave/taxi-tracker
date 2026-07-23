/**
 * The theme engine: one module owning the driver's Light/Dark/Auto choice.
 *
 * Light is the token source of truth in styles/index.css, so it is expressed
 * as the absence of the attribute; `data-theme="dark"` engages the dark token
 * override block (and its `color-scheme: dark`). The preference persists in
 * localStorage — device-local, instant at boot, working pre-auth and offline
 * (quick fares live in Firestore; the theme deliberately does not, because
 * the sign-in and splash screens need it before any user exists). The inline
 * boot script in index.html reads the same key and stamps the attribute
 * before first paint; `initTheme()` then takes over — re-applying (a no-op
 * when the boot script got it right), syncing the browser theme-colour and
 * following the OS live while the preference is Auto.
 */
import { useSyncExternalStore } from 'react';

/** What the driver chose in Settings → Appearance. */
export type ThemePreference = 'light' | 'dark' | 'auto';

/** A theme as actually painted (auto has already been resolved away). */
export type AppliedTheme = 'light' | 'dark';

/** Also read by the no-flash boot script in index.html — keep them in step. */
export const THEME_STORAGE_KEY = 'taxi:theme';

const THEME_ATTRIBUTE = 'data-theme';
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * The canvas colour each theme paints, for `<meta name="theme-color">` so the
 * browser/Android chrome matches the app. Mirrors `--color-bg` in
 * styles/index.css and the dark literal in index.html's boot script.
 */
const CANVAS_COLOUR: Record<AppliedTheme, string> = {
  light: '#e7e5e0',
  dark: '#0e0b07',
};

/** Held on <html> around a switch so every surface cross-fades (~380ms). */
const FADE_CLASS = 'theme-fade';
/** Slightly outlives the 380ms transition so nothing snaps at the tail. */
const FADE_MS = 450;

/** Media-query check guarded for jsdom, mirroring the app's other guards. */
function matches(query: string): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(query).matches
  );
}

function isPreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'auto';
}

/** The stored choice; anything missing or unreadable means the Light default. */
export function readStoredPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isPreference(stored) ? stored : 'light';
  } catch {
    // Storage unavailable (private mode): fall back to the default.
    return 'light';
  }
}

/** Resolves Auto against the OS scheme; explicit choices pass through. */
export function resolvePreference(preference: ThemePreference): AppliedTheme {
  if (preference === 'auto') return matches(DARK_SCHEME_QUERY) ? 'dark' : 'light';
  return preference;
}

/** Applies a resolved theme to the document root and the browser chrome. */
export function applyTheme(theme: AppliedTheme): void {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.setAttribute(THEME_ATTRIBUTE, 'dark');
  } else {
    root.removeAttribute(THEME_ATTRIBUTE);
  }
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', CANVAS_COLOUR[theme]);
}

// The preference is read lazily so importing the module has no side effects;
// the boot script has already painted the right theme by the time we run.
let preference: ThemePreference | null = null;
const listeners = new Set<() => void>();
let fadeTimer: ReturnType<typeof setTimeout> | undefined;

function currentPreference(): ThemePreference {
  preference ??= readStoredPreference();
  return preference;
}

/**
 * Eases the whole app between themes (~380ms on colours, borders and shadows
 * via the .theme-fade rules in styles/index.css). Reduced motion never gets
 * the class, so the switch lands instantly.
 */
function crossFade(): void {
  if (matches(REDUCED_MOTION_QUERY)) return;
  const root = document.documentElement;
  root.classList.add(FADE_CLASS);
  clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => root.classList.remove(FADE_CLASS), FADE_MS);
}

/** Re-resolves and repaints, cross-fading only when the paint really changes. */
function repaint(): void {
  const next = resolvePreference(currentPreference());
  const painted: AppliedTheme =
    document.documentElement.getAttribute(THEME_ATTRIBUTE) === 'dark' ? 'dark' : 'light';
  if (next !== painted) crossFade();
  applyTheme(next);
}

/** Commits a new choice: persist, repaint with the cross-fade, notify hooks. */
export function setThemePreference(next: ThemePreference): void {
  if (next === currentPreference()) return;
  preference = next;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Storage unavailable: the theme still applies for this session.
  }
  repaint();
  listeners.forEach((notify) => notify());
}

/**
 * Boot: apply the stored preference (idempotent after index.html's pre-paint
 * stamp, and the moment the meta theme-colour syncs) and start following the
 * OS scheme so Auto re-themes live, mid-session, without a reload.
 */
export function initTheme(): void {
  applyTheme(resolvePreference(currentPreference()));
  if (typeof window.matchMedia === 'function') {
    window.matchMedia(DARK_SCHEME_QUERY).addEventListener('change', () => {
      if (currentPreference() === 'auto') repaint();
    });
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The Settings sheet's view of the choice: current preference plus setter. */
export function useThemePreference(): readonly [
  ThemePreference,
  (next: ThemePreference) => void,
] {
  const current = useSyncExternalStore(subscribe, currentPreference);
  return [current, setThemePreference] as const;
}
