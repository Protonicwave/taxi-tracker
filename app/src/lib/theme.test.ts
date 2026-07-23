import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The engine holds module state (the cached preference, the fade timer), so
 * every test imports a fresh copy after arranging storage and media queries.
 */
async function loadTheme() {
  return import('./theme');
}

type MediaListener = (event: { matches: boolean }) => void;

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
}

/**
 * Controllable matchMedia stub: answers the colour-scheme and reduced-motion
 * queries independently, and lets a test flip the OS scheme mid-session,
 * firing the change listeners the way a real phone would.
 */
function stubMatchMedia({ dark = false, reduce = false } = {}) {
  const schemeListeners = new Set<MediaListener>();
  const state = { dark, reduce };
  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    get matches() {
      return query.includes('prefers-color-scheme') ? state.dark : state.reduce;
    },
    addEventListener: (_type: 'change', listener: MediaListener) => {
      if (query.includes('prefers-color-scheme')) schemeListeners.add(listener);
    },
    removeEventListener: (_type: 'change', listener: MediaListener) => {
      schemeListeners.delete(listener);
    },
  }));
  return {
    flipScheme(nextDark: boolean) {
      state.dark = nextDark;
      schemeListeners.forEach((listener) => listener({ matches: nextDark }));
    },
  };
}

function root() {
  return document.documentElement;
}

function themeColourMeta(): HTMLMetaElement {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta === null) throw new Error('theme-color meta missing from the test document');
  return meta;
}

beforeEach(() => {
  vi.resetModules();
  stubLocalStorage();
  root().removeAttribute('data-theme');
  root().classList.remove('theme-fade');
  // The document ships a light theme-color meta, as index.html does.
  document.querySelector('meta[name="theme-color"]')?.remove();
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.content = '#e7e5e0';
  document.head.appendChild(meta);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('theme resolution and boot', () => {
  it('defaults to light with nothing stored', async () => {
    stubMatchMedia({ dark: true });
    const theme = await loadTheme();
    theme.initTheme();
    expect(root()).not.toHaveAttribute('data-theme');
    expect(themeColourMeta().content).toBe('#e7e5e0');
  });

  it('applies a stored dark choice at boot', async () => {
    window.localStorage.setItem('taxi:theme', 'dark');
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(themeColourMeta().content).toBe('#0e0b07');
  });

  it('treats an unrecognised stored value as the light default', async () => {
    window.localStorage.setItem('taxi:theme', 'sepia');
    stubMatchMedia({ dark: true });
    const theme = await loadTheme();
    theme.initTheme();
    expect(root()).not.toHaveAttribute('data-theme');
  });

  it('resolves auto against the OS scheme', async () => {
    window.localStorage.setItem('taxi:theme', 'auto');
    stubMatchMedia({ dark: false });
    const theme = await loadTheme();
    theme.initTheme();
    expect(root()).not.toHaveAttribute('data-theme');
  });

  it('resolves auto to dark on a dark OS', async () => {
    window.localStorage.setItem('taxi:theme', 'auto');
    stubMatchMedia({ dark: true });
    const theme = await loadTheme();
    theme.initTheme();
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(themeColourMeta().content).toBe('#0e0b07');
  });

  it('re-themes live when the OS flips while the preference is auto', async () => {
    window.localStorage.setItem('taxi:theme', 'auto');
    const media = stubMatchMedia({ dark: false });
    const theme = await loadTheme();
    theme.initTheme();
    expect(root()).not.toHaveAttribute('data-theme');

    media.flipScheme(true);
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(themeColourMeta().content).toBe('#0e0b07');

    media.flipScheme(false);
    expect(root()).not.toHaveAttribute('data-theme');
    expect(themeColourMeta().content).toBe('#e7e5e0');
  });

  it('ignores OS flips while an explicit choice holds', async () => {
    window.localStorage.setItem('taxi:theme', 'light');
    const media = stubMatchMedia({ dark: false });
    const theme = await loadTheme();
    theme.initTheme();

    media.flipScheme(true);
    expect(root()).not.toHaveAttribute('data-theme');
  });
});

describe('setThemePreference', () => {
  it('applies at once and persists across a fresh boot', async () => {
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();

    theme.setThemePreference('dark');
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(themeColourMeta().content).toBe('#0e0b07');
    expect(window.localStorage.getItem('taxi:theme')).toBe('dark');

    // A whole new session (fresh module, same device) boots straight to dark.
    vi.resetModules();
    root().removeAttribute('data-theme');
    const rebooted = await loadTheme();
    rebooted.initTheme();
    expect(root()).toHaveAttribute('data-theme', 'dark');
  });

  it('cross-fades the switch, dropping the class after the fade', async () => {
    vi.useFakeTimers();
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();

    theme.setThemePreference('dark');
    expect(root().classList.contains('theme-fade')).toBe(true);

    vi.advanceTimersByTime(450);
    expect(root().classList.contains('theme-fade')).toBe(false);
    expect(root()).toHaveAttribute('data-theme', 'dark');
  });

  it('never adds the fade class under reduced motion', async () => {
    vi.useFakeTimers();
    stubMatchMedia({ reduce: true });
    const theme = await loadTheme();
    theme.initTheme();

    theme.setThemePreference('dark');
    expect(root().classList.contains('theme-fade')).toBe(false);
    // The switch itself still lands instantly.
    expect(root()).toHaveAttribute('data-theme', 'dark');
  });

  it('skips the fade when the painted theme does not change', async () => {
    vi.useFakeTimers();
    stubMatchMedia({ dark: false });
    const theme = await loadTheme();
    theme.initTheme();

    // Light → auto on a light OS: same paint, nothing to fade.
    theme.setThemePreference('auto');
    expect(root().classList.contains('theme-fade')).toBe(false);
    expect(root()).not.toHaveAttribute('data-theme');
    expect(window.localStorage.getItem('taxi:theme')).toBe('auto');
  });
});
