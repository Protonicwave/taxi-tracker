import { formatGBP } from '@/lib/currency';

export interface LedgerEntry {
  readonly label: string;
  readonly trips: number;
  /** Takings for the row, in GBP. */
  readonly amount: number;
}

interface LedgerProps {
  /** Rows in display order. */
  rows: readonly LedgerEntry[];
  totalTrips: number;
  /** Period total, in GBP. */
  totalAmount: number;
  totalLabel?: string;
}

const GRID = 'grid grid-cols-[1fr_48px_86px] items-center gap-2 px-0.5';

/**
 * A spreadsheet-style takings table: a period column, a trip count and a
 * takings figure, closed by a bold Total row. Figures are tabular monospace so
 * they line up in their columns.
 */
export function Ledger({ rows, totalTrips, totalAmount, totalLabel = 'Total' }: LedgerProps) {
  return (
    <div className="flex flex-col">
      <div className={`${GRID} border-b border-line pb-2`}>
        <span className="text-left text-[10px] font-bold tracking-[0.09em] text-muted uppercase">
          Period
        </span>
        <span className="text-right text-[10px] font-bold tracking-[0.09em] text-muted uppercase">
          Trips
        </span>
        <span className="text-right text-[10px] font-bold tracking-[0.09em] text-muted uppercase">
          Takings
        </span>
      </div>

      {rows.map((row) => (
        <div key={row.label} className={`${GRID} border-b border-line py-[11px]`}>
          <span className="text-[13.5px] font-semibold text-ink">{row.label}</span>
          <span className="mono text-right text-[13px] text-ink-2">{row.trips}</span>
          <span className="mono text-right text-[14px] font-bold text-ink">
            {formatGBP(row.amount)}
          </span>
        </div>
      ))}

      <div className={`${GRID} mt-0.5 border-t-[1.5px] border-ink pt-3`}>
        <span className="text-[13.5px] font-[750] text-ink">{totalLabel}</span>
        <span className="mono text-right text-[13px] text-ink-2">{totalTrips}</span>
        <span className="mono text-right text-[14px] font-bold text-amber">
          {formatGBP(totalAmount)}
        </span>
      </div>
    </div>
  );
}
