import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FARE_PAYMENT_METHODS, PAYMENT_META } from '@/domain/payment';
import type { PaymentMethod } from '@/domain/transaction';
import { AddTripActions } from './AddTripActions';

function renderActions(props: Partial<Parameters<typeof AddTripActions>[0]> = {}) {
  const onAdd = vi.fn<(method: PaymentMethod) => void>();
  render(<AddTripActions enabled onAdd={onAdd} savedMethod={null} {...props} />);
  return { onAdd };
}

describe('AddTripActions', () => {
  it('renders one half per fare payment method, in display order', () => {
    renderActions();
    const names = screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'));
    expect(names).toEqual(
      FARE_PAYMENT_METHODS.map(
        (method) => `Add trip, paid by ${PAYMENT_META[method].label.toLowerCase()}`,
      ),
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it('reports the pressed method once', async () => {
    const user = userEvent.setup();
    const { onAdd } = renderActions();
    for (const method of FARE_PAYMENT_METHODS) {
      const label = `Add trip, paid by ${PAYMENT_META[method].label.toLowerCase()}`;
      await user.click(screen.getByRole('button', { name: label }));
      expect(onAdd).toHaveBeenLastCalledWith(method);
    }
    expect(onAdd).toHaveBeenCalledTimes(FARE_PAYMENT_METHODS.length);
  });

  it('takes no press while disabled', async () => {
    const user = userEvent.setup();
    const { onAdd } = renderActions({ enabled: false });
    for (const button of screen.getAllByRole('button')) {
      expect(button).toBeDisabled();
      await user.click(button);
    }
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('names the saved method without unmounting the halves', () => {
    const method = FARE_PAYMENT_METHODS[0];
    if (method === undefined) throw new Error('no fare payment methods to render');
    renderActions({ savedMethod: method });
    expect(screen.getAllByRole('button')).toHaveLength(FARE_PAYMENT_METHODS.length);
    const confirmation = document.querySelector('.add-split-ok');
    expect(confirmation).not.toBeNull();
    expect(confirmation?.textContent).toContain(PAYMENT_META[method].label.toLowerCase());
    // Decorative: the toast is what announces the save.
    expect(confirmation).toHaveAttribute('aria-hidden', 'true');
  });
});
