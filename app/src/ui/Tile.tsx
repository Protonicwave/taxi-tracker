import { cn } from '@/lib/cn';

interface TileProps {
  /** Eyebrow label, e.g. "Trips". */
  label: string;
  /** The headline figure. */
  value: string;
  /** Optional supporting line beneath the value. */
  caption?: string;
  tone?: 'default' | 'net';
}

/** A single stat card: label, figure and optional caption. */
export function Tile({ label, value, caption, tone = 'default' }: TileProps) {
  return (
    <div className="rounded-[var(--radius-tile)] border border-line bg-panel p-[14px]">
      <p className="text-[11px] font-bold tracking-[0.1em] text-muted uppercase">{label}</p>
      <p
        className={cn(
          'mono mt-1.5 text-[26px] font-bold tracking-[-0.02em]',
          tone === 'net' && 'text-green',
        )}
      >
        {value}
      </p>
      {caption ? <p className="mt-[3px] text-[11.5px] font-medium text-ink-2">{caption}</p> : null}
    </div>
  );
}
