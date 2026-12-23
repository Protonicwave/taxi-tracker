import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AmountPad } from './AmountPad';

vi.mock('@/data/quick-fares', () => ({
  useQuickFares: () => ({ amounts: [5, 10, 15], status: 'ready', error: null }),
}));

describe('AmountPad', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(['7', 'Set amount to £10.00'])('pops %s and dims the tray until it settles', (name) => {
    const { container } = render(
      <AmountPad value="" accent="var(--color-amber)" onKey={() => {}} onPick={() => {}} />,
    );
    const tray = container.querySelector('.keypad-tray');
    const key = screen.getByRole('button', { name });

    fireEvent.pointerDown(key);
    expect(key).toHaveClass('is-lit');
    expect(tray).toHaveClass('is-busy');

    act(() => void vi.runAllTimers());
    expect(key).not.toHaveClass('is-lit');
    expect(tray).not.toHaveClass('is-busy');
  });

  it('enters digits and quick fares through their own callbacks', () => {
    const onKey = vi.fn();
    const onPick = vi.fn();
    render(<AmountPad value="" accent="var(--color-amber)" onKey={onKey} onPick={onPick} />);

    fireEvent.pointerDown(screen.getByRole('button', { name: '7' }));
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Set amount to £10.00' }));
    expect(onKey.mock.calls).toEqual([['7']]);
    expect(onPick.mock.calls).toEqual([[10]]);
  });
});
