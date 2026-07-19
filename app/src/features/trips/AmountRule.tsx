import { CATEGORY_META } from '@/domain/category';
import type { FareCategory } from '@/domain/transaction';
import { accentVar } from '@/lib/accent';
import { parseAmount } from './amount';

interface AmountRuleProps {
  /** The in-progress pennies string; the rule stays muted and short until real. */
  value: string;
  /** The selected category, whose accent the rule takes once an amount is entered. */
  category: FareCategory;
}

/**
 * The short underline beneath the amount readout. It is narrow and muted until a
 * real amount is entered, then widens and recolours to the selected category's
 * accent — tying the amount to the category on the input console.
 */
export function AmountRule({ value, category }: AmountRuleProps) {
  const active = parseAmount(value) !== null;
  return (
    <div
      aria-hidden="true"
      className="amount-rule"
      style={active ? { width: 64, background: accentVar(CATEGORY_META[category].accent) } : undefined}
    />
  );
}
