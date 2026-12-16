import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TransactionsState } from '@/data/transactions';
import { fare } from '@/test/fare';
import { ToastProvider } from '@/ui/ToastProvider';

const { addCostMock, deleteFareMock, playSoundMock, stateRef } = vi.hoisted(() => ({
  addCostMock: vi.fn(() => Promise.resolve()),
  deleteFareMock: vi.fn(() => Promise.resolve()),
  playSoundMock: vi.fn<(name: string) => void>(),
  stateRef: { current: undefined as unknown as TransactionsState },
}));

vi.mock('@/data/transactions', () => ({
  useTransactions: () => stateRef.current,
  addCost: addCostMock,
  deleteFare: deleteFareMock,
}));
vi.mock('@/data/day-boundary', () => ({
  useDayBoundary: () => ({ boundaryMinutes: 0, status: 'ready', error: null }),
}));
vi.mock('@/features/settings/SettingsGear', () => ({ SettingsGear: () => null }));
vi.mock('@/lib/sfx', () => ({ playSound: playSoundMock }));

const { CostsScreen } = await import('./CostsScreen');

function renderScreen(partial: Partial<TransactionsState> = {}) {
  stateRef.current = {
    transactions: [],
    status: 'ready',
    fromCache: false,
    pendingWrites: false,
    droppedCount: 0,
    error: null,
    ...partial,
  };
  return render(
    <ToastProvider>
      <CostsScreen />
    </ToastProvider>,
  );
}

const fuel = fare({
  id: 'fuel',
  date: '2026-07-20',
  amount: 45.2,
  type: 'expense',
  category: 'fuel',
});
const insurance = fare({
  id: 'insurance',
  date: '2026-05-01',
  amount: 900,
  type: 'expense',
  category: 'other_cost',
});
const lastYearCost = fare({ date: '2026-04-05', amount: 70, type: 'expense', category: 'fuel' });
const takings = fare({ date: '2026-07-21', amount: 120 });

async function typeAmount(user: ReturnType<typeof userEvent.setup>, digits: string) {
  for (const digit of digits) await user.click(screen.getByRole('button', { name: digit }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 6, 24, 12, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('CostsScreen', () => {
  it("totals this tax year's costs and lists them newest first", () => {
    renderScreen({ transactions: [fuel, takings, insurance, lastYearCost] });
    expect(screen.getByText('Tax year 2026-27')).toBeInTheDocument();
    expect(screen.getByText('£945.20')).toBeInTheDocument();
    expect(screen.getByText('Since 6 April · takings £120.00')).toBeInTheDocument();
    const rows = screen.getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Fuel20 July£45.20Delete',
      'Other1 May£900.00Delete',
    ]);
  });

  it('waits for the records to load', () => {
    renderScreen({ status: 'loading' });
    expect(screen.getByText('Loading your costs…')).toBeInTheDocument();
  });

  it('says so when there are no costs yet', () => {
    renderScreen({ transactions: [takings, lastYearCost] });
    expect(screen.getByText(/No costs yet/)).toBeInTheDocument();
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('saves a fuel cost on the working day and clears the amount', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
    renderScreen();
    const save = screen.getByRole('button', { name: 'Save cost' });
    expect(save).toBeDisabled();
    await typeAmount(user, '4520');
    await user.click(save);
    expect(addCostMock).toHaveBeenCalledWith({
      date: '2026-07-24',
      amount: 45.2,
      category: 'fuel',
    });
    expect(screen.getByText('Cost saved')).toBeInTheDocument();
    expect(playSoundMock).toHaveBeenCalledWith('saved');
    expect(save).toBeDisabled();
  });

  it('saves an other cost when Other is chosen', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
    renderScreen();
    await user.click(screen.getByRole('button', { name: 'Other' }));
    await typeAmount(user, '9');
    await user.click(screen.getByRole('button', { name: 'Save cost' }));
    expect(addCostMock).toHaveBeenCalledWith({
      date: '2026-07-24',
      amount: 0.09,
      category: 'other_cost',
    });
  });

  it('reports a save that fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
    addCostMock.mockRejectedValueOnce(new Error('denied'));
    renderScreen();
    await typeAmount(user, '1');
    await user.click(screen.getByRole('button', { name: 'Save cost' }));
    expect(await screen.findByText('Could not save cost')).toBeInTheDocument();
    expect(playSoundMock).toHaveBeenCalledWith('failed');
  });

  it('deletes a cost, and reports a delete that fails', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
    renderScreen({ transactions: [fuel] });
    const row = screen.getByRole('listitem');
    await user.click(
      within(row).getByRole('button', { name: 'Delete the £45.20 Fuel cost on 20 July' }),
    );
    expect(deleteFareMock).toHaveBeenCalledWith('fuel');
    expect(screen.getByText('Deleted')).toBeInTheDocument();
    expect(playSoundMock).toHaveBeenCalledWith('deleted');

    deleteFareMock.mockRejectedValueOnce(new Error('denied'));
    await user.click(within(row).getByRole('button', { name: /Delete the/ }));
    expect(await screen.findByText('Could not delete cost')).toBeInTheDocument();
  });
});
