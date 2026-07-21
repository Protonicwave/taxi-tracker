import { createElement, type ReactNode } from 'react';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RevealProvider } from './RevealProvider';
import { useCountUp, type CountUpIntro } from './useCountUp';

// The reveal runs well past its 1050ms; step past that to land on the target.
const PAST_END_MS = 3000;

// A controllable requestAnimationFrame: callbacks queue here and only run when
// `advance(dt)` flushes them with the current timestamp. jsdom does not drive
// rAF on its own, so this is how we step the count-up frame by frame. The very
// first flushed frame only sets the animation's start time (progress 0), so
// tests prime it with `advance(0)` before stepping to a mid point.
let now = 0;
let pending: FrameRequestCallback[] = [];

function advance(dt: number): void {
  now += dt;
  const batch = pending;
  pending = [];
  act(() => {
    for (const cb of batch) cb(now);
  });
}

/** Prime the first frame, then jump past the end so the value settles. */
function settle(): void {
  advance(0);
  advance(PAST_END_MS);
}

// Latest value the probe rendered, so a test reads the hook without a ref.
let latest = 0;

function Probe({ target, intro }: { target: number; intro?: CountUpIntro | undefined }) {
  latest = useCountUp(target, intro);
  return null;
}

/** Mount a probe that shares one reveal store, with a toggle to simulate a
 *  tab remount (the child unmounts while the provider — and its guard — stay). */
function Harness({
  mounted,
  target,
  intro,
}: {
  mounted: boolean;
  target: number;
  intro?: CountUpIntro | undefined;
}): ReactNode {
  return createElement(
    RevealProvider,
    null,
    mounted ? createElement(Probe, { target, intro }) : null,
  );
}

beforeEach(() => {
  now = 0;
  pending = [];
  latest = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => pending.push(cb));
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useCountUp intro reveal', () => {
  it('plays once from 0 with the reveal timing when first enabled', () => {
    const total = 128.5;
    const intro = { key: 'k', enabled: true };
    render(createElement(Harness, { mounted: true, target: total, intro }));

    // Starts at 0 before any frame runs.
    expect(latest).toBe(0);

    advance(0); // prime
    advance(100);
    // Part way it is between 0 and the total (animating, not snapping).
    expect(latest).toBeGreaterThan(0);
    expect(latest).toBeLessThan(total);

    // At 420ms — where the quicker on-change tick would already be done — the
    // longer reveal is still short of the total, proving reveal timing is used.
    advance(320);
    expect(latest).toBeLessThan(total);

    // Past the full reveal duration it has landed exactly on the total.
    advance(PAST_END_MS);
    expect(latest).toBe(total);
  });

  it('does not replay after the key is recorded, including across a remount', () => {
    const total = 90;
    const intro = { key: 'k', enabled: true };
    const view = render(createElement(Harness, { mounted: true, target: total, intro }));
    settle();
    expect(latest).toBe(total);

    // Unmount the probe (tab switch away) while the provider stays mounted.
    view.rerender(createElement(Harness, { mounted: false, target: total, intro }));
    latest = -1;

    // Remount (tab switch back): the figure is shown at once, no animation.
    view.rerender(createElement(Harness, { mounted: true, target: total, intro }));
    expect(latest).toBe(total);
    expect(pending).toHaveLength(0);
  });

  it('reveals on the loading -> ready transition (enabled flips to true)', () => {
    const total = 60;
    // Loading: intro present but not enabled, target still 0. No animation yet.
    const view = render(
      createElement(Harness, { mounted: true, target: 0, intro: { key: 'k', enabled: false } }),
    );
    expect(latest).toBe(0);
    expect(pending).toHaveLength(0);

    // Ready: enabled flips true and the real total arrives; now it sweeps up.
    view.rerender(
      createElement(Harness, { mounted: true, target: total, intro: { key: 'k', enabled: true } }),
    );
    advance(0);
    advance(100);
    expect(latest).toBeGreaterThan(0);
    expect(latest).toBeLessThan(total);
    advance(PAST_END_MS);
    expect(latest).toBe(total);
  });
});

describe('useCountUp on-change tick', () => {
  it('shows the value immediately with no intro, then ticks on a change', () => {
    const view = render(createElement(Harness, { mounted: true, target: 50 }));
    // Immediate on first render — no animation queued.
    expect(latest).toBe(50);
    expect(pending).toHaveLength(0);

    view.rerender(createElement(Harness, { mounted: true, target: 80 }));
    advance(0); // prime
    advance(210); // half of the 420ms tick
    expect(latest).toBeGreaterThan(50);
    expect(latest).toBeLessThan(80);

    advance(PAST_END_MS);
    expect(latest).toBe(80);
  });
});

describe('useCountUp reduced motion', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('reduce'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });

  it('snaps to the final value for the reveal', () => {
    render(
      createElement(Harness, { mounted: true, target: 200, intro: { key: 'k', enabled: true } }),
    );
    // No frames queued; the value is already final.
    expect(pending).toHaveLength(0);
    expect(latest).toBe(200);
  });

  it('snaps to the final value for the on-change tick', () => {
    const view = render(createElement(Harness, { mounted: true, target: 10 }));
    view.rerender(createElement(Harness, { mounted: true, target: 42 }));
    expect(pending).toHaveLength(0);
    expect(latest).toBe(42);
  });
});
