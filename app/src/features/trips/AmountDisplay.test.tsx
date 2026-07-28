import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AmountDisplay } from './AmountDisplay';
import { formatAmount } from './amount';

/** The three visible parts of the readout, in order. */
function parts(container: HTMLElement) {
  return {
    pounds: container.querySelector('.amount-pounds')?.textContent ?? null,
    sep: container.querySelector('.amount-sep')?.textContent ?? null,
    pence: container.querySelector('.amount-pence')?.textContent ?? null,
  };
}

/**
 * What a screen reader is handed for the live region: everything left once the
 * decorative split is removed. This is the string that must not change.
 */
function announced(container: HTMLElement) {
  const region = container.querySelector('[aria-live]');
  const clone = region?.cloneNode(true) as HTMLElement;
  for (const hidden of clone.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return clone.textContent;
}

describe('AmountDisplay', () => {
  it('splits the formatted amount into dominant pounds and demoted pence', () => {
    const { container } = render(<AmountDisplay value="1250" />);
    expect(parts(container)).toEqual({ pounds: '12', sep: '·', pence: '50' });
  });

  it.each([
    ['', '0', '00'],
    ['5', '0', '05'],
    ['50', '0', '50'],
    ['125', '1', '25'],
    ['1250', '12', '50'],
    ['12500', '125', '00'],
  ])('splits %j into %s pounds and %s pence', (value, pounds, pence) => {
    const { container } = render(<AmountDisplay value={value} />);
    expect(parts(container)).toEqual({ pounds, sep: '·', pence });
    // The split is a view of formatAmount's output, never its own formatting.
    expect(`${pounds}.${pence}`).toBe(formatAmount(value));
  });

  it('keeps the tenfold pair apart by size, not by a decimal point', () => {
    const twelveFifty = render(<AmountDisplay value="1250" />);
    const oneTwentyFive = render(<AmountDisplay value="12500" />);
    expect(parts(twelveFifty.container).pounds).toBe('12');
    expect(parts(oneTwentyFive.container).pounds).toBe('125');
  });

  it('announces one plain amount string, with no middot and no split parts', () => {
    const { container } = render(<AmountDisplay value="1250" />);
    expect(announced(container)).toBe('£12.50');
    expect(container.querySelector('[aria-live]')).toHaveAttribute('aria-live', 'polite');
    // The split spans are decoration, so they sit inside the hidden subtree.
    for (const part of ['.amount-pounds', '.amount-sep', '.amount-pence']) {
      expect(container.querySelector(part)?.closest('[aria-hidden="true"]')).not.toBeNull();
    }
    // One element carries the amount for assistive tech, and it reads plainly.
    expect(screen.getByText('£12.50')).toHaveClass('sr-only');
  });

  it('announces the empty readout the same way it always has', () => {
    const { container } = render(<AmountDisplay value="" />);
    expect(announced(container)).toBe('£0.00');
  });

  it('mutes the whole readout until a real amount is entered', () => {
    const { container: empty } = render(<AmountDisplay value="" />);
    expect(empty.querySelector('[aria-live]')).toHaveClass('text-muted');
    expect(empty.querySelector('[aria-live]')).toHaveClass('min-h-[52px]');

    const { container: typed } = render(<AmountDisplay value="1250" />);
    expect(typed.querySelector('[aria-live]')).toHaveClass('amount-live');

    // The £ must be coloured by the stylesheet, not by a utility: a `text-muted`
    // left here would out-specify `.amount-live .amount-sym` and quietly keep the
    // symbol grey in every accent.
    const symbol = typed.querySelector('.amount-sym');
    expect(symbol?.textContent).toBe('£');
    expect(symbol).not.toHaveClass('text-muted');
  });

  it('passes its className through to the readout', () => {
    const { container } = render(<AmountDisplay value="1250" className="col-start-2" />);
    expect(container.querySelector('[aria-live]')).toHaveClass('col-start-2');
  });
});
