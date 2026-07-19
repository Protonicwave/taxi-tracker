import { useEffect, useMemo, useRef, useState } from 'react';
import type { Transaction } from '@/domain/transaction';
import { cn } from '@/lib/cn';
import { formatGBP } from '@/lib/currency';
import { formatMonthShort } from '@/lib/date';
import { PERIOD_LABEL } from './periodOptions';
import {
  computeStats,
  offsetOfKey,
  periodKeyAt,
  type StatsPeriod,
} from './statsSelection';

/** Short month abbreviations ("Jan"…"Dec") via the app's locale-aware helper. */
const MONTH_ABBR = Array.from({ length: 12 }, (_, month) =>
  formatMonthShort(new Date(2001, month, 1)),
);

interface PeriodNavProps {
  period: StatsPeriod;
  /** Which period is shown: 0 is the current one, higher steps into the past. */
  offset: number;
  /** The stepper's centre label, e.g. "This week" or "June 2026". */
  label: string;
  /** The furthest-back offset that still holds fares (the back-arrow limit). */
  maxOffset: number;
  /** Canonical keys of every period of this grain that holds fares, ascending. */
  periodsWithData: readonly string[];
  /** The driver's local "today" as `YYYY-MM-DD`. */
  today: string;
  /** Live stream, for the picker's per-period totals. */
  transactions: readonly Transaction[];
  onOffsetChange: (offset: number) => void;
}

/**
 * Period navigation beneath the Week/Month/Year grain control: a `‹ label ›`
 * stepper for one period at a time (never into the future, stopping at the
 * earliest data), and a tap-to-open calendar picker to jump to any period. All
 * bounds and greying come from the pure selection layer (`computeBounds`,
 * `periodKeyAt`, `offsetOfKey`); selecting a period just sets the offset that
 * drives the whole screen.
 */
export function PeriodNav({
  period,
  offset,
  label,
  maxOffset,
  periodsWithData,
  today,
  transactions,
  onOffsetChange,
}: PeriodNavProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="stats-stepper" role="group" aria-label="Choose which period">
        <button
          type="button"
          className="stats-step-arrow"
          aria-label="Previous period"
          disabled={offset >= maxOffset}
          onClick={() => onOffsetChange(offset + 1)}
        >
          ‹
        </button>
        <button
          type="button"
          className="stats-steplabel"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <span>{label}</span>
          <span className="caret" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              width="12"
              height="12"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </span>
        </button>
        <button
          type="button"
          className="stats-step-arrow"
          aria-label="Next period"
          disabled={offset <= 0}
          onClick={() => onOffsetChange(offset - 1)}
        >
          ›
        </button>
      </div>

      {open ? (
        <PeriodPicker
          period={period}
          offset={offset}
          today={today}
          transactions={transactions}
          periodsWithData={periodsWithData}
          onSelect={onOffsetChange}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

interface PeriodPickerProps {
  period: StatsPeriod;
  offset: number;
  today: string;
  transactions: readonly Transaction[];
  periodsWithData: readonly string[];
  onSelect: (offset: number) => void;
  onClose: () => void;
}

/** The (year, month-index) a period key maps to; month is null for the year grain. */
function keyYearMonth(period: StatsPeriod, key: string): { year: number; month: number | null } {
  const year = Number(key.slice(0, 4));
  // Week keys are the week's Monday, so a week is filed under its Monday's month.
  return period === 'year' ? { year, month: null } : { year, month: Number(key.slice(5, 7)) - 1 };
}

/** `YYYY-MM` for a year and 0-based month, matching the month grain's key. */
function ymOf(year: number, month: number): string {
  return `${String(year)}-${String(month + 1).padStart(2, '0')}`;
}

/**
 * The bottom-sheet calendar picker. Month/year grains open a 12-month grid (or a
 * year list for the year grain); the week grain drills month then week. Empty and
 * future periods are disabled, the current selection is highlighted, and "Back to
 * this period" plus a backdrop tap dismiss it. Keyboard-operable with a focus trap
 * and Escape, mirroring the app's edit sheet.
 */
function PeriodPicker({
  period,
  offset,
  today,
  transactions,
  periodsWithData,
  onSelect,
  onClose,
}: PeriodPickerProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const todayYear = Number(today.slice(0, 4));
  const todayMonth = Number(today.slice(5, 7)) - 1;
  const selected = keyYearMonth(period, periodKeyAt(period, offset, today));

  const [pickerYear, setPickerYear] = useState(selected.year);
  const [drillMonth, setDrillMonth] = useState<number | null>(null);

  // Focus trap + Escape + scroll lock, matching TripEditSheet, so keyboard and
  // screen-reader users cannot wander into the inert screen behind the sheet.
  useEffect(() => {
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialog?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || dialog === null) return;
      const focusable = dialog.querySelectorAll<HTMLElement>(
        'button:not(:disabled), [href], [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (first === undefined || last === undefined) return;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    const { body } = document;
    const previousOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, []);

  // Which (year, month) cells hold fares, and the year range the grid can page.
  const dataMonths = useMemo(() => {
    const set = new Set<string>();
    for (const key of periodsWithData) {
      const ym = keyYearMonth(period, key);
      if (ym.month !== null) set.add(`${String(ym.year)}-${String(ym.month)}`);
    }
    return set;
  }, [periodsWithData, period]);

  const { minYear, maxYear } = useMemo(() => {
    let min = todayYear;
    for (const key of periodsWithData) min = Math.min(min, keyYearMonth(period, key).year);
    return { minYear: min, maxYear: todayYear };
  }, [periodsWithData, period, todayYear]);

  // Year list (year grain) and week list (week drill) carry per-period totals.
  const yearItems = useMemo(() => {
    if (period !== 'year') return [];
    return [...periodsWithData]
      .map(Number)
      .sort((a, b) => b - a)
      .map((year) => {
        const itemOffset = offsetOfKey('year', String(year), today);
        return { year, itemOffset, total: computeStats(transactions, 'year', { offset: itemOffset, today }).total };
      });
  }, [period, periodsWithData, transactions, today]);

  const weekItems = useMemo(() => {
    if (period !== 'week' || drillMonth === null) return [];
    return [...periodsWithData]
      .filter((key) => {
        const ym = keyYearMonth('week', key);
        return ym.year === pickerYear && ym.month === drillMonth;
      })
      .sort((a, b) => (a < b ? 1 : -1))
      .map((key) => {
        const itemOffset = offsetOfKey('week', key, today);
        const summary = computeStats(transactions, 'week', { offset: itemOffset, today });
        return { key, itemOffset, total: summary.total, trips: summary.trips, title: summary.ledgerTitle };
      });
  }, [period, drillMonth, pickerYear, periodsWithData, transactions, today]);

  const jump = (itemOffset: number) => {
    onSelect(itemOffset);
    onClose();
  };

  const inWeekDrill = period === 'week' && drillMonth !== null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      <button
        type="button"
        aria-label="Close period picker"
        onClick={onClose}
        className="stats-picker-bg absolute inset-0 cursor-default"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Choose period"
        tabIndex={-1}
        className="stats-picker-sheet relative mx-auto w-full max-w-[440px] rounded-t-[24px] bg-panel px-4 pt-4 pb-5 outline-none"
      >
        {inWeekDrill ? (
          <button type="button" className="stats-pk-back" onClick={() => setDrillMonth(null)}>
            ‹ Months
          </button>
        ) : null}

        {period === 'year' ? (
          <div className="stats-pk-list">
            {yearItems.map((item) => {
              const on = item.itemOffset === offset;
              return (
                <button
                  key={item.year}
                  type="button"
                  className={cn('stats-pk-item', on && 'on')}
                  aria-pressed={on}
                  onClick={() => jump(item.itemOffset)}
                >
                  <span>{item.itemOffset === 0 ? PERIOD_LABEL.year : String(item.year)}</span>
                  <span className="sub mono">{formatGBP(item.total)}</span>
                </button>
              );
            })}
          </div>
        ) : inWeekDrill ? (
          <div className="stats-pk-list">
            {weekItems.map((item) => {
              const on = item.itemOffset === offset;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={cn('stats-pk-item', on && 'on')}
                  aria-pressed={on}
                  onClick={() => jump(item.itemOffset)}
                >
                  <span>{item.itemOffset === 0 ? PERIOD_LABEL.week : item.title}</span>
                  <span className="sub mono">
                    {formatGBP(item.total)} · {item.trips} {item.trips === 1 ? 'trip' : 'trips'}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <div className="stats-pk-head">
              <button
                type="button"
                className="stats-pk-nav"
                aria-label="Previous year"
                disabled={pickerYear <= minYear}
                onClick={() => setPickerYear((year) => year - 1)}
              >
                ‹
              </button>
              <div className="stats-pk-title">{pickerYear}</div>
              <button
                type="button"
                className="stats-pk-nav"
                aria-label="Next year"
                disabled={pickerYear >= maxYear}
                onClick={() => setPickerYear((year) => year + 1)}
              >
                ›
              </button>
            </div>
            <div className="stats-pk-grid">
              {MONTH_ABBR.map((abbr, month) => {
                const has = dataMonths.has(`${String(pickerYear)}-${String(month)}`);
                const future = pickerYear > todayYear || (pickerYear === todayYear && month > todayMonth);
                const on = pickerYear === selected.year && month === selected.month;
                return (
                  <button
                    key={abbr}
                    type="button"
                    className={cn('stats-pk-cell', on && 'on')}
                    aria-pressed={on}
                    // The current selection stays tappable even if that period holds
                    // no fares yet; every other empty or future month is disabled.
                    disabled={future || (!has && !on)}
                    onClick={() =>
                      period === 'week'
                        ? setDrillMonth(month)
                        : jump(offsetOfKey('month', ymOf(pickerYear, month), today))
                    }
                  >
                    {abbr}
                  </button>
                );
              })}
            </div>
          </>
        )}

        <button type="button" className="stats-pk-now" onClick={() => jump(0)}>
          Back to this {period}
        </button>
      </div>
    </div>
  );
}
