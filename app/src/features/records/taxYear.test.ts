import { describe, expect, it } from 'vitest';
import { fare } from '@/test/fare';
import { summariseTaxYears, taxYearOf } from './taxYear';

describe('taxYearOf', () => {
  it('starts the tax year on 6 April', () => {
    expect(taxYearOf('2026-04-05')).toBe(2025);
    expect(taxYearOf('2026-04-06')).toBe(2026);
    expect(taxYearOf('2026-01-01')).toBe(2025);
    expect(taxYearOf('2026-12-31')).toBe(2026);
  });
});

describe('summariseTaxYears', () => {
  it('returns no years for no records', () => {
    expect(summariseTaxYears([])).toEqual([]);
  });

  it('groups records by tax year, newest first, with HMRC labels and dates', () => {
    const years = summariseTaxYears([
      fare({ date: '2025-04-05', amount: 1 }),
      fare({ date: '2026-04-06', amount: 2 }),
      fare({ date: '2025-04-06', amount: 3 }),
    ]);
    expect(years.map((y) => [y.label, y.from, y.to, y.takings])).toEqual([
      ['2026-27', '2026-04-06', '2027-04-05', 2],
      ['2025-26', '2025-04-06', '2026-04-05', 3],
      ['2024-25', '2024-04-06', '2025-04-05', 1],
    ]);
  });

  it('pads the end year across a century', () => {
    expect(summariseTaxYears([fare({ date: '2099-05-01' })])[0]?.label).toBe('2099-00');
  });

  it('nets refund corrections, sums in pennies and leaves expenses out of takings', () => {
    const records = [
      fare({ date: '2025-06-01', amount: 0.1 }),
      fare({ date: '2025-06-01', amount: 0.2 }),
      fare({ date: '2025-06-02', amount: -0.05 }),
      fare({ date: '2025-06-03', amount: 40, type: 'expense', category: 'fuel' }),
    ];
    const [year] = summariseTaxYears(records);
    expect(year?.takings).toBe(0.25);
    expect(year?.fares).toBe(3);
    expect(year?.costs).toBe(40);
    expect(year?.records).toEqual(records);
  });
});
