import { cn } from '@/lib/cn';

interface ToastProps {
  message: string;
  visible: boolean;
}

/** A small confirmation toast, positioned above the tab bar. */
export function Toast({ message, visible }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'toast pointer-events-none absolute bottom-[96px] left-1/2 z-50 flex items-center gap-2 rounded-full px-[18px] py-2.5 text-[13px] font-bold',
        visible && 'is-visible',
      )}
    >
      <span aria-hidden="true">✓</span>
      <span>{message}</span>
    </div>
  );
}
