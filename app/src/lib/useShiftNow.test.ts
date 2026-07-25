import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useShiftNow } from './useShiftNow';

/**
 * Friday 24 July 2026 is the night being worked; Saturday the 25th is the
 * calendar day the small hours fall in. Matches the mockup's scenario.
 */
const FRIDAY = '2026-07-24';
const SATURDAY = '2026-07-25';

/** The default boundary: 3:00 am. */
const AT_THREE = 180;

/** Move the system clock to a local time on Saturday 25 July 2026. */
function setClock(hours: number, minutes: number): void {
  vi.setSystemTime(new Date(2026, 6, 25, hours, minutes));
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useShiftNow', () => {
  it('counts the night before while the clock is inside the night window', () => {
    setClock(0, 40);
    const { result } = renderHook(() => useShiftNow(AT_THREE));
    expect(result.current).toEqual({ day: FRIDAY, night: true });
  });

  it('counts the calendar day once the boundary has passed', () => {
    setClock(3, 10);
    const { result } = renderHook(() => useShiftNow(AT_THREE));
    expect(result.current).toEqual({ day: SATURDAY, night: false });
  });

  it('is never in the night window with the boundary at midnight', () => {
    setClock(0, 40);
    const { result } = renderHook(() => useShiftNow(0));
    expect(result.current).toEqual({ day: SATURDAY, night: false });
  });

  it('opens the night window at midnight without changing the day', () => {
    setClock(23, 59);
    const { result } = renderHook(() => useShiftNow(AT_THREE));
    expect(result.current).toEqual({ day: SATURDAY, night: false });

    // One minute on: the calendar has flipped but the shift has not.
    act(() => void vi.advanceTimersByTime(60_000));
    expect(result.current).toEqual({ day: SATURDAY, night: true });
  });

  it('rolls the working day over when the boundary is crossed', () => {
    setClock(2, 59);
    const { result } = renderHook(() => useShiftNow(AT_THREE));
    expect(result.current).toEqual({ day: FRIDAY, night: true });

    act(() => void vi.advanceTimersByTime(60_000));
    expect(result.current).toEqual({ day: SATURDAY, night: false });
  });

  it('re-reads the clock when the app returns to the foreground', () => {
    setClock(2, 59);
    const { result } = renderHook(() => useShiftNow(AT_THREE));
    expect(result.current).toEqual({ day: FRIDAY, night: true });

    // The phone was asleep across the boundary, so the browser never ran the
    // scheduled timeout: only the foreground event brings the screen back.
    setClock(7, 0);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(result.current).toEqual({ day: SATURDAY, night: false });
  });

  it('waits on a single timeout rather than polling', () => {
    setClock(12, 0);
    renderHook(() => useShiftNow(AT_THREE));
    expect(vi.getTimerCount()).toBe(1);

    // Twelve hours of ticking later it is still one timeout, not a stream.
    act(() => void vi.advanceTimersByTime(12 * 60 * 60_000));
    expect(vi.getTimerCount()).toBe(1);
  });

  it('follows a boundary changed in Settings without waiting for a crossing', () => {
    setClock(0, 40);
    const { result, rerender } = renderHook(({ boundary }) => useShiftNow(boundary), {
      initialProps: { boundary: AT_THREE },
    });
    expect(result.current).toEqual({ day: FRIDAY, night: true });

    rerender({ boundary: 0 });
    expect(result.current).toEqual({ day: SATURDAY, night: false });
  });

  it('drops its timer on unmount', () => {
    setClock(12, 0);
    const { unmount } = renderHook(() => useShiftNow(AT_THREE));
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
