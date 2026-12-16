/**
 * Theme and accent preferences. Light and Taxi Amber are expressed as the
 * absence of `data-theme` and `data-accent`, because the base tokens in
 * styles/index.css are light and amber. Never stamp `data-accent="amber"`: the
 * shared derivation block would replace amber's exact literals. Custom also
 * sets `--hue` and `--yb` inline on <html> for the OKLCH formulas.
 *
 * Stored in localStorage rather than Firestore because the sign-in and splash
 * screens need the theme before any user exists. The boot script in
 * index.html reads the same keys and paints before first paint.
 */
import { useSyncExternalStore } from 'react';

export type ThemePreference = 'light' | 'dark' | 'auto';

/** Auto resolved to a concrete theme. */
export type AppliedTheme = 'light' | 'dark';

export type AccentPreference = 'amber' | 'ocean' | 'violet' | 'rose' | 'graphite' | 'custom';

/** Also read by the boot script in index.html; keep them in step. */
export const THEME_STORAGE_KEY = 'taxi:theme';
export const ACCENT_STORAGE_KEY = 'taxi:accent';
export const HUE_STORAGE_KEY = 'taxi:hue';

/** Custom's starting hue, a sky blue distinct from every preset. */
export const DEFAULT_HUE = 250;

const THEME_ATTRIBUTE = 'data-theme';
const ACCENT_ATTRIBUTE = 'data-accent';
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * For `<meta name="theme-color">`. Mirrors `--color-bg` in styles/index.css
 * and the dark literal in index.html's boot script.
 */
const CANVAS_COLOUR: Record<AppliedTheme, string> = {
  light: '#e7e5e0',
  dark: '#0e0b07',
};

/** Held on <html> during a switch so every surface cross-fades. */
const FADE_CLASS = 'theme-fade';
/** Slightly outlives the 380 ms transition so nothing snaps at the end. */
const FADE_MS = 450;

/** Guarded for jsdom. */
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

/** Missing or unreadable means Light. */
export function readStoredPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isPreference(stored) ? stored : 'light';
  } catch {
    // Storage unavailable, for example in private mode.
    return 'light';
  }
}

/** Missing or unreadable means Taxi Amber. */
export function readStoredAccent(): AccentPreference {
  try {
    const stored = window.localStorage.getItem(ACCENT_STORAGE_KEY);
    return isAccent(stored) ? stored : 'amber';
  } catch {
    return 'amber';
  }
}

/** Missing or out of range means the default. */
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

/** Clamps so a stray value cannot escape 0 to 360. */
function normaliseHue(hue: number): number {
  return Number.isFinite(hue) ? Math.min(360, Math.max(0, hue)) : DEFAULT_HUE;
}

/**
 * 0 to 1, peaking at hue 85 as exp(-(d/45)^2) on circular hue distance.
 * Yellow must stay light to stay yellow, so near-yellow hues lift the OKLCH
 * ladder towards amber's, which sits about 0.15 L above the cool presets.
 * Mirrored by the boot script.
 */
export function yellowBoost(hue: number): number {
  const away = Math.abs(hue - 85);
  const d = Math.min(away, 360 - away);
  return Math.exp(-((d / 45) ** 2));
}

export function resolvePreference(preference: ThemePreference): AppliedTheme {
  if (preference === 'auto') return matches(DARK_SCHEME_QUERY) ? 'dark' : 'light';
  return preference;
}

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
 * Amber removes the attribute rather than stamping it (see the module note).
 * The theme-colour meta does not change because backgrounds are
 * accent-independent.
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

// Read lazily so importing the module has no side effects.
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
 * Uses the .theme-fade rules in styles/index.css. Reduced motion never gets
 * the class.
 */
function crossFade(): void {
  if (matches(REDUCED_MOTION_QUERY)) return;
  const root = document.documentElement;
  root.classList.add(FADE_CLASS);
  clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => root.classList.remove(FADE_CLASS), FADE_MS);
}

/** Cross-fades only when the painted theme actually changes. */
function repaint(): void {
  const next = resolvePreference(currentPreference());
  const painted: AppliedTheme =
    document.documentElement.getAttribute(THEME_ATTRIBUTE) === 'dark' ? 'dark' : 'light';
  if (next !== painted) crossFade();
  applyTheme(next);
}

export function setThemePreference(next: ThemePreference): void {
  if (next === currentPreference()) return;
  preference = next;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // The theme still applies for this session.
  }
  repaint();
  listeners.forEach((notify) => notify());
}

export function setAccentPreference(next: AccentPreference): void {
  if (next === currentAccent()) return;
  accentChoice = next;
  try {
    window.localStorage.setItem(ACCENT_STORAGE_KEY, next);
  } catch {
    // The accent still applies for this session.
  }
  crossFade();
  applyAccent(next, currentHue());
  listeners.forEach((notify) => notify());
}

/**
 * Re-tints during a drag with no cross-fade, which would smear it, and no
 * storage write per frame. Call `commitCustomHue()` when the drag settles.
 */
export function previewCustomHue(hue: number): void {
  customHue = normaliseHue(hue);
  if (currentAccent() !== 'custom') {
    // The panel only opens on Custom, but a preview must never paint a
    // family the stored choice would contradict.
    accentChoice = 'custom';
    try {
      window.localStorage.setItem(ACCENT_STORAGE_KEY, 'custom');
    } catch {
    // The accent still applies for this session.
    }
  }
  applyAccent('custom', customHue);
  listeners.forEach((notify) => notify());
}

export function commitCustomHue(): void {
  try {
    window.localStorage.setItem(HUE_STORAGE_KEY, String(currentHue()));
  } catch {
    // The hue still holds for this session.
  }
}

/**
 * Re-applies the stored preferences, syncs the theme-colour meta and follows
 * the OS scheme so Auto updates without a reload.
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

export function useThemePreference(): readonly [
  ThemePreference,
  (next: ThemePreference) => void,
] {
  const current = useSyncExternalStore(subscribe, currentPreference);
  return [current, setThemePreference] as const;
}

export function useAccentPreference(): readonly [
  AccentPreference,
  (next: AccentPreference) => void,
] {
  const current = useSyncExternalStore(subscribe, currentAccent);
  return [current, setAccentPreference] as const;
}

/** The preview and commit functions are module-stable. */
export function useCustomHue(): readonly [number, (hue: number) => void, () => void] {
  const current = useSyncExternalStore(subscribe, currentHue);
  return [current, previewCustomHue, commitCustomHue] as const;
}
