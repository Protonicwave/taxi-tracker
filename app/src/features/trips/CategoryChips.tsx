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

/** The edit sheet's category picker. The add console uses `Segmented`. */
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
