import { CATEGORY_META } from '@/domain/category';
import type { FareCategory } from '@/domain/transaction';
import { accentVar } from '@/lib/accent';
import { parseAmount } from './amount';

interface AmountRuleProps {
  /** The in-progress pennies string. */
  value: string;
  category: FareCategory;
}

/** The underline beneath the amount, in the category accent once one is set. */
export function AmountRule({ value, category }: AmountRuleProps) {
  const active = parseAmount(value) !== null;
  return (
    <div
      aria-hidden="true"
      className="amount-rule"
      style={
        active ? { width: 64, background: accentVar(CATEGORY_META[category].accent) } : undefined
      }
    />
  );
}
