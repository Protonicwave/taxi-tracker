import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initFeedback, setFeedbackPreference } from '@/lib/feedback';
import type * as Sfx from '@/lib/sfx';
import { playSound, setAudioContextFactory } from '@/lib/sfx';
import { QuickFares } from './QuickFares';

const { playSoundMock } = vi.hoisted(() => ({ playSoundMock: vi.fn<(name: string) => void>() }));

/**
 * Recorded, not replaced: `playSound` still runs for real underneath, so these
 * exercise the shipping gate rather than a stub of it. jsdom has no Web Audio,
 * so the real call is a silent no-op unless a test hands it a context factory.
 */
vi.mock('@/lib/sfx', async (importOriginal) => {
  const actual = await importOriginal<typeof Sfx>();
  return {
    ...actual,
    playSound: (name: Sfx.SoundName) => {
      playSoundMock(name);
      actual.playSound(name);
    },
  };
});

beforeEach(() => {
  playSoundMock.mockClear();
  // The switches are cached in their module, so a case that turns key clicks
  // off would leak into the next test without this.
  setFeedbackPreference('sounds', true);
  setFeedbackPreference('keyClicks', true);
  initFeedback();
});

afterEach(() => {
  setAudioContextFactory(null);
});

function renderChips(props: Partial<Parameters<typeof QuickFares>[0]> = {}) {
  const onPick = vi.fn();
  render(
    <QuickFares
      amounts={[5, 10, 15]}
      value=""
      accent="var(--color-amber)"
      onPick={onPick}
      {...props}
    />,
  );
  return { onPick };
}

describe('QuickFares', () => {
  it('renders one chip per preset, whole pounds bare and pennies with decimals', () => {
    renderChips({ amounts: [4, 7.5, 20] });
    const chips = screen.getAllByRole('button');
    expect(chips.map((chip) => chip.textContent)).toEqual(['£4', '£7.50', '£20']);
  });

  it('labels each chip with the full two-decimal amount', () => {
    renderChips({ amounts: [5, 7.5] });
    expect(screen.getByRole('button', { name: 'Set amount to £5.00' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set amount to £7.50' })).toBeInTheDocument();
  });

  it('reports the tapped preset in pounds', async () => {
    const user = userEvent.setup();
    const { onPick } = renderChips({ amounts: [5, 7.5] });

    await user.click(screen.getByRole('button', { name: 'Set amount to £7.50' }));
    expect(onPick).toHaveBeenCalledWith(7.5);
  });

  it('lights only the chip whose preset equals the pennies input', () => {
    renderChips({ amounts: [5, 10], value: '500' });
    expect(screen.getByRole('button', { name: 'Set amount to £5.00' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Set amount to £10.00' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('lights nothing while the amount is empty or diverged', () => {
    renderChips({ amounts: [5, 10], value: '5000' });
    for (const chip of screen.getAllByRole('button')) {
      expect(chip).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('carries the accent for the lit state on the row', () => {
    renderChips({ accent: 'var(--color-teal)' });
    const row = screen.getByRole('group', { name: 'Quick fares' });
    expect(row.style.getPropertyValue('--qf-accent')).toBe('var(--color-teal)');
  });

  // A chip looks like the one exception to "keys tick, saves save" and is not:
  // it fills the amount and saves nothing, so it is a key.
  describe('the tick', () => {
    const played = () => playSoundMock.mock.calls.flat();

    /** A context factory that records being reached without pretending to work. */
    function watchAudioLayer() {
      const factory = vi.fn(() => ({}) as unknown as AudioContext);
      setAudioContextFactory(factory);
      return factory;
    }

    it('ticks once when a chip is tapped, and never sounds Saved', async () => {
      const user = userEvent.setup();
      const factory = watchAudioLayer();
      const { onPick } = renderChips({ amounts: [5, 7.5] });

      await user.click(screen.getByRole('button', { name: 'Set amount to £7.50' }));

      expect(played()).toEqual(['tick']);
      expect(factory).toHaveBeenCalled();
      expect(onPick).toHaveBeenCalledWith(7.5);
    });

    it('is silent with key clicks off, while the rest of the app still sounds', async () => {
      const user = userEvent.setup();
      const factory = watchAudioLayer();
      setFeedbackPreference('keyClicks', false);
      const { onPick } = renderChips({ amounts: [5] });

      await user.click(screen.getByRole('button', { name: 'Set amount to £5.00' }));

      expect(factory).not.toHaveBeenCalled();
      expect(onPick).toHaveBeenCalledWith(5); // and the amount is still filled
      playSound('saved');
      expect(factory).toHaveBeenCalled();
    });

    it('is silent with the master switch off', async () => {
      const user = userEvent.setup();
      const factory = watchAudioLayer();
      setFeedbackPreference('sounds', false);
      renderChips({ amounts: [5] });

      await user.click(screen.getByRole('button', { name: 'Set amount to £5.00' }));

      expect(factory).not.toHaveBeenCalled();
    });
  });
});
