import { useCallback, useMemo, useRef, useState } from 'react';
import { useDayBoundary } from '@/data/day-boundary';
import { addCost, deleteFare, useTransactions } from '@/data/transactions';
import { CATEGORY_META, COST_CATEGORIES } from '@/domain/category';
import type { CostCategory } from '@/domain/transaction';
import { summariseTaxYear, taxYearOf } from '@/features/records/taxYear';
import { SettingsGear } from '@/features/settings/SettingsGear';
import { AmountDisplay } from '@/features/trips/AmountDisplay';
import { applyKey, parseAmount } from '@/features/trips/amount';
import { SyncIndicator } from '@/features/trips/SyncIndicator';
import { accentVar } from '@/lib/accent';
import { formatGBP } from '@/lib/currency';
import { formatDayMonth, parseISODate } from '@/lib/date';
import { playSound } from '@/lib/sfx';
import { useShiftNow } from '@/lib/useShiftNow';
import { Button } from '@/ui/Button';
import { Keypad, type KeypadKey } from '@/ui/Keypad';
import { Segmented, type SegmentedOption } from '@/ui/Segmented';
import { Tile } from '@/ui/Tile';
import { useShowToast } from '@/ui/toast-context';

const COST_OPTIONS: readonly SegmentedOption<CostCategory>[] = COST_CATEGORIES.map((category) => ({
  value: category,
  label: CATEGORY_META[category].label,
}));

const ACCENT = accentVar('red');

/**
 * Logs running costs for the tax return. Writes are optimistic, with the same
 * feedback as fares on the Today tab: only a rejected write is reported.
 */
export function CostsScreen() {
  const { transactions, status, fromCache, pendingWrites } = useTransactions();
  const { boundaryMinutes } = useDayBoundary();
  const { day } = useShiftNow(boundaryMinutes);
  const year = useMemo(() => {
    const startYear = taxYearOf(day);
    return summariseTaxYear(
      startYear,
      transactions.filter((t) => taxYearOf(t.date) === startYear),
    );
  }, [transactions, day]);
  const costs = year.records.filter((t) => t.type === 'expense');

  const [category, setCategory] = useState<CostCategory>('fuel');
  const [amount, setAmount] = useState('');
  const trayRef = useRef<HTMLDivElement | null>(null);
  const setPadBusy = useCallback((busy: boolean) => {
    trayRef.current?.classList.toggle('is-busy', busy);
  }, []);
  const pressKey = useCallback((key: KeypadKey) => {
    setAmount((current) => applyKey(current, key));
  }, []);
  const show = useShowToast();

  const persist = (op: Promise<void>, failMessage: string) => {
    op.catch(() => {
      show(failMessage);
      playSound('failed');
    });
  };

  const value = parseAmount(amount);

  const save = (cost: number) => {
    setAmount('');
    persist(addCost({ date: day, amount: cost, category }), 'Could not save cost');
    show('Cost saved');
    playSound('saved');
  };

  const remove = (id: string) => {
    persist(deleteFare(id), 'Could not delete cost');
    show('Deleted');
    playSound('deleted');
  };

  return (
    <>
      <header className="flex items-center justify-between px-0.5 pt-1 pb-2">
        <div className="text-[14px] font-[650] text-ink">
          Costs
          <small className="mt-px block text-[11px] font-semibold tracking-[0.02em] text-muted">
            Tax year {year.label}
          </small>
        </div>
        <div className="flex items-center gap-1.5">
          <SyncIndicator status={status} fromCache={fromCache} pendingWrites={pendingWrites} />
          <SettingsGear />
        </div>
      </header>

      <Tile
        label="Costs this tax year"
        value={formatGBP(year.costs)}
        caption={`Since ${formatDayMonth(parseISODate(year.from))} · takings ${formatGBP(year.takings)}`}
      />

      <section
        aria-label="Log a cost"
        className="input-console mt-2 flex flex-col rounded-[var(--radius-console)] px-3.5 pt-3 pb-[15px]"
      >
        <Segmented
          ariaLabel="Cost type"
          options={COST_OPTIONS}
          value={category}
          onChange={setCategory}
        />
        <AmountDisplay value={amount} className="mt-2.5 mb-1" />
        {/* `setPadBusy` toggles `is-busy` on this node directly, so className
            must stay constant or a render will wipe it mid-press. */}
        <div ref={trayRef} className="keypad-tray console-tray">
          <Keypad onKey={pressKey} accent={ACCENT} onBusyChange={setPadBusy} />
        </div>
        <Button
          disabled={value === null}
          onClick={value === null ? undefined : () => save(value)}
          className="mt-3"
        >
          Save cost
        </Button>
      </section>

      <h2 className="mx-0.5 mt-4 mb-2 text-[11px] font-extrabold tracking-[0.16em] text-ink-2 uppercase">
        This tax year
      </h2>
      {status !== 'ready' ? (
        <p className="mx-0.5 text-[12.5px] font-semibold text-muted">Loading your costs…</p>
      ) : costs.length === 0 ? (
        <p className="mx-0.5 text-[12.5px] leading-[1.45] font-semibold text-muted">
          No costs yet. Save fuel and other running costs here, ready for your tax return.
        </p>
      ) : (
        <ul className="flex flex-col gap-2 pb-2">
          {costs.map((cost) => {
            const label = CATEGORY_META[cost.category].label;
            const date = formatDayMonth(parseISODate(cost.date));
            return (
              <li
                key={cost.id}
                className="flex items-center justify-between gap-3 rounded-[var(--radius-tile)] border border-line bg-panel px-[14px] py-[10px]"
              >
                <div className="flex min-w-0 flex-col gap-px">
                  <span className="text-[14px] font-[750] text-ink">{label}</span>
                  <span className="text-[12px] font-semibold text-muted">{date}</span>
                </div>
                <span className="mono ml-auto text-[15px] font-bold">{formatGBP(cost.amount)}</span>
                <button
                  type="button"
                  aria-label={`Delete the ${formatGBP(cost.amount)} ${label} cost on ${date}`}
                  onClick={() => remove(cost.id)}
                  className="shrink-0 rounded-xl border-[1.5px] border-line bg-panel px-[11px] py-[7px] text-[12.5px] font-[750] text-red"
                >
                  Delete
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
