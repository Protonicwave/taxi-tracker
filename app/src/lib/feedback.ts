/**
 * The three feedback switches: whether the app makes a noise at all, whether
 * the keys tick under the thumb, and whether the keypad buzzes.
 *
 * Device local, in `localStorage`, exactly like the theme and the last payment
 * method — this is a property of the phone in the cradle, not of the account.
 * A passenger in the back is a reason to silence *this* phone for ten minutes,
 * and it must work before sign-in, offline, and without a write.
 *
 * All three default **on**. He asked for the sounds, so they should work the
 * first time he presses a key, and every one of them is one tap from off.
 *
 * This module is also where the sound engine's preference seam gets filled:
 * `initFeedback()` hands `sfx.ts` a cheap synchronous read, so the engine never
 * learns where the booleans live. The read runs on every press, hence the
 * cache — the first call touches storage, every later one returns the same
 * object until a switch actually moves (which is also what keeps it valid as a
 * `useSyncExternalStore` snapshot).
 *
 * `haptics` is honest rather than useful on the driver's own phone: Safari on
 * iOS does not support `navigator.vibrate` at all, so there the switch governs
 * something that was already doing nothing. It is kept because it costs
 * nothing, because the truth is that the keypad has been vibrating since long
 * before this feature and he had no way to stop it, and because the app is
 * installable elsewhere. Nothing in the app may depend on haptics working.
 */
import { useSyncExternalStore } from 'react';
import { setSoundPreferencesSource } from './sfx';

/** Keep the `taxi:` prefix — every device-local preference in the app shares it. */
export const SOUNDS_STORAGE_KEY = 'taxi:sounds';
export const KEY_CLICKS_STORAGE_KEY = 'taxi:keyClicks';
export const HAPTICS_STORAGE_KEY = 'taxi:haptics';

/**
 * `sounds` is the master: off means off, including for the failure sound, with
 * no "but this one matters" exception anywhere. `keyClicks` governs only the
 * tick and the backspace variant, because the tick is the taste call and the
 * one most likely to come back as "turn that off". `haptics` gates the
 * keypad's existing vibrate.
 */
export interface FeedbackPreferences {
  sounds: boolean;
  keyClicks: boolean;
  haptics: boolean;
}

/** Which switch a caller is moving. */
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
 * Deliberately asymmetric: only the exact string `off` turns something off.
 * Missing, junk, or a value from some future version therefore all mean on,
 * which is the default and the safe way to be wrong — a driver who has never
 * touched Settings gets the feature, and a corrupted key never silences the
 * one sound that stops him losing a fare.
 */
function readSwitch(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== OFF;
  } catch {
    // Storage unavailable (private mode): everything is on for this session.
    return true;
  }
}

// Read lazily, so importing this module has no side effects and boot does not
// pay for storage it may not need.
let cache: FeedbackPreferences | null = null;
const listeners = new Set<() => void>();

/**
 * The current switches. Cheap after the first call, and stable by identity
 * until one of them moves — both the sound engine (every press) and
 * `useSyncExternalStore` (every render) depend on that.
 */
export function readFeedbackPreferences(): FeedbackPreferences {
  cache ??= {
    sounds: readSwitch(SOUNDS_STORAGE_KEY),
    keyClicks: readSwitch(KEY_CLICKS_STORAGE_KEY),
    haptics: readSwitch(HAPTICS_STORAGE_KEY),
  };
  return cache;
}

/** Commits one switch: persist, replace the cached snapshot, notify hooks. */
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
 * The keypad's view, read straight out of `press()` on the pointer-down path.
 * A plain function rather than a hook on purpose: the pad is `memo`ed against
 * the amount changing under it, and a switch nobody touches during a shift has
 * no business being able to re-render twelve keys.
 */
export function hapticsEnabled(): boolean {
  return readFeedbackPreferences().haptics;
}

/**
 * Boot: hand the sound engine its preference source. Called once from
 * `main.tsx` beside `initTheme()`. Until this runs the engine defaults
 * everything to on, so calling it late costs a sound the driver switched off,
 * not a crash.
 */
export function initFeedback(): void {
  setSoundPreferencesSource(readFeedbackPreferences);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The Settings sheet's view: the three switches plus the setter. */
export function useFeedbackPreferences(): readonly [
  FeedbackPreferences,
  (name: FeedbackSwitch, value: boolean) => void,
] {
  const current = useSyncExternalStore(subscribe, readFeedbackPreferences);
  return [current, setFeedbackPreference] as const;
}
