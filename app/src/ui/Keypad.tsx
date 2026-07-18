import { cn } from '@/lib/cn';

export type KeypadKey =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '.'
  | 'back';

interface KeyDef {
  key: KeypadKey;
  label: string;
  ariaLabel: string;
  isBack?: boolean;
}

const KEYS: readonly KeyDef[] = [
  ...(['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const).map((digit) => ({
    key: digit,
    label: digit,
    ariaLabel: digit,
  })),
  { key: '.', label: '.', ariaLabel: 'Decimal point' },
  { key: '0', label: '0', ariaLabel: '0' },
  { key: 'back', label: '⌫', ariaLabel: 'Delete last digit', isBack: true },
];

interface KeypadProps {
  onKey: (key: KeypadKey) => void;
}

/** A 3x4 numeric keypad. Presentational: the parent owns the amount and its rules. */
export function Keypad({ onKey }: KeypadProps) {
  return (
    <div role="group" aria-label="Amount keypad" className="grid grid-cols-3 gap-[9px]">
      {KEYS.map((def) => (
        <button
          key={def.key}
          type="button"
          aria-label={def.ariaLabel}
          onClick={() => onKey(def.key)}
          className={cn(
            'keypad-key mono rounded-[var(--radius-key)] py-[15px] text-[23px] font-semibold text-ink',
            def.isBack && 'text-ink-2',
          )}
        >
          {def.label}
        </button>
      ))}
    </div>
  );
}
