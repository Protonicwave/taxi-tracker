import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { QuickFares } from './QuickFares';

function renderChips(props: Partial<Parameters<typeof QuickFares>[0]> = {}) {
  const onPick = vi.fn();
  render(
    <QuickFares
      amounts={[5, 10, 15]}
      value=""
      accent="var(--color-amber)"
      onPick={onPick}
      {...props}
    />,
  );
  return { onPick };
}

describe('QuickFares', () => {
  it('renders one chip per preset, whole pounds bare and pennies with decimals', () => {
    renderChips({ amounts: [4, 7.5, 20] });
    const chips = screen.getAllByRole('button');
    expect(chips.map((chip) => chip.textContent)).toEqual(['£4', '£7.50', '£20']);
  });

  it('labels each chip with the full two-decimal amount', () => {
    renderChips({ amounts: [5, 7.5] });
    expect(screen.getByRole('button', { name: 'Set amount to £5.00' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set amount to £7.50' })).toBeInTheDocument();
  });

  it('reports the tapped preset in pounds', async () => {
    const user = userEvent.setup();
    const { onPick } = renderChips({ amounts: [5, 7.5] });

    await user.click(screen.getByRole('button', { name: 'Set amount to £7.50' }));
    expect(onPick).toHaveBeenCalledWith(7.5);
  });

  it('lights only the chip whose preset equals the pennies input', () => {
    renderChips({ amounts: [5, 10], value: '500' });
    expect(screen.getByRole('button', { name: 'Set amount to £5.00' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Set amount to £10.00' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('lights nothing while the amount is empty or diverged', () => {
    renderChips({ amounts: [5, 10], value: '5000' });
    for (const chip of screen.getAllByRole('button')) {
      expect(chip).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('carries the accent for the lit state on the row', () => {
    renderChips({ accent: 'var(--color-teal)' });
    const row = screen.getByRole('group', { name: 'Quick fares' });
    expect(row.style.getPropertyValue('--qf-accent')).toBe('var(--color-teal)');
  });
});
