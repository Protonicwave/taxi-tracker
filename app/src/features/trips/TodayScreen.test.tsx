import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TransactionsState } from '@/data/transactions';
import type { Transaction } from '@/domain/transaction';
import { toISODate } from '@/lib/date';
import { ToastProvider } from '@/ui/ToastProvider';

const { addFareMock, editFareMock, deleteFareMock, stateRef } = vi.hoisted(() => ({
  addFareMock: vi.fn(() => Promise.resolve()),
  editFareMock: vi.fn(() => Promise.resolve()),
  deleteFareMock: vi.fn(() => Promise.resolve()),
  stateRef: { current: undefined as unknown as TransactionsState },
}));

vi.mock('@/data/transactions', () => ({
  useTransactions: () => stateRef.current,
  addFare: addFareMock,
  editFare: editFareMock,
  deleteFare: deleteFareMock,
}));

// The account menu needs the auth context, which is irrelevant to this screen.
vi.mock('@/features/auth/AccountMenu', () => ({ AccountMenu: () => null }));

// Imported after the mocks are registered so the component picks them up.
const { TodayScreen } = await import('./TodayScreen');

const TODAY = toISODate(new Date());

function tx(overrides: Partial<Transaction> & Pick<Transaction, 'id'>): Transaction {
  return {
    date: TODAY,
    amount: 10,
    type: 'income',
    category: 'standard_fare',
    createdAt: new Date(),
    note: '',
    ...overrides,
  };
}

function setState(partial: Partial<TransactionsState>): void {
  stateRef.current = {
    transactions: [],
    status: 'ready',
    fromCache: false,
    pendingWrites: false,
    droppedCount: 0,
    error: null,
    ...partial,
  };
}

function renderScreen() {
  return render(
    <ToastProvider>
      <TodayScreen />
    </ToastProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  setState({
    transactions: [
      tx({ id: 'b', amount: 12.5 }),
      tx({ id: 'a', amount: 8, category: 'school_run' }),
    ],
  });
});

describe('TodayScreen', () => {
  it('shows today’s takings and entries from the data layer', () => {
    renderScreen();
    expect(screen.getByText('20.50')).toBeInTheDocument(); // meter total
    expect(screen.getByText('2 trips')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Standard Fare of £12.50' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit School Run of £8.00' })).toBeInTheDocument();
  });

  it('logs a fare through addFare and keeps the keypad ready', async () => {
    const user = userEvent.setup();
    renderScreen();

    // Card-machine entry: digits fill from the right as pennies, so 5 then 0 is £0.50.
    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(screen.getByRole('button', { name: 'Add trip' }));

    expect(addFareMock).toHaveBeenCalledWith({
      date: TODAY,
      amount: 0.5,
      category: 'standard_fare',
    });
    expect(screen.getByText('Trip added')).toBeInTheDocument();
  });

  it('deletes a fare through deleteFare', async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole('button', { name: 'Delete School Run of £8.00' }));
    expect(deleteFareMock).toHaveBeenCalledWith('a');
  });

  it('edits a fare through the sheet', async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole('button', { name: 'Edit Standard Fare of £12.50' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit trip' });
    expect(dialog).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(editFareMock).toHaveBeenCalledWith('b', { amount: 12.5, category: 'standard_fare' });
  });

  it('shows loading and error states', () => {
    setState({ transactions: [], status: 'loading' });
    const { rerender } = renderScreen();
    expect(screen.getByText(/loading today/i)).toBeInTheDocument();

    setState({ transactions: [], status: 'error', error: new Error('nope') });
    rerender(
      <ToastProvider>
        <TodayScreen />
      </ToastProvider>,
    );
    expect(screen.getByText(/can.t load your trips/i)).toBeInTheDocument();
  });
});
