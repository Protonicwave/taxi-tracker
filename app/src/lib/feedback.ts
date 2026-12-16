/**
 * Sound, key-click and haptics switches. They are per device, in
 * `localStorage`, so they work before sign-in and offline. All default on.
 *
 * The cached snapshot is read on every key press by `sfx.ts` and must stay
 * stable by identity for `useSyncExternalStore`.
 *
 * iOS Safari has no `navigator.vibrate`, so nothing may depend on haptics.
 */
import { useSyncExternalStore } from 'react';
import { setSoundPreferencesSource } from './sfx';

/** Every device-local preference in the app shares the `taxi:` prefix. */
export const SOUNDS_STORAGE_KEY = 'taxi:sounds';
export const KEY_CLICKS_STORAGE_KEY = 'taxi:keyClicks';
export const HAPTICS_STORAGE_KEY = 'taxi:haptics';

/**
 * `sounds` silences everything, the failure sound included. `keyClicks`
 * governs only the key tick and its backspace variant.
 */
export interface FeedbackPreferences {
  sounds: boolean;
  keyClicks: boolean;
  haptics: boolean;
}

export type FeedbackSwitch = keyof FeedbackPreferences;

const STORAGE_KEYS: Record<FeedbackSwitch, string> = {
  sounds: SOUNDS_STORAGE_KEY,
  keyClicks: KEY_CLICKS_STORAGE_KEY,
  haptics: HAPTICS_STORAGE_KEY,
};

/** Stored as words rather than "true"/"false", so the keys read in devtools. */
const ON = 'on';
const OFF = 'off';

/**
 * Only the exact string `off` means off, so a missing or corrupt value falls
 * back to the default rather than silencing the failure sound.
 */
function readSwitch(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== OFF;
  } catch {
    // Storage unavailable (private mode): everything is on for this session.
    return true;
  }
}

// Read lazily, so importing this module has no side effects.
let cache: FeedbackPreferences | null = null;
const listeners = new Set<() => void>();

/** Stable by identity until a switch changes. */
export function readFeedbackPreferences(): FeedbackPreferences {
  cache ??= {
    sounds: readSwitch(SOUNDS_STORAGE_KEY),
    keyClicks: readSwitch(KEY_CLICKS_STORAGE_KEY),
    haptics: readSwitch(HAPTICS_STORAGE_KEY),
  };
  return cache;
}

export function setFeedbackPreference(name: FeedbackSwitch, value: boolean): void {
  const current = readFeedbackPreferences();
  if (current[name] === value) return;
  cache = { ...current, [name]: value };
  try {
    window.localStorage.setItem(STORAGE_KEYS[name], value ? ON : OFF);
  } catch {
    // Storage unavailable: the switch still holds for this session.
  }
  listeners.forEach((notify) => notify());
}

/**
 * A plain function rather than a hook, so the memoised keypad does not
 * re-render when a switch changes.
 */
export function hapticsEnabled(): boolean {
  return readFeedbackPreferences().haptics;
}

/**
 * Called once from `main.tsx`. Until it runs the sound engine treats every
 * switch as on.
 */
export function initFeedback(): void {
  setSoundPreferencesSource(readFeedbackPreferences);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useFeedbackPreferences(): readonly [
  FeedbackPreferences,
  (name: FeedbackSwitch, value: boolean) => void,
] {
  const current = useSyncExternalStore(subscribe, readFeedbackPreferences);
  return [current, setFeedbackPreference] as const;
}
