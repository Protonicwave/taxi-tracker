import type { Transaction } from '@/domain/transaction';

/** A UK tax year runs from 6 April to 5 April and is named by its start. */
export interface TaxYearSummary {
  readonly startYear: number;
  /** `2025-26`, as HMRC writes it. */
  readonly label: string;
  readonly from: string;
  readonly to: string;
  /** Fare income in GBP, net of the refund corrections in the import. */
  readonly takings: number;
  readonly fares: number;
  /** Expenses in GBP. */
  readonly costs: number;
  readonly records: readonly Transaction[];
}

export function taxYearOf(date: string): number {
  const year = Number(date.slice(0, 4));
  return date.slice(5) >= '04-06' ? year : year - 1;
}

export function summariseTaxYear(
  startYear: number,
  records: readonly Transaction[],
): TaxYearSummary {
  let pennies = 0;
  let costPennies = 0;
  let fares = 0;
  for (const record of records) {
    if (record.type === 'expense') {
      costPennies += Math.round(record.amount * 100);
      continue;
    }
    pennies += Math.round(record.amount * 100);
    fares += 1;
  }
  return {
    startYear,
    label: `${String(startYear)}-${String((startYear + 1) % 100).padStart(2, '0')}`,
    from: `${String(startYear)}-04-06`,
    to: `${String(startYear + 1)}-04-05`,
    takings: pennies / 100,
    fares,
    costs: costPennies / 100,
    records,
  };
}

/** Every tax year that holds a record, newest first. */
export function summariseTaxYears(transactions: readonly Transaction[]): TaxYearSummary[] {
  const byYear = new Map<number, Transaction[]>();
  for (const transaction of transactions) {
    const year = taxYearOf(transaction.date);
    const records = byYear.get(year);
    if (records) records.push(transaction);
    else byYear.set(year, [transaction]);
  }
  return [...byYear.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, records]) => summariseTaxYear(year, records));
}
