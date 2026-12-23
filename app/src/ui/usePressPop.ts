import { useEffect, useRef, type MouseEvent as ReactMouseEvent } from 'react';
import { hapticsEnabled } from '@/lib/feedback';
import { prefersReducedMotion } from '@/lib/motion';

/**
 * Keep in step with `--duration-launch-up` in `index.css`. The launch curve is
 * steep at the start, so shortening this would not make the key feel faster.
 */
const LAUNCH_UP_MS = 160;

/**
 * Time held at the top, so a quick tap still shows the full pop after the
 * thumb has lifted. Longer than this reads as a second pause.
 */
const APEX_DWELL_MS = 70;

/** Fixed, not tied to the finger lifting, so a quick tap is seen and no key sticks. */
const LIT_MS = LAUNCH_UP_MS + APEX_DWELL_MS;

/**
 * A click with no pointer behind it: Enter, Space, or VoiceOver, which WebKit
 * delivers as a click with no pointer events. A real tap has already pressed
 * on pointer-down. Both signals are required, because a false positive enters
 * every digit twice. Safari has sent click as a PointerEvent since 13.
 */
function isSyntheticClick(event: ReactMouseEvent<HTMLButtonElement>): boolean {
  const { pointerType } = event.nativeEvent as PointerEvent;
  return (
    event.detail === 0 &&
    pointerType !== 'touch' &&
    pointerType !== 'mouse' &&
    pointerType !== 'pen'
  );
}

/**
 * The pop shared by the keypad and the quick fares. Returns a function that
 * builds a button's press handlers from what the press does.
 *
 * The lit key and busy flag live in the DOM, not React state, so a press does
 * not re-render the pad or the screen around it. This works only because a
 * pressed button's `className` never changes after mount. If it varies per
 * render, React will overwrite `is-lit` mid-press.
 */
export function usePressPop(onBusyChange?: (busy: boolean) => void) {
  const litEl = useRef<HTMLButtonElement | null>(null);
  const litTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);

  // A ref, so the hold timer always calls the latest callback.
  const report = useRef(onBusyChange);
  useEffect(() => {
    report.current = onBusyChange;
  }, [onBusyChange]);

  const setBusy = (next: boolean) => {
    if (busy.current === next) return;
    busy.current = next;
    report.current?.(next);
  };

  useEffect(
    () => () => {
      if (litTimer.current !== null) clearTimeout(litTimer.current);
      // The parent's tray outlives this component, so an unmount mid-press
      // must clear the flag or the tray stays dimmed.
      if (busy.current) {
        busy.current = false;
        report.current?.(false);
      }
    },
    [],
  );

  const press = (element: HTMLButtonElement, act: () => void) => {
    if (litEl.current !== element) litEl.current?.classList.remove('is-lit');
    element.classList.add('is-lit');
    litEl.current = element;
    setBusy(true);

    // Restarting one timer keeps the busy flag steady through fast entry.
    if (litTimer.current !== null) clearTimeout(litTimer.current);
    litTimer.current = setTimeout(() => {
      litTimer.current = null;
      litEl.current?.classList.remove('is-lit');
      litEl.current = null;
      setBusy(false);
    }, LIT_MS);

    act();

    if (
      hapticsEnabled() &&
      !prefersReducedMotion() &&
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      navigator.vibrate(7);
    }
  };

  return (act: () => void) => ({
    /**
     * Pressing on pointer-down, like a card machine, avoids the touchdown to
     * click delay. The key the thumb lands on takes the press, so sliding off
     * it does not cancel or add a digit.
     */
    onPointerDown: (event: { button: number; currentTarget: HTMLButtonElement }) => {
      // `> 0` rather than `!== 0`: jsdom has no PointerEvent, so test events
      // have no `button` at all.
      if (event.button > 0) return;
      press(event.currentTarget, act);
    },
    // Keyboard and VoiceOver only. A tap's click must be ignored here or every
    // digit is entered twice.
    onClick: (event: ReactMouseEvent<HTMLButtonElement>) => {
      if (isSyntheticClick(event)) press(event.currentTarget, act);
    },
  });
}
