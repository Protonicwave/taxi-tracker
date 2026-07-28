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
  });

  // CSS cannot be asserted in jsdom, so these cover the DOM contract the
  // stylesheet's 3D press hangs off: the hooks and the elements it needs to
  // exist. The look itself is verified against the mockup by eye.
  describe('the 3D press', () => {
    it('wraps the glyph so it can carry its own scale, above both press layers', () => {
      render(<Keypad onKey={vi.fn()} />);

      const glyph = key('7').querySelector('.keypad-digit');
      expect(glyph).not.toBeNull();
      expect(glyph).toHaveTextContent('7');
    });

    it('marks the compact keys, so the pop can be turned down inside the clipping fold', () => {
      const { unmount } = render(<Keypad onKey={vi.fn()} compact />);
      expect(key('5')).toHaveClass('is-compact');
      unmount();

      // Full size is the console pad, which nothing clips: it takes the full pop.
      render(<Keypad onKey={vi.fn()} />);
      expect(key('5')).not.toHaveClass('is-compact');
    });

    it('no longer clips the key, so the halo layer can reach past its edge', () => {
      render(<Keypad onKey={vi.fn()} />);

      expect(key('7')).not.toHaveClass('overflow-hidden');
    });

    it('has no ripple left to clip', () => {
      const { container } = render(<Keypad onKey={vi.fn()} accent="var(--color-teal)" />);

      expect(container.querySelector('.keypad-ripple')).toBeNull();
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

    it('reports the pad busy while a key is up, so the tray can fall away behind it', () => {
      const onBusyChange = vi.fn();
      render(<Keypad onKey={vi.fn()} onBusyChange={onBusyChange} />);
      expect(onBusyChange).toHaveBeenLastCalledWith(false);

      fireEvent.click(key('4'));
      expect(onBusyChange).toHaveBeenLastCalledWith(true);

      // It lets go with the hold, not with the finger.
      wait(150);
      expect(onBusyChange).toHaveBeenLastCalledWith(true);
      wait(60);
      expect(onBusyChange).toHaveBeenLastCalledWith(false);
    });

    it('stays busy right through a fare typed at speed, so the pad cannot strobe', () => {
      const onBusyChange = vi.fn();
      render(<Keypad onKey={vi.fn()} onBusyChange={onBusyChange} />);
      onBusyChange.mockClear(); // drop the report from mount

      // £12.50 at speed: every press lands before the last has settled.
      fireEvent.click(key('1'));
      wait(100);
      fireEvent.click(key('2'));
      wait(100);
      fireEvent.click(key('5'));
      wait(100);
      fireEvent.click(key('0'));

      // One rise and nothing else — never a drop back between the digits.
      expect(onBusyChange.mock.calls).toEqual([[true]]);

      wait(210);
      expect(onBusyChange).toHaveBeenLastCalledWith(false);
    });

    it('leaves no timer behind when the pad unmounts mid-press', () => {
      const { unmount } = render(<Keypad onKey={vi.fn()} compact />);

      fireEvent.click(key('9'));
      unmount();

      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
