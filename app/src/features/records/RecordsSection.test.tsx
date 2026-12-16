import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Transaction } from '@/domain/transaction';
import { fare } from '@/test/fare';
import { ToastProvider } from '@/ui/ToastProvider';
import type * as RecordsCsv from './recordsCsv';

const { stateRef, saveMock } = vi.hoisted(() => ({
  stateRef: {
    current: { transactions: [] as readonly Transaction[], status: 'ready' as string },
  },
  saveMock: vi.fn<(filename: string, csv: string) => Promise<void>>(),
}));

vi.mock('@/data/transactions', () => ({ useTransactions: () => stateRef.current }));

vi.mock('./recordsCsv', async (importOriginal) => ({
  ...(await importOriginal<typeof RecordsCsv>()),
  saveCsv: saveMock,
}));

const { RecordsSection } = await import('./RecordsSection');

function renderSection(transactions: readonly Transaction[], status = 'ready') {
  stateRef.current = { transactions, status };
  return render(
    <ToastProvider>
      <RecordsSection />
    </ToastProvider>,
  );
}

const lastYear = fare({ id: 'old', date: '2026-03-01', amount: 30000.5 });
const thisYear = fare({ id: 'new', date: '2026-04-06', amount: 12 });

beforeEach(() => {
  saveMock.mockReset().mockResolvedValue(undefined);
});

describe('RecordsSection', () => {
  it('waits for the fares to load', () => {
    renderSection([], 'loading');
    expect(screen.getByText('Loading your fares…')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('says so when there are no fares', () => {
    renderSection([]);
    expect(screen.getByText('No fares yet.')).toBeInTheDocument();
  });

  it('lists each tax year with its takings, dates and trip count', () => {
    renderSection([
      thisYear,
      lastYear,
      fare({ date: '2026-03-02', amount: 1 }),
      fare({ date: '2026-03-03', amount: 60, type: 'expense', category: 'fuel' }),
    ]);
    const [newer, older] = screen.getAllByRole('listitem');
    expect(newer).toHaveTextContent('2026-27£12.00');
    expect(newer).toHaveTextContent('6 April 2026 to 5 April 2027 · 1 trip');
    expect(newer).not.toHaveTextContent('costs');
    expect(older).toHaveTextContent('2025-26£30,001.50');
    expect(older).toHaveTextContent('6 April 2025 to 5 April 2026 · 2 trips · £60.00 costs');
  });

  it("shares one tax year's records", async () => {
    const user = userEvent.setup();
    renderSection([thisYear, lastYear]);
    await user.click(screen.getByRole('button', { name: 'Share the 2025-26 fares' }));
    expect(saveMock).toHaveBeenCalledTimes(1);
    const [filename, csv] = saveMock.mock.calls[0] ?? [];
    expect(filename).toBe('taxi-fares-2025-26.csv');
    expect(csv).toContain(',old\r\n');
    expect(csv).not.toContain(',new\r\n');
  });

  it('shares every record as a backup', async () => {
    const user = userEvent.setup();
    renderSection([thisYear, lastYear]);
    await user.click(screen.getByRole('button', { name: 'Share every record, as a backup' }));
    const [filename, csv] = saveMock.mock.calls[0] ?? [];
    expect(filename).toBe('taxi-fares-all.csv');
    expect(csv).toContain(',old\r\n');
    expect(csv).toContain(',new\r\n');
  });

  it('tells the user when sharing fails', async () => {
    const user = userEvent.setup();
    saveMock.mockRejectedValue(new Error('denied'));
    renderSection([thisYear]);
    await user.click(screen.getByRole('button', { name: 'Share the 2026-27 fares' }));
    expect(await screen.findByText('Could not share the file')).toBeInTheDocument();
  });
});
