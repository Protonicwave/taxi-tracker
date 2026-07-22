import type { CSSProperties } from 'react';
import { CATEGORY_META, FARE_CATEGORIES } from '@/domain/category';
import type { FareCategory } from '@/domain/transaction';
import { accentVar } from '@/lib/accent';
import { cn } from '@/lib/cn';

interface CategoryChipsProps {
  value: FareCategory;
  onChange: (value: FareCategory) => void;
  /** Describes the choice for screen readers, e.g. "Fare category". */
  ariaLabel: string;
}

/**
 * The edit sheet's fare-category picker: one flat chip per category, each
 * carrying its accent as a small dot, with the selected chip tinted and
 * outlined in that accent. The add console keeps `Segmented` — this control
 * exists so a category fix reads as one small decision, not a console.
 */
export function CategoryChips({ value, onChange, ariaLabel }: CategoryChipsProps) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex gap-2">
      {FARE_CATEGORIES.map((category) => {
        const selected = category === value;
        return (
          <button
            key={category}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(category)}
            className={cn('cat-chip', selected && 'is-selected')}
            style={{ '--chip-accent': accentVar(CATEGORY_META[category].accent) } as CSSProperties}
          >
            <span aria-hidden="true" className="cat-chip-dot" />
            {CATEGORY_META[category].label}
          </button>
        );
      })}
    </div>
  );
}
