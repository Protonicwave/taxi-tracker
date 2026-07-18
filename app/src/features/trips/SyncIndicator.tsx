import type { TransactionsStatus } from '@/data/transactions';
import { cn } from '@/lib/cn';

interface SyncIndicatorProps {
  status: TransactionsStatus;
  /** Serving from the offline cache, not confirmed by the server. */
  fromCache: boolean;
  /** Local writes not yet acknowledged by the server. */
  pendingWrites: boolean;
}

type SyncTone = 'good' | 'quiet' | 'bad';

interface SyncView {
  label: string;
  tone: SyncTone;
}

const TONE_PILL: Record<SyncTone, string> = {
  good: 'bg-[color-mix(in_srgb,var(--color-green)_12%,transparent)] text-green',
  quiet: 'bg-panel-2 text-ink-2',
  bad: 'bg-[color-mix(in_srgb,var(--color-red)_12%,transparent)] text-red',
};

const TONE_DOT: Record<SyncTone, string> = {
  good: 'bg-green',
  quiet: 'bg-muted',
  bad: 'bg-red',
};

/** Map the live data state to a short, reassuring status for the driver. */
function toView(status: TransactionsStatus, fromCache: boolean, pendingWrites: boolean): SyncView {
  if (status === 'error') return { label: 'Sync error', tone: 'bad' };
  if (status === 'loading') return { label: 'Loading', tone: 'quiet' };
  if (pendingWrites) return { label: 'Saving', tone: 'quiet' };
  if (fromCache) return { label: 'Offline', tone: 'quiet' };
  return { label: 'Saved', tone: 'good' };
}

/**
 * The small header pill mirroring the mockup's sync chip. Its whole point is
 * reassurance: entries are held locally and sync when the connection returns,
 * so offline and pending both read as calm, not alarming.
 */
export function SyncIndicator({ status, fromCache, pendingWrites }: SyncIndicatorProps) {
  const { label, tone } = toView(status, fromCache, pendingWrites);
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-[5px] text-[11.5px] font-[650]',
        TONE_PILL[tone],
      )}
    >
      <span className={cn('h-[7px] w-[7px] rounded-full', TONE_DOT[tone])} aria-hidden="true" />
      {label}
    </span>
  );
}
