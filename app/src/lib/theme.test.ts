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
  root().removeAttribute('data-accent');
  root().style.removeProperty('--hue');
  root().style.removeProperty('--yb');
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

describe('accent resolution and boot', () => {
  it('defaults to amber (no attribute, no vars) with nothing stored', async () => {
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();
    expect(root()).not.toHaveAttribute('data-accent');
    expect(root().style.getPropertyValue('--hue')).toBe('');
    expect(root().style.getPropertyValue('--yb')).toBe('');
  });

  it('applies a stored preset at boot', async () => {
    window.localStorage.setItem('taxi:accent', 'ocean');
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();
    expect(root()).toHaveAttribute('data-accent', 'ocean');
    // Presets carry no inline vars — those are Custom's alone.
    expect(root().style.getPropertyValue('--hue')).toBe('');
  });

  it('never stamps data-accent="amber" — amber is the absence', async () => {
    window.localStorage.setItem('taxi:accent', 'amber');
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();
    expect(root()).not.toHaveAttribute('data-accent');
  });

  it('treats an unrecognised stored accent as amber', async () => {
    window.localStorage.setItem('taxi:accent', 'chartreuse');
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();
    expect(root()).not.toHaveAttribute('data-accent');
  });

  it('applies stored custom with its hue and boost at boot', async () => {
    window.localStorage.setItem('taxi:accent', 'custom');
    window.localStorage.setItem('taxi:hue', '40');
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();
    expect(root()).toHaveAttribute('data-accent', 'custom');
    expect(root().style.getPropertyValue('--hue')).toBe('40');
    // 45° from the 85° peak: exp(-1) = 0.368.
    expect(root().style.getPropertyValue('--yb')).toBe('0.368');
  });

  it('falls back to the default hue on garbage or out-of-range values', async () => {
    stubMatchMedia();
    for (const bad of ['not-a-number', '400', '-20', '']) {
      vi.resetModules();
      window.localStorage.setItem('taxi:accent', 'custom');
      window.localStorage.setItem('taxi:hue', bad);
      const theme = await loadTheme();
      theme.initTheme();
      expect(root().style.getPropertyValue('--hue'), `hue ${JSON.stringify(bad)}`).toBe('250');
    }
  });

  it('composes with the dark theme: both attributes together', async () => {
    window.localStorage.setItem('taxi:theme', 'dark');
    window.localStorage.setItem('taxi:accent', 'violet');
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(root()).toHaveAttribute('data-accent', 'violet');
  });

  it('keeps the accent through theme switches and live OS flips', async () => {
    window.localStorage.setItem('taxi:theme', 'auto');
    window.localStorage.setItem('taxi:accent', 'rose');
    const media = stubMatchMedia({ dark: false });
    const theme = await loadTheme();
    theme.initTheme();

    media.flipScheme(true);
    expect(root()).toHaveAttribute('data-theme', 'dark');
    expect(root()).toHaveAttribute('data-accent', 'rose');

    theme.setThemePreference('light');
    expect(root()).not.toHaveAttribute('data-theme');
    expect(root()).toHaveAttribute('data-accent', 'rose');
  });
});

describe('setAccentPreference', () => {
  it('applies at once and persists across a fresh boot', async () => {
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();

    theme.setAccentPreference('graphite');
    expect(root()).toHaveAttribute('data-accent', 'graphite');
    expect(window.localStorage.getItem('taxi:accent')).toBe('graphite');

    // A whole new session (fresh module, same device) boots straight to it.
    vi.resetModules();
    root().removeAttribute('data-accent');
    const rebooted = await loadTheme();
    rebooted.initTheme();
    expect(root()).toHaveAttribute('data-accent', 'graphite');
  });

  it('returning to amber removes the attribute', async () => {
    window.localStorage.setItem('taxi:accent', 'ocean');
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();

    theme.setAccentPreference('amber');
    expect(root()).not.toHaveAttribute('data-accent');
    expect(window.localStorage.getItem('taxi:accent')).toBe('amber');
  });

  it('cross-fades a discrete switch, dropping the class after the fade', async () => {
    vi.useFakeTimers();
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();

    theme.setAccentPreference('ocean');
    expect(root().classList.contains('theme-fade')).toBe(true);

    vi.advanceTimersByTime(450);
    expect(root().classList.contains('theme-fade')).toBe(false);
    expect(root()).toHaveAttribute('data-accent', 'ocean');
  });

  it('never adds the fade class under reduced motion', async () => {
    vi.useFakeTimers();
    stubMatchMedia({ reduce: true });
    const theme = await loadTheme();
    theme.initTheme();

    theme.setAccentPreference('ocean');
    expect(root().classList.contains('theme-fade')).toBe(false);
    expect(root()).toHaveAttribute('data-accent', 'ocean');
  });

  it('engages custom with the remembered hue', async () => {
    window.localStorage.setItem('taxi:hue', '175');
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();

    theme.setAccentPreference('custom');
    expect(root()).toHaveAttribute('data-accent', 'custom');
    expect(root().style.getPropertyValue('--hue')).toBe('175');
  });
});

describe('custom hue: preview and commit', () => {
  it('previews live — vars stamped, no fade, nothing persisted', async () => {
    vi.useFakeTimers();
    window.localStorage.setItem('taxi:accent', 'custom');
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();

    theme.previewCustomHue(300);
    expect(root().style.getPropertyValue('--hue')).toBe('300');
    expect(root().classList.contains('theme-fade')).toBe(false);
    expect(window.localStorage.getItem('taxi:hue')).toBeNull();
  });

  it('commits the previewed hue on settle', async () => {
    window.localStorage.setItem('taxi:accent', 'custom');
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();

    theme.previewCustomHue(300);
    theme.commitCustomHue();
    expect(window.localStorage.getItem('taxi:hue')).toBe('300');
  });

  it('remembers the hue when switching away from custom and back', async () => {
    window.localStorage.setItem('taxi:accent', 'custom');
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();

    theme.previewCustomHue(310);
    theme.commitCustomHue();
    theme.setAccentPreference('ocean');
    expect(root().style.getPropertyValue('--hue')).toBe('');

    theme.setAccentPreference('custom');
    expect(root().style.getPropertyValue('--hue')).toBe('310');

    // And across a full restart.
    vi.resetModules();
    root().removeAttribute('data-accent');
    root().style.removeProperty('--hue');
    const rebooted = await loadTheme();
    rebooted.initTheme();
    expect(root().style.getPropertyValue('--hue')).toBe('310');
  });

  it('clamps a stray hue into 0–360', async () => {
    window.localStorage.setItem('taxi:accent', 'custom');
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();

    theme.previewCustomHue(450);
    expect(root().style.getPropertyValue('--hue')).toBe('360');
    theme.previewCustomHue(-10);
    expect(root().style.getPropertyValue('--hue')).toBe('0');
  });

  it('computes the yellow boost as a circular bump around 85°', async () => {
    const theme = await loadTheme();
    // At the peak, full boost; 45° away, exp(-1); the far side of the wheel
    // measures the short way round (355° is 90° from 85°, not 270°).
    expect(theme.yellowBoost(85)).toBe(1);
    expect(theme.yellowBoost(40)).toBeCloseTo(Math.exp(-1), 6);
    expect(theme.yellowBoost(130)).toBeCloseTo(Math.exp(-1), 6);
    expect(theme.yellowBoost(355)).toBeCloseTo(Math.exp(-4), 6);
    expect(theme.yellowBoost(250)).toBeLessThan(0.001);
  });

  it('stamps the boost alongside the hue', async () => {
    window.localStorage.setItem('taxi:accent', 'custom');
    stubMatchMedia();
    const theme = await loadTheme();
    theme.initTheme();

    theme.previewCustomHue(85);
    expect(root().style.getPropertyValue('--yb')).toBe('1.000');
    theme.previewCustomHue(355);
    expect(root().style.getPropertyValue('--yb')).toBe('0.018');
  });
});
