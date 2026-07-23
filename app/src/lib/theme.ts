/**
 * The theme engine: one module owning the driver's Light/Dark/Auto choice
 * and, beside it, his accent colour — a preset name or a Custom hue.
 *
 * Light is the token source of truth in styles/index.css, so it is expressed
 * as the absence of the attribute; `data-theme="dark"` engages the dark token
 * override block (and its `color-scheme: dark`). The accent works the same
 * way: Taxi Amber is the absence of `data-accent` (the base tokens ARE the
 * amber family — the engine must never stamp `data-accent="amber"`, or the
 * shared derivation block would replace amber's exact literals), and each
 * preset name engages its token override pair. Custom additionally carries
 * two inline variables on <html> — `--hue` (0–360) and `--yb` (the yellow
 * boost) — that drive the stylesheet's OKLCH formula blocks. Preferences
 * persist in localStorage — device-local, instant at boot, working pre-auth
 * and offline (quick fares live in Firestore; the theme deliberately does
 * not, because the sign-in and splash screens need it before any user
 * exists). The hue keeps its own key so switching away from Custom and back
 * remembers his colour. The inline boot script in index.html reads the same
 * keys and stamps everything before first paint; `initTheme()` then takes
 * over — re-applying (a no-op when the boot script got it right), syncing
 * the browser theme-colour and following the OS live while the preference
 * is Auto.
 */
import { useSyncExternalStore } from 'react';

/** What the driver chose in Settings → Appearance. */
export type ThemePreference = 'light' | 'dark' | 'auto';

/** A theme as actually painted (auto has already been resolved away). */
export type AppliedTheme = 'light' | 'dark';

/** What the driver chose in Settings → Colour. */
export type AccentPreference = 'amber' | 'ocean' | 'violet' | 'rose' | 'graphite' | 'custom';

/** Also read by the no-flash boot script in index.html — keep them in step. */
export const THEME_STORAGE_KEY = 'taxi:theme';
export const ACCENT_STORAGE_KEY = 'taxi:accent';
export const HUE_STORAGE_KEY = 'taxi:hue';

/**
 * Where the Custom wheel starts before the driver ever drags it — the
 * approved mockup's opening position (a sky blue, distinct from every
 * preset, so Custom visibly IS custom the moment it engages).
 */
export const DEFAULT_HUE = 250;

const THEME_ATTRIBUTE = 'data-theme';
const ACCENT_ATTRIBUTE = 'data-accent';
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

function isAccent(value: unknown): value is AccentPreference {
  return (
    value === 'amber' ||
    value === 'ocean' ||
    value === 'violet' ||
    value === 'rose' ||
    value === 'graphite' ||
    value === 'custom'
  );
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

/** The stored accent; anything missing or unreadable means Taxi Amber. */
export function readStoredAccent(): AccentPreference {
  try {
    const stored = window.localStorage.getItem(ACCENT_STORAGE_KEY);
    return isAccent(stored) ? stored : 'amber';
  } catch {
    return 'amber';
  }
}

/** The stored Custom hue; anything missing or out of range means the default. */
export function readStoredHue(): number {
  try {
    const stored = window.localStorage.getItem(HUE_STORAGE_KEY);
    if (stored === null || stored.trim() === '') return DEFAULT_HUE;
    const hue = Number(stored);
    return Number.isFinite(hue) && hue >= 0 && hue <= 360 ? hue : DEFAULT_HUE;
  } catch {
    return DEFAULT_HUE;
  }
}

/** Slider values arrive trusted, but clamp so a stray value cannot escape 0–360. */
function normaliseHue(hue: number): number {
  return Number.isFinite(hue) ? Math.min(360, Math.max(0, hue)) : DEFAULT_HUE;
}

/**
 * The yellow boost: 0–1, a smooth bump peaking at hue 85° — exp(-(d/45)²) on
 * the circular hue distance. The amber family sits ~0.15 L higher than the
 * cool presets (yellow must stay light to stay yellow; darker = brown), so
 * near-yellow hues lift the OKLCH ladder toward amber's and cool hues use
 * the ladder Ocean/Violet/Rose share. Mirrored by the boot script.
 */
export function yellowBoost(hue: number): number {
  const away = Math.abs(hue - 85);
  const d = Math.min(away, 360 - away);
  return Math.exp(-((d / 45) ** 2));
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

/**
 * Applies an accent to the document root. Amber removes the attribute (the
 * base tokens are the amber family — stamping "amber" would swap its exact
 * hero/Add literals for the shared block's near-miss formulas); presets
 * stamp their name; Custom also carries the hue and boost as inline
 * variables feeding the stylesheet's OKLCH formulas. The theme-colour meta
 * never moves — backgrounds are accent-independent.
 */
export function applyAccent(accent: AccentPreference, hue: number): void {
  const root = document.documentElement;
  if (accent === 'amber') {
    root.removeAttribute(ACCENT_ATTRIBUTE);
  } else {
    root.setAttribute(ACCENT_ATTRIBUTE, accent);
  }
  if (accent === 'custom') {
    root.style.setProperty('--hue', String(hue));
    root.style.setProperty('--yb', yellowBoost(hue).toFixed(3));
  } else {
    root.style.removeProperty('--hue');
    root.style.removeProperty('--yb');
  }
}

// The preference is read lazily so importing the module has no side effects;
// the boot script has already painted the right theme by the time we run.
let preference: ThemePreference | null = null;
let accentChoice: AccentPreference | null = null;
let customHue: number | null = null;
const listeners = new Set<() => void>();
let fadeTimer: ReturnType<typeof setTimeout> | undefined;

function currentPreference(): ThemePreference {
  preference ??= readStoredPreference();
  return preference;
}

function currentAccent(): AccentPreference {
  accentChoice ??= readStoredAccent();
  return accentChoice;
}

function currentHue(): number {
  customHue ??= readStoredHue();
  return customHue;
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
 * Commits a new accent: persist, re-tint with the cross-fade, notify hooks.
 * A discrete tap on a swatch — melts, exactly like an Appearance switch.
 * Custom engages with the remembered hue.
 */
export function setAccentPreference(next: AccentPreference): void {
  if (next === currentAccent()) return;
  accentChoice = next;
  try {
    window.localStorage.setItem(ACCENT_STORAGE_KEY, next);
  } catch {
    // Storage unavailable: the accent still applies for this session.
  }
  crossFade();
  applyAccent(next, currentHue());
  listeners.forEach((notify) => notify());
}

/**
 * The slider's live path: re-tints under the finger with NO cross-fade (the
 * app itself is the preview — a fade would smear the drag) and no storage
 * write per frame. Call `commitCustomHue()` when the drag settles.
 */
export function previewCustomHue(hue: number): void {
  customHue = normaliseHue(hue);
  if (currentAccent() !== 'custom') {
    // Defensive: the panel only opens while Custom is active, but a preview
    // must never paint a family the stored choice would then contradict.
    accentChoice = 'custom';
    try {
      window.localStorage.setItem(ACCENT_STORAGE_KEY, 'custom');
    } catch {
      // Storage unavailable: the accent still applies for this session.
    }
  }
  applyAccent('custom', customHue);
  listeners.forEach((notify) => notify());
}

/** Persists the previewed hue once the drag settles (pointer up / change). */
export function commitCustomHue(): void {
  try {
    window.localStorage.setItem(HUE_STORAGE_KEY, String(currentHue()));
  } catch {
    // Storage unavailable: the hue still holds for this session.
  }
}

/**
 * Boot: apply the stored preferences (idempotent after index.html's
 * pre-paint stamp, and the moment the meta theme-colour syncs) and start
 * following the OS scheme so Auto re-themes live, mid-session, without a
 * reload. The accent composes with every theme: its dark token pairs key
 * off the same data-theme attribute this module owns.
 */
export function initTheme(): void {
  applyTheme(resolvePreference(currentPreference()));
  applyAccent(currentAccent(), currentHue());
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

/** The Settings sheet's view of the accent: current choice plus setter. */
export function useAccentPreference(): readonly [
  AccentPreference,
  (next: AccentPreference) => void,
] {
  const current = useSyncExternalStore(subscribe, currentAccent);
  return [current, setAccentPreference] as const;
}

/**
 * The hue panel's view of Custom: the current hue plus the live preview and
 * the settle-time commit (both module-stable, safe as effect dependencies).
 */
export function useCustomHue(): readonly [number, (hue: number) => void, () => void] {
  const current = useSyncExternalStore(subscribe, currentHue);
  return [current, previewCustomHue, commitCustomHue] as const;
}
