import { cn } from '@/lib/cn';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Describes the choice for screen readers, e.g. "Fare category". */
  ariaLabel: string;
  disabled?: boolean;
}

/** A pill-style segmented control. Generic over its string value union. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  disabled = false,
}: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'flex gap-1.5 rounded-[var(--radius-seg)] bg-panel-2 p-[5px]',
        disabled && 'pointer-events-none opacity-40',
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex-1 rounded-[10px] px-2 py-[11px] text-[13.5px] font-[650] transition-all',
              active ? 'seg-active' : 'text-ink-2',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
