import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { PaymentSplit, PaymentSplitAnswer } from './calendarSelection';
import { PaymentSplitStrip } from './PaymentSplitStrip';

/** A covered answer, with overrides for the case under test. */
function answer(overrides: Partial<PaymentSplitAnswer> = {}): PaymentSplitAnswer {
  return {
    state: 'covered',
    from: '2026-07-24',
    to: '2026-07-31',
    days: 6,
    cash: 60,
    card: 40,
    recordedTotal: 100,
    cashPercent: 60,
    cardPercent: 40,
    ...overrides,
  };
}

function renderStrip(split: PaymentSplit, onOpen = vi.fn()) {
  const view = render(<PaymentSplitStrip split={split} onOpen={onOpen} />);
  return { ...view, onOpen };
}

describe('PaymentSplitStrip — covered', () => {
  it('shows the mix as a real button and opens the sheet on tap', async () => {
    const user = userEvent.setup();
    const { onOpen } = renderStrip(answer());

    // The figures are the meaning, in the accessible name as well as on screen —
    // the emoji are decoration and carry nothing.
    const strip = screen.getByRole('button', {
      name: 'How it was paid: 60% cash, 40% card',
    });
    expect(strip).toHaveTextContent('60%');
    expect(strip).toHaveTextContent('40%');
    // No range label: the whole period is recorded, so there is nothing to say.
    expect(strip).not.toHaveTextContent(/From/);

    await user.click(strip);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('reads as the quiet line when nothing in the covered period was recorded', () => {
    // A period after the boundary whose fares all happen to carry no method:
    // `0% / 0%` would be exactly the caveated percentage this design refuses.
    renderStrip(answer({ cash: 0, card: 0, recordedTotal: 0, cashPercent: 0, cardPercent: 0 }));

    expect(screen.getByText(/Cash and card not recorded yet/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(/0%/)).toBeNull();
  });
});

describe('PaymentSplitStrip — narrowed', () => {
  it('says which dates the answer covers, on the line and in its name', async () => {
    const user = userEvent.setup();
    const { onOpen } = renderStrip(
      answer({ state: 'narrowed', cashPercent: 54, cardPercent: 46, cash: 54, card: 46 }),
    );

    const strip = screen.getByRole('button', {
      name: 'How it was paid, from 24 Jul: 54% cash, 46% card',
    });
    expect(strip).toHaveTextContent('from 24 Jul');
    expect(strip).toHaveTextContent('54%');
    expect(strip).toHaveTextContent('46%');

    await user.click(strip);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe('PaymentSplitStrip — locked', () => {
  it('names when recording began, as text rather than a control', () => {
    const { container } = renderStrip({ state: 'locked', methodFrom: '2026-07-24' });

    expect(screen.getByText('Cash and card recorded from 24 Jul')).toBeInTheDocument();
    // Not a button, and not focusable: there is nothing to tap here.
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.querySelector('.cal-split-locked')).not.toBeNull();
    expect(container.querySelector('[tabindex]')).toBeNull();
  });

  it('says so plainly when no fare anywhere carries a method yet', () => {
    renderStrip({ state: 'locked', methodFrom: null });

    // No boundary exists, so no date is printed — never an empty one.
    expect(screen.getByText(/Cash and card not recorded yet/)).toBeInTheDocument();
    expect(screen.queryByText(/recorded from/)).toBeNull();
  });
});

describe('PaymentSplitStrip — absent', () => {
  it('holds its seat silently when the period has no worked days', () => {
    const { container } = renderStrip({ state: 'absent' });

    const seat = container.querySelector('.cal-split');
    expect(seat).not.toBeNull();
    expect(seat).toHaveClass('gone');
    expect(seat).toBeEmptyDOMElement();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
