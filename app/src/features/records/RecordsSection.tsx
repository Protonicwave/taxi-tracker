import { useMemo } from 'react';
import type { Transaction } from '@/domain/transaction';
import { useTransactions } from '@/data/transactions';
import { formatGBP } from '@/lib/currency';
import { formatDayMonth, parseISODate } from '@/lib/date';
import { useShowToast } from '@/ui/toast-context';
import { saveCsv, toCsv } from './recordsCsv';
import { summariseTaxYears } from './taxYear';

const EYEBROW = 'mx-0.5 mb-1 text-[11px] font-extrabold tracking-[0.16em] text-ink-2 uppercase';
const CAPTION = 'mx-0.5 text-[12px] leading-[1.45] font-semibold text-muted';
const SHARE_BUTTON =
  'shrink-0 rounded-xl border-[1.5px] border-line bg-panel px-[13px] py-[9px] text-[12.5px] font-[750] text-ink';

function formatDate(iso: string): string {
  return `${formatDayMonth(parseISODate(iso))} ${iso.slice(0, 4)}`;
}

/** Takings per UK tax year, and each year's records as a CSV file. */
export function RecordsSection() {
  const { transactions, status } = useTransactions();
  const showToast = useShowToast();
  const years = useMemo(() => summariseTaxYears(transactions), [transactions]);

  async function share(filename: string, records: readonly Transaction[]) {
    try {
      await saveCsv(filename, toCsv(records));
    } catch {
      showToast('Could not share the file');
    }
  }

  return (
    <div className="mt-[18px] border-t border-line pt-3.5">
      <p className={EYEBROW}>Tax years</p>
      <p className={`${CAPTION} mb-[11px]`}>
        Takings from 6 April to 5 April, for your tax return. Share a year to send its fares as a
        spreadsheet file.
      </p>
      {status !== 'ready' ? (
        <p className={CAPTION}>Loading your fares…</p>
      ) : years.length === 0 ? (
        <p className={CAPTION}>No fares yet.</p>
      ) : (
        <>
          <ul className="flex flex-col gap-2.5">
            {years.map((year) => (
              <li key={year.startYear} className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-px">
                  <span className="text-[14px] font-[750] text-ink">
                    {year.label}
                    <span className="mono ml-2">{formatGBP(year.takings)}</span>
                  </span>
                  <span className="text-[12px] font-semibold text-muted">
                    {formatDate(year.from)} to {formatDate(year.to)} · {year.fares}{' '}
                    {year.fares === 1 ? 'trip' : 'trips'}
                    {year.costs > 0 && ` · ${formatGBP(year.costs)} costs`}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={`Share the ${year.label} fares`}
                  onClick={() => void share(`taxi-fares-${year.label}.csv`, year.records)}
                  className={SHARE_BUTTON}
                >
                  Share
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => void share('taxi-fares-all.csv', transactions)}
            className={`${SHARE_BUTTON} mt-3.5 w-full`}
          >
            Share every record, as a backup
          </button>
        </>
      )}
    </div>
  );
}
