import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TransactionsState } from '@/data/transactions';
import type * as TransactionsModule from '@/data/transactions';

const SHARED_STATE: TransactionsState = {
  transactions: [],
  status: 'ready',
  fromCache: false,
  pendingWrites: false,
  droppedCount: 0,
  error: null,
};

// Stub only the Firestore-opening hook so the provider does not touch the SDK;
// the real `useTransactions` consumer (which reads the context) is kept.
vi.mock('@/data/transactions', async (importOriginal) => {
  const actual = await importOriginal<typeof TransactionsModule>();
  return { ...actual, useTransactionsSubscription: () => SHARED_STATE };
});

const { TransactionsProvider } = await import('./TransactionsProvider');
const { useTransactions } = await import('./transactions');

function Consumer() {
  const state = useTransactions();
  return <span>status: {state.status}</span>;
}

describe('TransactionsProvider', () => {
  it('supplies the shared state to a consumer through useTransactions', () => {
    render(
      <TransactionsProvider>
        <Consumer />
      </TransactionsProvider>,
    );
    expect(screen.getByText('status: ready')).toBeInTheDocument();
  });

  it('throws when useTransactions is used outside the provider', () => {
    // React logs the caught render error; silence it so the run stays clean.
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Consumer />)).toThrow(
      /useTransactions must be used within a TransactionsProvider/,
    );
    spy.mockRestore();
  });
});
