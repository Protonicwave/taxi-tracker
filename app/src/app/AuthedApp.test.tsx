import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

const passThrough = ({ children }: { children: ReactNode }) => children;

vi.mock('@/data/TransactionsProvider', () => ({ TransactionsProvider: passThrough }));
vi.mock('@/data/QuickFaresProvider', () => ({ QuickFaresProvider: passThrough }));
vi.mock('@/data/DayBoundaryProvider', () => ({ DayBoundaryProvider: passThrough }));
vi.mock('@/features/trips/TodayScreen', () => ({ TodayScreen: () => <p>Today screen</p> }));
vi.mock('@/features/stats/StatsScreen', () => ({ StatsScreen: () => <p>Stats screen</p> }));

const { default: AuthedApp } = await import('./AuthedApp');

it('switches between the Today and Stats tabs', async () => {
  const user = userEvent.setup();
  render(<AuthedApp />);
  expect(screen.getByText('Today screen')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Stats' }));
  expect(screen.getByText('Stats screen')).toBeInTheDocument();
  expect(screen.queryByText('Today screen')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Stats' })).toHaveAttribute('aria-current', 'page');
});
