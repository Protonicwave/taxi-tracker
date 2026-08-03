import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PaymentSplitAnswer } from './calendarSelection';
import { PaymentSheet } from './PaymentSheet';

/** A covered answer over July, with overrides for the case under test. */
function answer(overrides: Partial<PaymentSplitAnswer> = {}): PaymentSplitAnswer {
  return {
    state: 'covered',
    from: '2026-07-01',
    to: '2026-07-31',
    days: 12,
    cash: 60,
    card: 40,
    recordedTotal: 100,
    cashPercent: 60,
    cardPercent: 40,
    ...overrides,
  };
}

function renderSheet(split: PaymentSplitAnswer, periodLabel = 'July 2026') {
  const onClose = vi.fn();
  const view = render(<PaymentSheet split={split} periodLabel={periodLabel} onClose={onClose} />);
  return { ...view, onClose };
}

/** Answer `matchMedia` for the reduced-motion probe. */
function setReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: reduce,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PaymentSheet — covered', () => {
  it('leads with the recorded total and names the period', () => {
    renderSheet(answer());

    const dialog = screen.getByRole('dialog', { name: 'How it was paid' });
    // The period, said plainly — a covered period has no narrower range to give.
    expect(dialog).toHaveTextContent('July 2026');
    expect(screen.getByText('£100.00 recorded')).toBeInTheDocument();

    // Each method's share and its pounds, on its own row.
    expect(dialog).toHaveTextContent('Cash');
    expect(dialog).toHaveTextContent('60%');
    expect(dialog).toHaveTextContent('£60.00');
    expect(dialog).toHaveTextContent('Card');
    expect(dialog).toHaveTextContent('40%');
    expect(dialog).toHaveTextContent('£40.00');

    expect(
      screen.getByText('Every fare in July 2026 has a method recorded.'),
    ).toBeInTheDocument();
  });
});

describe('PaymentSheet — narrowed', () => {
  const narrowed = answer({
    state: 'narrowed',
    from: '2026-07-24',
    to: '2026-07-31',
    days: 6,
    cash: 54,
    card: 46,
    cashPercent: 54,
    cardPercent: 46,
  });

  it('says which dates it covers and how many days that was', () => {
    renderSheet(narrowed);

    expect(screen.getByText('24 Jul – 31 Jul · 6 days')).toBeInTheDocument();
    // The total is the covered range's, never the hero's period total — the one
    // number that would be dishonest if it came from anywhere else.
    expect(screen.getByText('£100.00 recorded')).toBeInTheDocument();
  });

  it('explains the narrowing without a caveat to read past', () => {
    const { container } = renderSheet(narrowed);

    expect(container).toHaveTextContent(
      'July 2026 began before cash and card were recorded, so this covers 24 Jul onwards — every fare in it, none of them guessed.',
    );
    expect(screen.queryByText(/has a method recorded/)).toBeNull();
  });

  it('reads a single covered day in the singular', () => {
    renderSheet(answer({ state: 'narrowed', from: '2026-07-24', to: '2026-07-24', days: 1 }));

    expect(screen.getByText('24 Jul – 24 Jul · 1 day')).toBeInTheDocument();
  });
});

describe('PaymentSheet — closing', () => {
  it('closes on Done, after the exit animation', async () => {
    const user = userEvent.setup();
    const { onClose } = renderSheet(answer());

    await user.click(screen.getByRole('button', { name: 'Done' }));
    // The exit plays first; the parent only unmounts it once that ends.
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('closes on the backdrop', async () => {
    const user = userEvent.setup();
    const { onClose } = renderSheet(answer());

    await user.click(screen.getByRole('button', { name: 'Close how it was paid' }));
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    const { onClose } = renderSheet(answer());

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('takes the focus on open and gives it back on close', async () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();

    const { unmount } = renderSheet(answer());
    expect(screen.getByRole('dialog', { name: 'How it was paid' })).toHaveFocus();

    unmount();
    expect(opener).toHaveFocus();
    opener.remove();
  });

  it('skips the animation under reduced motion', async () => {
    setReducedMotion(true);
    const user = userEvent.setup();
    const { container, onClose } = renderSheet(answer());

    await user.click(screen.getByRole('button', { name: 'Done' }));
    // Committed at once, and the exit classes are never applied.
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(container.querySelector('.is-closing')).toBeNull();
  });
});
