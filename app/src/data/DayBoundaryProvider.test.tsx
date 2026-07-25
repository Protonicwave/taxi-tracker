import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DayBoundaryState } from '@/data/day-boundary';
import type * as DayBoundaryModule from '@/data/day-boundary';

const SHARED_STATE: DayBoundaryState = {
  boundaryMinutes: 180,
  status: 'ready',
  error: null,
};

// Stub only the Firestore-opening hook so the provider does not touch the SDK;
// the real `useDayBoundary` consumer (which reads the context) is kept.
vi.mock('@/data/day-boundary', async (importOriginal) => {
  const actual = await importOriginal<typeof DayBoundaryModule>();
  return { ...actual, useDayBoundarySubscription: () => SHARED_STATE };
});

const { DayBoundaryProvider } = await import('./DayBoundaryProvider');
const { useDayBoundary } = await import('./day-boundary');

function Consumer() {
  const state = useDayBoundary();
  return <span>boundary: {state.boundaryMinutes}</span>;
}

describe('DayBoundaryProvider', () => {
  it('supplies the shared state to a consumer through useDayBoundary', () => {
    render(
      <DayBoundaryProvider>
        <Consumer />
      </DayBoundaryProvider>,
    );
    expect(screen.getByText('boundary: 180')).toBeInTheDocument();
  });

  it('throws when useDayBoundary is used outside the provider', () => {
    // React logs the caught render error; silence it so the run stays clean.
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Consumer />)).toThrow(
      /useDayBoundary must be used within a DayBoundaryProvider/,
    );
    spy.mockRestore();
  });
});
