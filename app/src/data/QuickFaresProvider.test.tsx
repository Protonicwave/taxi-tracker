import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { QuickFaresState } from '@/data/quick-fares';
import type * as QuickFaresModule from '@/data/quick-fares';

const SHARED_STATE: QuickFaresState = {
  amounts: [5, 10, 15],
  status: 'ready',
  error: null,
};

// Stub only the Firestore-opening hook so the provider does not touch the SDK;
// the real `useQuickFares` consumer (which reads the context) is kept.
vi.mock('@/data/quick-fares', async (importOriginal) => {
  const actual = await importOriginal<typeof QuickFaresModule>();
  return { ...actual, useQuickFaresSubscription: () => SHARED_STATE };
});

const { QuickFaresProvider } = await import('./QuickFaresProvider');
const { useQuickFares } = await import('./quick-fares');

function Consumer() {
  const state = useQuickFares();
  return <span>amounts: {state.amounts.join(', ')}</span>;
}

describe('QuickFaresProvider', () => {
  it('supplies the shared state to a consumer through useQuickFares', () => {
    render(
      <QuickFaresProvider>
        <Consumer />
      </QuickFaresProvider>,
    );
    expect(screen.getByText('amounts: 5, 10, 15')).toBeInTheDocument();
  });

  it('throws when useQuickFares is used outside the provider', () => {
    // React logs the caught render error; silence it so the run stays clean.
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Consumer />)).toThrow(
      /useQuickFares must be used within a QuickFaresProvider/,
    );
    spy.mockRestore();
  });
});
