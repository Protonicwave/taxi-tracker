import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Meter } from './Meter';
import { RevealProvider } from './RevealProvider';

function panel(props: { amount?: number; loading?: boolean; onOpen?: () => void } = {}) {
  return (
    <Meter
      label="Today’s takings"
      amount={20.5}
      sub="2 trips"
      revealKey="today-total"
      onOpen={() => {}}
      {...props}
    />
  );
}

/** Each drum's digit, left to right. */
function digits(container: HTMLElement): string {
  return [...container.querySelectorAll('.drum-strip')]
    .map((strip) => strip.getAttribute('data-digit'))
    .join('');
}

describe('Meter', () => {
  it('opens from anywhere on the panel and reads out the plain amount', async () => {
    const onOpen = vi.fn();
    render(panel({ onOpen }));
    const button = screen.getByRole('button', { name: /Today’s takings.*£20\.50.*2 trips/ });
    await userEvent.setup().click(button);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('offers its two arrows, and disables one at the end of the data', async () => {
    const onPrevious = vi.fn();
    render(
      <Meter
        label="This week"
        amount={241}
        sub="2 days worked"
        revealKey="stats-hero"
        steps={{
          previous: { label: 'Previous week', disabled: false, onStep: onPrevious },
          next: { label: 'Next week', disabled: true, onStep: () => {} },
        }}
      >
        <p>Cash and card</p>
      </Meter>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Previous week' }));
    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Next week' })).toBeDisabled();
    expect(screen.getByRole('region', { name: 'Period total' })).toHaveTextContent('Cash and card');
  });

  it('keeps the sign unlit until the figures land, then plays the opening', () => {
    const { container, rerender } = render(
      <RevealProvider>{panel({ loading: true })}</RevealProvider>,
    );
    const meter = container.querySelector('.meter');
    expect(meter).toHaveClass('is-loading');
    expect(meter).not.toHaveClass('is-opening');

    rerender(<RevealProvider>{panel()}</RevealProvider>);
    expect(meter).not.toHaveClass('is-loading');
    expect(meter).toHaveClass('is-opening');
  });

  it('plays no opening without a reveal store', () => {
    const { container } = render(panel());
    expect(container.querySelector('.meter')).not.toHaveClass('is-opening');
  });
});

describe('Meter: the rolling digits', () => {
  it('moves the drums it has and rolls new ones up from 0', () => {
    const { container, rerender } = render(panel({ amount: 72.9 }));
    expect(digits(container)).toBe('7290');
    expect(container.querySelector('.is-new')).toBeNull();
    const pence = [...container.querySelectorAll('.drum-strip')].at(-1);

    rerender(panel({ amount: 1072.95 }));
    expect(digits(container)).toBe('107295');
    expect(container.querySelector('.drum-comma')).toHaveTextContent(',');
    expect(container.querySelector('.drum-point')).toHaveTextContent('.');
    // Counted from the right, so the pence stay the pence.
    expect([...container.querySelectorAll('.drum-strip')].at(-1)).toBe(pence);
    expect(container.querySelectorAll('.is-new')).toHaveLength(2);
  });
});
