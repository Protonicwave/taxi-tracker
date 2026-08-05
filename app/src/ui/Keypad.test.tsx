import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useCallback, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cn } from '@/lib/cn';
import { initFeedback, setFeedbackPreference } from '@/lib/feedback';
import type * as Sfx from '@/lib/sfx';
import { playSound, setAudioContextFactory } from '@/lib/sfx';
import { Keypad, type KeypadKey } from './Keypad';

/**
 * Counting `cn` calls is how "did the pad rebuild" is observed below, and it is
 * the second attempt: React's own Profiler fires on a memo bail-out as well as
 * on a render — with an `actualDuration` of a few microseconds rather than zero
 * — so it cannot tell the two apart without timing, which is no basis for a
 * test. Every Keypad render calls `cn` once for the group and once per key, so
 * any call at all means the keys were rebuilt. It calls through, so nothing else
 * in this file is affected.
 */
vi.mock('@/lib/cn', async (importOriginal) => {
  // `typeof cn` is erased, so this is not a runtime reference to a binding the
  // hoisted factory would reach before it exists.
  const actual = await importOriginal<{ cn: typeof cn }>();
  return { cn: vi.fn(actual.cn) };
});

const { playSoundMock } = vi.hoisted(() => ({ playSoundMock: vi.fn<(name: string) => void>() }));

/**
 * The sound engine is recorded, NOT replaced: `playSound` still runs for real
 * underneath, so what these tests exercise is the shipping gate rather than a
 * stub of it. jsdom has no Web Audio, so the real call is a silent no-op unless
 * a test hands the engine a context factory to watch.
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
  // off would otherwise leak into the next test. Restore them, then refill the
  // engine's preference seam the way boot does.
  setFeedbackPreference('sounds', true);
  setFeedbackPreference('keyClicks', true);
  initFeedback();
});

afterEach(() => {
  // Drops any context factory a case installed and clears the engine's sticky
  // "audio is impossible here" flag, which jsdom sets on the first real play.
  setAudioContextFactory(null);
});

/** The rendered key buttons, by accessible name. */
function key(name: string) {
  return screen.getByRole('button', { name });
}

function pad() {
  return screen.getByRole('group', { name: 'Amount keypad' });
}

describe('Keypad', () => {
  // `userEvent.click` drives the whole sequence a finger does — pointerdown,
  // pointerup, then the click the browser makes out of them — so this is also
  // the guard against the press firing twice now that it starts on the way
  // down and the click it produces still reaches the button.
  it('fires onKey exactly once per press, with the pressed key', async () => {
    const onKey = vi.fn();
    const user = userEvent.setup();
    render(<Keypad onKey={onKey} />);

    await user.click(key('7'));
    await user.click(key('Double zero'));
    await user.click(key('Delete last digit'));

    expect(onKey.mock.calls).toEqual([['7'], ['00'], ['back']]);
  });

  describe('the press', () => {
    it('fires as the finger lands, with no click needed', () => {
      const onKey = vi.fn();
      render(<Keypad onKey={onKey} />);

      fireEvent.pointerDown(key('7'));

      expect(onKey.mock.calls).toEqual([['7']]);
      expect(key('7')).toHaveClass('is-lit');
    });

    it('commits to the key the finger landed on, like a card machine', () => {
      const onKey = vi.fn();
      render(<Keypad onKey={onKey} />);

      // Down on 7, up on a neighbour: the browser fires its click on the common
      // ancestor rather than on either key, so nothing more reaches a button.
      fireEvent.pointerDown(key('7'));
      fireEvent.click(pad(), { detail: 1 });

      expect(onKey.mock.calls).toEqual([['7']]);
    });

    it('ignores a right-click, which is not a press', () => {
      const onKey = vi.fn();
      render(<Keypad onKey={onKey} />);

      // jsdom has no PointerEvent, so `fireEvent.pointerDown` yields a bare
      // Event with no `button` on it and cannot express this. A MouseEvent by
      // that name can, and React reads `button` off the native event either way.
      fireEvent(key('7'), new MouseEvent('pointerdown', { bubbles: true, button: 2 }));

      expect(onKey).not.toHaveBeenCalled();
    });

    it('still fires from the keyboard, once, with no pointer involved', async () => {
      const onKey = vi.fn();
      const user = userEvent.setup();
      render(<Keypad onKey={onKey} />);

      await user.tab(); // the keys are still reachable, and 1 is the first
      await user.keyboard('{Enter}');
      await user.keyboard(' ');

      expect(onKey.mock.calls).toEqual([['1'], ['1']]);
    });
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
  describe('the shape', () => {
    // The squircle lives in `.keypad-key`, next to the skin that fills it. A
    // radius utility here would beat it silently — Tailwind v4 utilities always
    // win over `@layer components` — and the key would go back to being round
    // with no rule looking wrong anywhere.
    it('carries no radius utility, so the stylesheet owns the shape', () => {
      const { unmount } = render(<Keypad onKey={vi.fn()} />);
      expect([...key('7').classList].filter((c) => c.startsWith('rounded'))).toEqual([]);
      unmount();

      render(<Keypad onKey={vi.fn()} compact />);
      expect([...key('7').classList].filter((c) => c.startsWith('rounded'))).toEqual([]);
    });
  });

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

    it('no longer clips the key, so a layer can reach past its edge', () => {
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

      fireEvent.pointerDown(key('4'));
      expect(key('4')).toHaveClass('is-lit');

      // Still lit a good while after the press — the whole point, since the
      // finger is long gone by then and a quick tap would otherwise be over
      // before he looked up. It outlasts the 160ms rise by a 70ms hang at the
      // apex, and that hang is the fix for "the pop is too short": without it
      // the key was let go at the exact instant it reached the top.
      wait(220);
      expect(key('4')).toHaveClass('is-lit');

      wait(20);
      expect(key('4')).not.toHaveClass('is-lit');
    });

    it('lights one key at a time as presses follow each other', () => {
      render(<Keypad onKey={vi.fn()} />);

      fireEvent.pointerDown(key('1'));
      wait(100);
      fireEvent.pointerDown(key('2'));

      expect(key('1')).not.toHaveClass('is-lit');
      expect(key('2')).toHaveClass('is-lit');

      // The second press restarted the hold rather than inheriting what was
      // left of the first one: 240ms after the FIRST press its hold is expired,
      // and the second key is still up on a hold of its own.
      wait(140);
      expect(key('2')).toHaveClass('is-lit');
    });

    it('lights ⌫ like any other key, keeping its own red hook', () => {
      render(<Keypad onKey={vi.fn()} />);

      fireEvent.pointerDown(key('Delete last digit'));
      expect(key('Delete last digit')).toHaveClass('is-back', 'is-lit');

      wait(240);
      expect(key('Delete last digit')).toHaveClass('is-back');
      expect(key('Delete last digit')).not.toHaveClass('is-lit');
    });

    it('reports the pad busy while a key is up, so the tray can fall away behind it', () => {
      const onBusyChange = vi.fn();
      render(<Keypad onKey={vi.fn()} onBusyChange={onBusyChange} />);
      // Nothing on mount: it reports changes, and an unarmed tray is what the
      // parent has just drawn anyway. It used to say so, as an artifact of
      // reporting from an effect rather than from the press.
      expect(onBusyChange).not.toHaveBeenCalled();

      fireEvent.pointerDown(key('4'));
      expect(onBusyChange).toHaveBeenLastCalledWith(true);

      // It lets go with the hold, not with the finger.
      wait(220);
      expect(onBusyChange).toHaveBeenLastCalledWith(true);
      wait(20);
      expect(onBusyChange).toHaveBeenLastCalledWith(false);
    });

    it('stays busy right through a fare typed at speed, so the pad cannot strobe', () => {
      const onBusyChange = vi.fn();
      render(<Keypad onKey={vi.fn()} onBusyChange={onBusyChange} />);

      // £12.50 at speed: every press lands before the last has settled. The
      // window that "at speed" means is the hold itself, and the hang at the
      // apex widened it from 110ms to 230ms — a digit typed slower than that
      // drops the flag and takes it back, so the tray strobes. The pad is now
      // more than twice as forgiving of a slow digit as it was before the dwell.
      fireEvent.pointerDown(key('1'));
      wait(100);
      fireEvent.pointerDown(key('2'));
      wait(100);
      fireEvent.pointerDown(key('5'));
      wait(100);
      fireEvent.pointerDown(key('0'));

      // One rise and nothing else — never a drop back between the digits.
      expect(onBusyChange.mock.calls).toEqual([[true]]);

      wait(240);
      expect(onBusyChange).toHaveBeenLastCalledWith(false);
    });

    it('leaves no timer behind when the pad unmounts mid-press', () => {
      const { unmount } = render(<Keypad onKey={vi.fn()} compact />);

      fireEvent.pointerDown(key('9'));
      unmount();

      expect(vi.getTimerCount()).toBe(0);
    });

    it('hands the busy flag back if the pad unmounts mid-press', () => {
      const onBusyChange = vi.fn();
      const { unmount } = render(<Keypad onKey={vi.fn()} onBusyChange={onBusyChange} />);

      fireEvent.pointerDown(key('9'));
      unmount();

      // The tray is the parent's and survives this component, so leaving without
      // saying so would strand it dimmed.
      expect(onBusyChange).toHaveBeenLastCalledWith(false);
    });
  });

  // `is-lit` is written straight onto the element rather than rendered, which is
  // what takes twelve keys out of the frame of every tap. These cover the two
  // things that has to be true for: that React leaves the class alone, and that
  // the amount changing does not rebuild the pad at all.
  describe('the lit key outside React', () => {
    it('survives a re-render that reconciles every key', () => {
      const { rerender } = render(<Keypad onKey={vi.fn()} accent="var(--color-amber)" />);

      fireEvent.pointerDown(key('7'));
      expect(key('7')).toHaveClass('is-lit');

      // A real prop change mid-press — the driver switches category with a key
      // still up. Every key reconciles; none of their class strings differ, so
      // React must not write the attribute and must not take the light off.
      vi.mocked(cn).mockClear();
      rerender(<Keypad onKey={vi.fn()} accent="var(--color-teal)" />);

      // Doubles as the control for the test below: this is what a rebuild looks
      // like through the same counter.
      expect(cn).toHaveBeenCalled();
      expect(key('7')).toHaveClass('is-lit');
    });

    it('is not rebuilt when the amount changes under it', () => {
      function Console() {
        const [amount, setAmount] = useState('');
        // Stable, exactly as `TodayScreen` keeps it: the pad's output does not
        // depend on the amount, so it has no business re-rendering with it.
        const onKey = useCallback((k: KeypadKey) => setAmount((current) => current + k), []);
        return (
          <>
            <output>{amount}</output>
            <Keypad onKey={onKey} />
          </>
        );
      }

      render(<Console />);
      vi.mocked(cn).mockClear(); // drop the mount

      fireEvent.pointerDown(key('7'));

      expect(screen.getByRole('status')).toHaveTextContent('7'); // the console did
      expect(cn).not.toHaveBeenCalled(); //                         the pad did not
    });
  });

  // The pad has buzzed on every press since long before Settings had a switch
  // for it. These cover the switch, not the buzz: jsdom has no vibrator, and
  // neither does Safari on the driver's own phone.
  describe('haptics', () => {
    /**
     * jsdom's navigator has no `vibrate`, so it is added for the test and taken
     * off again — `stubGlobal` would not undo a property assigned onto the real
     * navigator object, and a stray spy would leak into the rest of the file.
     */
    function stubVibrate() {
      const vibrate = vi.fn();
      Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
      return vibrate;
    }

    afterEach(() => {
      Reflect.deleteProperty(navigator, 'vibrate');
      setFeedbackPreference('haptics', true);
    });

    it('vibrates on a press by default', () => {
      const vibrate = stubVibrate();

      render(<Keypad onKey={vi.fn()} />);
      fireEvent.pointerDown(key('4'));

      expect(vibrate).toHaveBeenCalledTimes(1);
    });

    it('does not vibrate with haptics switched off, and still enters the digit', () => {
      const vibrate = stubVibrate();
      setFeedbackPreference('haptics', false);
      const onKey = vi.fn();

      render(<Keypad onKey={onKey} />);
      fireEvent.pointerDown(key('4'));

      expect(vibrate).not.toHaveBeenCalled();
      expect(onKey).toHaveBeenCalledWith('4');
      expect(key('4')).toHaveClass('is-lit');
    });
  });

  // The quietest sound in the app, under every key. These cover the policy —
  // which sound, how many times, and that the switches govern it — never how it
  // sounds: jsdom has no Web Audio, so the waveform is the mockup's business
  // and the car's.
  describe('the tick', () => {
    /** Every sound asked for so far, in order. */
    const played = () => playSoundMock.mock.calls.flat();

    /** A context factory that records being reached without pretending to work. */
    function watchAudioLayer() {
      const factory = vi.fn(() => ({}) as unknown as AudioContext);
      setAudioContextFactory(factory);
      return factory;
    }

    it('ticks once as the finger lands, and reaches the audio layer', () => {
      const factory = watchAudioLayer();
      render(<Keypad onKey={vi.fn()} />);

      fireEvent.pointerDown(key('7'));

      expect(played()).toEqual(['tick']);
      expect(factory).toHaveBeenCalled();
    });

    it('ticks for 00 and 0 like any other key', () => {
      render(<Keypad onKey={vi.fn()} />);

      fireEvent.pointerDown(key('Double zero'));
      fireEvent.pointerDown(key('0'));

      expect(played()).toEqual(['tick', 'tick']);
    });

    it('gives ⌫ its own falling sound, so a delete is not heard as a digit', () => {
      render(<Keypad onKey={vi.fn()} />);

      fireEvent.pointerDown(key('Delete last digit'));

      expect(played()).toEqual(['backspace']);
    });

    it('ticks once per digit through a fare typed at speed', async () => {
      const user = userEvent.setup();
      render(<Keypad onKey={vi.fn()} />);

      // £12.50 the way he types it, click by click — one tick per digit, and
      // never a second one from the click that follows each press down.
      for (const name of ['1', '2', '5', '0']) await user.click(key(name));

      expect(played()).toEqual(['tick', 'tick', 'tick', 'tick']);
    });

    it('ticks from the keyboard too, since that is the same press', async () => {
      const user = userEvent.setup();
      render(<Keypad onKey={vi.fn()} />);

      await user.tab(); // the keys are still reachable, and 1 is the first
      await user.keyboard('{Enter}');

      expect(played()).toEqual(['tick']);
    });

    it('is silent with key clicks off, while the rest of the app still sounds', () => {
      const factory = watchAudioLayer();
      setFeedbackPreference('keyClicks', false);
      const onKey = vi.fn();

      render(<Keypad onKey={onKey} />);
      fireEvent.pointerDown(key('4'));
      fireEvent.pointerDown(key('Delete last digit'));

      // The pad still ASKS — the gate belongs in one place, the engine — but
      // nothing reaches the audio layer, so no context is even built.
      expect(played()).toEqual(['tick', 'backspace']);
      expect(factory).not.toHaveBeenCalled();
      // ...and the digit is entered and lit exactly as before.
      expect(onKey).toHaveBeenCalledWith('4');

      // The switch governs these two and nothing else: Saved still plays.
      playSound('saved');
      expect(factory).toHaveBeenCalled();
    });

    it('is silent with the master switch off', () => {
      const factory = watchAudioLayer();
      setFeedbackPreference('sounds', false);

      render(<Keypad onKey={vi.fn()} />);
      fireEvent.pointerDown(key('4'));

      expect(factory).not.toHaveBeenCalled();
    });
  });
});
