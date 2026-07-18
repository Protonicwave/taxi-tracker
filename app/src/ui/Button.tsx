import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

type ButtonProps = ComponentProps<'button'> & {
  /** `primary` is the amber Add button; `ghost` is a quiet outlined action. */
  variant?: 'primary' | 'ghost';
};

/** Full-width action button. Defaults to the primary amber style. */
export function Button({ variant = 'primary', className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'w-full rounded-[var(--radius-btn)] p-[17px] text-[17px] font-[750] tracking-[0.01em]',
        variant === 'primary' && 'add-button',
        variant === 'ghost' &&
          'border border-line bg-panel text-ink transition-colors active:bg-panel-2',
        className,
      )}
      {...props}
    />
  );
}
