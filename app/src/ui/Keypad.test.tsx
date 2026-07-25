import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Keypad } from './Keypad';

/** The rendered key buttons, by accessible name. */
function key(name: string) {
  return screen.getByRole('button', { name });
}

function pad() {
  return screen.getByRole('group', { name: 'Amount keypad' });
}

describe('Keypad', () => {
  it('fires onKey exactly once per press, with the pressed key', async () => {
    const onKey = vi.fn();
    const user = userEvent.setup();
    render(<Keypad onKey={onKey} />);

    await user.click(key('7'));
    await user.click(key('Double zero'));
    await user.click(key('Delete last digit'));

    expect(onKey.mock.calls).toEqual([['7'], ['00'], ['back']]);
  });

  describe('the red ⌫', () => {
    it('marks only the back key, so the stylesheet can single it out', () => {
      render(<Keypad onKey={vi.fn()} />);

      expect(key('Delete last digit')).toHaveClass('is-back');
      for (const digit of ['0', '1', '5', '9', '00']) {
        expect(key(digit === '00' ? 'Double zero' : digit)).not.toHaveClass('is-back');
      }
    });
  });

  describe('the accent', () => {
    it('exposes the accent to CSS as --keypad-accent', () => {
      render(<Keypad onKey={vi.fn()} accent="var(--color-teal)" />);

      expect(pad().style.getPropertyValue('--keypad-accent')).toBe('var(--color-teal)');
    });

    it('leaves the property unset with no accent, so CSS falls back to amber', () => {
      render(<Keypad onKey={vi.fn()} />);

      expect(pad().style.getPropertyValue('--keypad-accent')).toBe('');
    });

    it('no longer paints the ripple inline, so the red ⌫ ripple can win', () => {
      const { container } = render(<Keypad onKey={vi.fn()} accent="var(--color-teal)" />);

      for (const ripple of container.querySelectorAll('.keypad-ripple')) {
        expect((ripple as HTMLElement).style.background).toBe('');
      }
    });
  });

  describe('the lit key', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.runOnlyPendingTimers();
      vi.useRealTimers();
    });

    /** `fireEvent` rather than `userEvent`, which drives a clock of its own. */
    const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

    it('holds the lit state well past the press, then clears it', () => {
      render(<Keypad onKey={vi.fn()} />);

      fireEvent.click(key('4'));
      expect(key('4')).toHaveClass('is-lit');

      // Still lit a good while after the finger has come up — the whole point.
      wait(150);
      expect(key('4')).toHaveClass('is-lit');

      wait(60);
      expect(key('4')).not.toHaveClass('is-lit');
    });

    it('lights one key at a time as presses follow each other', () => {
      render(<Keypad onKey={vi.fn()} />);

      fireEvent.click(key('1'));
      wait(100);
      fireEvent.click(key('2'));

      expect(key('1')).not.toHaveClass('is-lit');
      expect(key('2')).toHaveClass('is-lit');

      // The second press restarted the hold rather than inheriting what was
      // left of the first one.
      wait(150);
      expect(key('2')).toHaveClass('is-lit');
    });

    it('lights ⌫ like any other key, keeping its own red hook', () => {
      render(<Keypad onKey={vi.fn()} />);

      fireEvent.click(key('Delete last digit'));
      expect(key('Delete last digit')).toHaveClass('is-back', 'is-lit');

      wait(210);
      expect(key('Delete last digit')).toHaveClass('is-back');
      expect(key('Delete last digit')).not.toHaveClass('is-lit');
    });

    it('leaves no timer behind when the pad unmounts mid-press', () => {
      const { unmount } = render(<Keypad onKey={vi.fn()} compact />);

      fireEvent.click(key('9'));
      unmount();

      expect(vi.getTimerCount()).toBe(0);
    });
  });

  it('still replays the ripple on a repeat press of the same key', async () => {
    const user = userEvent.setup();
    const { container } = render(<Keypad onKey={vi.fn()} />);

    await user.click(key('3'));
    const first = container.querySelector('.keypad-ripple.is-rippling');
    expect(first).not.toBeNull();

    await user.click(key('3'));
    // The nonce remounts the span, so it is a different node each press.
    expect(container.querySelector('.keypad-ripple.is-rippling')).not.toBe(first);
  });
});
