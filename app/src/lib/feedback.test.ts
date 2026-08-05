import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The module caches the switches after the first read, so every test imports a
 * fresh copy after arranging storage — exactly as `theme.test.ts` does, and for
 * the same reason.
 */
async function loadFeedback() {
  return import('./feedback');
}

/**
 * Node's experimental built-in localStorage shadows jsdom's here and resolves
 * to undefined (no --localstorage-file), so the tests provide a plain
 * in-memory Storage of their own. Real browsers are unaffected.
 */
function stubLocalStorage() {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
  });
  return store;
}

/** Storage that throws on every access, the way private mode can. */
function stubBrokenStorage() {
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw new Error('storage unavailable');
    },
    setItem: () => {
      throw new Error('storage unavailable');
    },
  });
}

beforeEach(() => {
  vi.resetModules();
  stubLocalStorage();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('reading the switches', () => {
  it('defaults all three on with nothing stored', async () => {
    const feedback = await loadFeedback();
    expect(feedback.readFeedbackPreferences()).toEqual({
      sounds: true,
      keyClicks: true,
      haptics: true,
    });
  });

  it('reads a stored off for each switch independently', async () => {
    window.localStorage.setItem('taxi:keyClicks', 'off');
    const feedback = await loadFeedback();
    expect(feedback.readFeedbackPreferences()).toEqual({
      sounds: true,
      keyClicks: false,
      haptics: true,
    });
  });

  // Only the exact string turns something off, so a corrupted key can never
  // silence the sound that stops him losing a fare.
  it('treats junk as on', async () => {
    window.localStorage.setItem('taxi:sounds', 'maybe');
    window.localStorage.setItem('taxi:haptics', '');
    const feedback = await loadFeedback();
    expect(feedback.readFeedbackPreferences().sounds).toBe(true);
    expect(feedback.readFeedbackPreferences().haptics).toBe(true);
  });

  it('survives storage being unavailable, with everything on', async () => {
    stubBrokenStorage();
    const feedback = await loadFeedback();
    expect(() => feedback.readFeedbackPreferences()).not.toThrow();
    expect(feedback.readFeedbackPreferences()).toEqual({
      sounds: true,
      keyClicks: true,
      haptics: true,
    });
  });

  it('returns the same object until a switch moves, so it is cheap per press', async () => {
    const feedback = await loadFeedback();
    const first = feedback.readFeedbackPreferences();
    expect(feedback.readFeedbackPreferences()).toBe(first);
    feedback.setFeedbackPreference('sounds', false);
    expect(feedback.readFeedbackPreferences()).not.toBe(first);
  });
});

describe('writing the switches', () => {
  it('persists a change and reads it back on the next launch', async () => {
    const feedback = await loadFeedback();
    feedback.setFeedbackPreference('sounds', false);
    expect(window.localStorage.getItem('taxi:sounds')).toBe('off');

    vi.resetModules();
    const rebooted = await loadFeedback();
    expect(rebooted.readFeedbackPreferences().sounds).toBe(false);
  });

  it('writes each switch to its own key', async () => {
    const feedback = await loadFeedback();
    feedback.setFeedbackPreference('keyClicks', false);
    feedback.setFeedbackPreference('haptics', false);
    expect(window.localStorage.getItem('taxi:keyClicks')).toBe('off');
    expect(window.localStorage.getItem('taxi:haptics')).toBe('off');
    expect(window.localStorage.getItem('taxi:sounds')).toBeNull();
  });

  it('turns a switch back on', async () => {
    window.localStorage.setItem('taxi:sounds', 'off');
    const feedback = await loadFeedback();
    feedback.setFeedbackPreference('sounds', true);
    expect(window.localStorage.getItem('taxi:sounds')).toBe('on');
    expect(feedback.readFeedbackPreferences().sounds).toBe(true);
  });

  it('still applies the change for the session when storage throws', async () => {
    stubBrokenStorage();
    const feedback = await loadFeedback();
    expect(() => feedback.setFeedbackPreference('sounds', false)).not.toThrow();
    expect(feedback.readFeedbackPreferences().sounds).toBe(false);
  });
});

describe('the keypad and engine seams', () => {
  it('reports haptics for the keypad', async () => {
    const feedback = await loadFeedback();
    expect(feedback.hapticsEnabled()).toBe(true);
    feedback.setFeedbackPreference('haptics', false);
    expect(feedback.hapticsEnabled()).toBe(false);
  });

  // The whole point of Phase 2: the engine stops guessing and reads these.
  it('hands the sound engine a live read at boot', async () => {
    const source = vi.fn();
    vi.doMock('./sfx', () => ({ setSoundPreferencesSource: source }));
    const feedback = await loadFeedback();
    feedback.initFeedback();

    expect(source).toHaveBeenCalledTimes(1);
    const read = source.mock.calls[0]?.[0] as () => { sounds: boolean };
    expect(read().sounds).toBe(true);
    feedback.setFeedbackPreference('sounds', false);
    expect(read().sounds).toBe(false);
    vi.doUnmock('./sfx');
  });
});
