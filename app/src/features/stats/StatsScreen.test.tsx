import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TransactionsState } from '@/data/transactions';
import type { Transaction } from '@/domain/transaction';
import { formatMonthLong, formatMonthShort, formatWeekdayDay, parseISODate } from '@/lib/date';
import { RevealProvider } from '@/ui/RevealProvider';
import { StatsCalendar } from './StatsCalendar';

const { stateRef, boundaryRef } = vi.hoisted(() => ({
  stateRef: { current: undefined as unknown as TransactionsState },
  boundaryRef: { current: 0 },
}));

const { editFareMock, deleteFareMock, playSoundMock, showToastMock } = vi.hoisted(() => ({
  editFareMock: vi.fn(() => Promise.resolve()),
  deleteFareMock: vi.fn(() => Promise.resolve()),
  playSoundMock: vi.fn(),
  showToastMock: vi.fn(),
}));

vi.mock('@/lib/sfx', () => ({ playSound: playSoundMock }));
vi.mock('@/ui/toast-context', () => ({ useShowToast: () => showToastMock }));

vi.mock('@/data/transactions', () => ({
  useTransactions: () => stateRef.current,
  editFare: editFareMock,
  deleteFare: deleteFareMock,
}));

// The working-day boundary, which `StatsScreen` reads to work out its "today".
// It defaults to 0 (midnight) here: that is the feature's off switch, and it is
// what keeps the cases below independent of the real time the suite happens to
// run at — including between midnight and 3am, when the 180 default would name
// yesterday. The shift-day cases at the foot of the file set it explicitly
// against a controlled clock.
vi.mock('@/data/day-boundary', () => ({
  useDayBoundary: () => ({ boundaryMinutes: boundaryRef.current, status: 'ready', error: null }),
}));

// The settings gear needs the auth context, which is irrelevant to this screen.
vi.mock('@/features/settings/SettingsGear', () => ({ SettingsGear: () => null }));

// Imported after the mocks are registered so the component picks them up.
const { StatsScreen } = await import('./StatsScreen');

/** A fixed "today" so the calendar under test never depends on the wall clock. */
const TODAY = '2026-07-22';

function fare(
  id: string,
  date: string,
  amount: number,
  overrides: Partial<Transaction> = {},
): Transaction {
  return {
    id,
    date,
    amount,
    type: 'income',
    category: 'standard_fare',
    createdAt: new Date(`${date}T09:00:00`),
    note: '',
    ...overrides,
  };
}

/**
 * Worked days whose sorted daily totals [10, 20, 30, 50, 80, 100] put the
 * nearest-rank quartiles at 20 / 30 / 80 / 100, so July 6–10 land in bins
 * 1–4 exactly. One December 2025 fare stretches the stepper range across a
 * year boundary; the zero-amount legacy row and the fuel expense must both
 * read as days off. Today's £50 splits £30 standard + £20 school run, so the
 * day level has a both-category day; the school run sits first in the array
 * but last by createdAt, so the day view must sort it after the standard.
 */
const FIXTURE: readonly Transaction[] = [
  fare('dec', '2025-12-05', 80),
  fare('a', '2026-07-06', 10),
  fare('b', '2026-07-07', 20),
  fare('c', '2026-07-08', 30),
  fare('d', '2026-07-10', 100),
  fare('sch', TODAY, 20, {
    category: 'school_run',
    createdAt: new Date(`${TODAY}T15:00:00`),
  }),
  fare('e', TODAY, 30),
  fare('zero', '2026-07-05', 0),
  fare('fuel', '2026-07-04', 60, { type: 'expense', category: 'fuel' }),
];

function renderCalendar() {
  return render(<StatsCalendar transactions={FIXTURE} today={TODAY} />);
}

describe('StatsCalendar — month level', () => {
  it('lands on the current month with its hero and breadcrumb', () => {
    renderCalendar();

    // The hero: the month's total (screen readers hear the one full amount)
    // with the days-worked · rate supporting line beneath.
    expect(screen.getByText('£210.00')).toBeInTheDocument();
    expect(screen.getByText('5 days worked')).toBeInTheDocument();
    expect(screen.getByText('£42 a day')).toBeInTheDocument();

    // The old month heading is retired — the hero says it instead.
    expect(screen.queryByRole('heading', { name: 'July 2026' })).toBeNull();

    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    // The year crumb zooms up; the current level's crumb is not a link anywhere.
    expect(within(nav).getByRole('button', { name: '2026' })).toBeEnabled();
    expect(within(nav).getByRole('button', { name: 'July' })).toBeDisabled();
  });

  it('shades worked cells at the personal bins and keeps the four cell states', () => {
    renderCalendar();

    expect(screen.getByRole('button', { name: 'Open 6 July' })).toHaveClass('b1');
    expect(screen.getByRole('button', { name: 'Open 7 July' })).toHaveClass('b2');
    expect(screen.getByRole('button', { name: 'Open 8 July' })).toHaveClass('b3');
    expect(screen.getByRole('button', { name: 'Open 10 July' })).toHaveClass('b4');

    // The legacy zero-amount marker and the fuel expense never shade a cell.
    const legacyOff = screen.getByRole('button', { name: 'Open 5 July' });
    expect(legacyOff).toHaveClass('off');
    expect(legacyOff).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Open 4 July' })).toHaveClass('off');

    const future = screen.getByRole('button', { name: 'Open 30 July' });
    expect(future).toHaveClass('future');
    expect(future).toBeDisabled();

    // Today's ring layers on top of its worked shade.
    expect(screen.getByRole('button', { name: 'Open 22 July' })).toHaveClass('today', 'b3');
  });

  it('steps across the year boundary and clamps at the data edges', async () => {
    const user = userEvent.setup();
    renderCalendar();

    // Nothing later than the current month.
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();

    for (let step = 0; step < 7; step += 1) {
      await user.click(screen.getByRole('button', { name: 'Previous month' }));
    }
    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(within(nav).getByRole('button', { name: '2025' })).toBeEnabled();
    expect(within(nav).getByRole('button', { name: 'December' })).toBeDisabled();

    // Nothing earlier than the first fare's month; forward works again.
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(within(nav).getByRole('button', { name: '2026' })).toBeEnabled();
    expect(within(nav).getByRole('button', { name: 'January' })).toBeDisabled();
  });

  it('opens a day on tap and the month crumb zooms back up', async () => {
    const user = userEvent.setup();
    renderCalendar();

    await user.click(screen.getByRole('button', { name: 'Open 10 July' }));
    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(
      within(nav).getByRole('button', { name: formatWeekdayDay(parseISODate('2026-07-10')) }),
    ).toBeDisabled();
    // £100.00 appears twice: the hero and the day's one fare card.
    expect(screen.getAllByText('£100.00')).toHaveLength(2);
    expect(screen.getByText('1 trip')).toBeInTheDocument();

    await user.click(within(nav).getByRole('button', { name: 'July' }));

    // Back on the month level: the hero carries the month's figures again.
    expect(screen.getByText('5 days worked')).toBeInTheDocument();
    const monthNav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(within(monthNav).getByRole('button', { name: 'July' })).toBeDisabled();
  });

  it('shows the day-off note for a past day without fares', async () => {
    const user = userEvent.setup();
    renderCalendar();

    await user.click(screen.getByRole('button', { name: 'Open 5 July' }));
    expect(screen.getByText('Day off — no fares')).toBeInTheDocument();
  });
});

/** The rail's rows, in grid order, named by the Monday each one opens. */
function railWeeks() {
  return screen
    .getAllByRole('button', { name: /^Open week of / })
    .map((button) => button.getAttribute('aria-label'));
}

describe('StatsCalendar — the week rail', () => {
  it('totals each true Monday-to-Sunday week beside its row', () => {
    renderCalendar();

    // July 2026 starts on a Wednesday, so the grid's first row is the week of
    // 29 June. Every row carries a rail cell except the last, which is
    // entirely still to come.
    expect(railWeeks()).toEqual([
      'Open week of 29 June',
      'Open week of 6 July',
      'Open week of 13 July',
      'Open week of 20 July',
    ]);

    // £10 + £20 + £30 + £100 across 6–10 July, and today's £50 in its own week.
    expect(screen.getByRole('button', { name: 'Open week of 6 July' })).toHaveTextContent('£160');
    expect(screen.getByRole('button', { name: 'Open week of 20 July' })).toHaveTextContent('£50');

    // A week he did not work reads as an em dash; the legacy zero row and the
    // fuel expense leave the week of 29 June just as empty.
    expect(screen.getByRole('button', { name: 'Open week of 13 July' })).toHaveTextContent('—');
    expect(screen.getByRole('button', { name: 'Open week of 29 June' })).toHaveTextContent('—');
  });

  it('draws the neighbouring month’s days faded, and inert', () => {
    const { container } = renderCalendar();

    // 29 and 30 June lead the grid, 1 and 2 August close it.
    const spill = container.querySelectorAll('.cal-cell.spill');
    expect(spill).toHaveLength(4);
    for (const cell of spill) {
      expect(cell.tagName).toBe('SPAN');
      expect(cell).toHaveAttribute('aria-hidden', 'true');
    }

    // 30 June is a past day off, so it carries the dash, but nothing names it:
    // the grid's tab order is still July's own days.
    expect(spill[1]).toHaveClass('off');
    expect(screen.queryByRole('button', { name: 'Open 30 June' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open 1 August' })).toBeNull();
  });

  it('reads right when the month opens on a Monday and when it opens on a Sunday', async () => {
    const user = userEvent.setup();
    renderCalendar();

    // June 2026 begins on a Monday: no leading spill, and its last row is the
    // same week of 29 June that July's grid also shows. Week totals do not sum
    // to a month, and that is the point.
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(railWeeks()).toEqual([
      'Open week of 1 June',
      'Open week of 8 June',
      'Open week of 15 June',
      'Open week of 22 June',
      'Open week of 29 June',
    ]);

    // March 2026 begins on a Sunday, so its first row is six days of February.
    for (let step = 0; step < 3; step += 1) {
      await user.click(screen.getByRole('button', { name: 'Previous month' }));
    }
    expect(railWeeks()).toEqual([
      'Open week of 23 February',
      'Open week of 2 March',
      'Open week of 9 March',
      'Open week of 16 March',
      'Open week of 23 March',
      'Open week of 30 March',
    ]);
  });

  it('holds up in a month before any fares exist', async () => {
    const user = userEvent.setup();
    renderCalendar();

    // Reachable only from the year level: the steppers clamp at December 2025.
    await user.click(screen.getByRole('button', { name: '2026' }));
    await user.click(screen.getByRole('button', { name: 'Previous year' }));
    await user.click(screen.getByRole('button', { name: 'Open March 2025' }));

    const weeks = screen.getAllByRole('button', { name: /^Open week of / });
    expect(weeks).toHaveLength(6);
    for (const week of weeks) expect(week).toHaveTextContent('—');
  });

  it('carries the leap day, and stays calm with no fares at all', () => {
    render(<StatsCalendar transactions={[]} today="2024-02-20" />);

    // February 2024 begins on a Thursday and runs to the 29th, so the grid is
    // five rows and only the last, from 26 February, is wholly in the future.
    expect(railWeeks()).toEqual([
      'Open week of 29 January',
      'Open week of 5 February',
      'Open week of 12 February',
      'Open week of 19 February',
    ]);
    // The leap day is there, and reads as future like the rest of the month.
    expect(screen.getByRole('button', { name: 'Open 29 February' })).toHaveClass('future');
  });
});

describe('StatsCalendar — week level', () => {
  /** Open the month grid's rail cell for a week, by the Monday it names. */
  async function openWeek(user: ReturnType<typeof userEvent.setup>, name: string) {
    await user.click(screen.getByRole('button', { name: `Open week of ${name}` }));
  }

  it('carries the week’s figures under the shared hero, and its own crumbs', async () => {
    const user = userEvent.setup();
    renderCalendar();
    await openWeek(user, '6 July');

    // £10 + £20 + £30 + £100 over four of the week's days.
    expect(screen.getByText('£160.00')).toBeInTheDocument();
    expect(screen.getByText('4 days worked')).toBeInTheDocument();
    expect(screen.getByText('£40 a day')).toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(within(nav).getByRole('button', { name: '2026' })).toBeEnabled();
    expect(within(nav).getByRole('button', { name: 'July' })).toBeEnabled();
    expect(within(nav).getByRole('button', { name: '6 to 12 Jul' })).toBeDisabled();

    // Seven rows, Monday first: worked days carry their takings, past days off
    // say so, and both open the day level.
    expect(screen.getByRole('button', { name: 'Open Monday 6 July, £10.00' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Open Friday 10 July, £100.00' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Open Thursday 9 July, day off' })).toBeEnabled();
    expect(screen.getAllByRole('button', { name: /^Open \w+day \d+ July, / })).toHaveLength(7);
  });

  it('climbs to the month holding the week’s Sunday when it straddles one', async () => {
    const user = userEvent.setup();
    renderCalendar();
    await openWeek(user, '29 June');

    // 29 June to 5 July: the month crumb names July, the month the row was
    // tapped in, and going up lands back there rather than in June.
    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(within(nav).getByRole('button', { name: '29 Jun to 5 Jul' })).toBeDisabled();
    await user.click(within(nav).getByRole('button', { name: 'July' }));
    expect(screen.getByText('5 days worked')).toBeInTheDocument();
  });

  it('steps a week at a time across month and year boundaries, clamped both ends', async () => {
    const user = userEvent.setup();
    renderCalendar();

    // The week containing today is the forward clamp.
    await openWeek(user, '20 July');
    expect(screen.getByRole('button', { name: 'Next week' })).toBeDisabled();

    // Back over the month boundary: 20 July, 13 July, 6 July, 29 June.
    for (let step = 0; step < 3; step += 1) {
      await user.click(screen.getByRole('button', { name: 'Previous week' }));
    }
    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(within(nav).getByRole('button', { name: '29 Jun to 5 Jul' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next week' })).toBeEnabled();

    // The week of the first fare (1 December 2025) is the backward clamp, and
    // stepping out of it forward crosses the year.
    const monthNav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    await user.click(within(monthNav).getByRole('button', { name: 'July' }));
    for (let step = 0; step < 7; step += 1) {
      await user.click(screen.getByRole('button', { name: 'Previous month' }));
    }
    await openWeek(user, '1 December');
    expect(screen.getByRole('button', { name: 'Previous week' })).toBeDisabled();
    // The £80 of 5 December, in the hero and again in its own row.
    expect(screen.getAllByText('£80.00')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Open Friday 5 December, £80.00' })).toBeEnabled();
  });

  it('shows only the days that have happened in the week he is in', async () => {
    const user = userEvent.setup();
    renderCalendar();
    await openWeek(user, '20 July');

    // Today is Wednesday 22 July, so Thursday on is still to come: named, but
    // inert, and carrying no figure.
    const ahead = screen.getByRole('button', { name: 'Thursday 23 July, still to come' });
    expect(ahead).toBeDisabled();
    expect(ahead).toHaveTextContent('—');
    expect(screen.getAllByRole('button', { name: /still to come$/ })).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Open Wednesday 22 July, £50.00' })).toHaveClass(
      'today',
    );
  });

  it('opens a day from a row, and the week crumb is not in the day’s trail', async () => {
    const user = userEvent.setup();
    renderCalendar();
    await openWeek(user, '6 July');
    await user.click(screen.getByRole('button', { name: 'Open Friday 10 July, £100.00' }));

    // The trail names where you are, not the path you took: three crumbs.
    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(within(nav).getAllByRole('button')).toHaveLength(3);
    expect(
      within(nav).getByRole('button', { name: formatWeekdayDay(parseISODate('2026-07-10')) }),
    ).toBeDisabled();
    expect(screen.getByText('1 trip')).toBeInTheDocument();
  });

  it('stays calm on a week he did not work, and withholds a thin comparison', async () => {
    const user = userEvent.setup();
    const { container } = renderCalendar();
    await openWeek(user, '13 July');

    expect(screen.getByText('£0.00')).toBeInTheDocument();
    expect(screen.getByText('0 days worked')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /, day off$/ })).toHaveLength(7);

    // Six worked days in all is nowhere near four prior worked weeks, so the
    // benchmark is withheld rather than drawn from the sample it has.
    expect(container.querySelector('.cal-wcompare')).toBeNull();
  });
});

/**
 * The usual-week benchmark, wired into the level. One worked day per week for
 * eight weeks, so the weeks' totals are exactly the fares: £100, £200, £300,
 * £400 and £500 through June, then £450, £200 and £120 through July. The
 * nearest-rank median of everything before a July week is therefore £300,
 * which the three cases below read against.
 */
describe('StatsCalendar — the usual week', () => {
  const WEEKS_FIXTURE: readonly Transaction[] = [
    fare('w1', '2026-06-01', 100),
    fare('w2', '2026-06-08', 200),
    fare('w3', '2026-06-15', 300),
    fare('w4', '2026-06-22', 400),
    fare('w5', '2026-06-29', 500),
    fare('w6', '2026-07-06', 450),
    fare('w7', '2026-07-13', 200),
    fare('w8', '2026-07-20', 120),
  ];

  /** Land on the week level for a Monday, and hand back the comparison line. */
  async function comparisonFor(name: string): Promise<Element | null> {
    const user = userEvent.setup();
    const { container } = render(<StatsCalendar transactions={WEEKS_FIXTURE} today={TODAY} />);
    await user.click(screen.getByRole('button', { name: `Open week of ${name}` }));
    return container.querySelector('.cal-wcompare');
  }

  it('says how far above the usual week a finished week landed', async () => {
    const line = await comparisonFor('6 July');
    expect(line).toHaveTextContent('£150 above your usual week (£300 over the last 5).');
    expect(line).toHaveClass('good');
  });

  it('says how far below, without dressing it as a warning', async () => {
    const line = await comparisonFor('13 July');
    expect(line).toHaveTextContent('£100 below your usual week (£300 over the last 6).');
    expect(line).not.toHaveClass('good');
  });

  it('reads the week still running as progress, not as a shortfall', async () => {
    // Today is Wednesday: three days in, a comparison with a whole week would
    // read as bad news every Monday.
    const line = await comparisonFor('20 July');
    expect(line).toHaveTextContent('Week still running — £120 of a usual £300.');
  });
});

describe('StatsCalendar — year level', () => {
  it('opens from the year crumb with the year hero and twelve minis', async () => {
    const user = userEvent.setup();
    renderCalendar();

    await user.click(screen.getByRole('button', { name: '2026' }));
    // The same hero now carries the year's figures; the lone year crumb sits
    // current. Only 2026 fares count here — the December 2025 day stays in
    // its own year.
    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(within(nav).getByRole('button', { name: '2026' })).toBeDisabled();
    expect(screen.getByText('£210.00')).toBeInTheDocument();
    expect(screen.getByText('5 days worked')).toBeInTheDocument();
    expect(screen.getByText('£42 a day')).toBeInTheDocument();

    const minis = screen.getAllByRole('button', { name: /^Open \w+ 2026$/ });
    expect(minis).toHaveLength(12);
    expect(minis[0]).toHaveAccessibleName('Open January 2026');
    expect(screen.getByRole('button', { name: 'Open July 2026' })).toBeEnabled();
  });

  it('keeps the four cell states in the minis and fades future months', async () => {
    const user = userEvent.setup();
    renderCalendar();
    await user.click(screen.getByRole('button', { name: '2026' }));

    const july = screen.getByRole('button', { name: 'Open July 2026' });
    // 6 July sits in bin 1; the legacy zero row leaves 5 July a plain off dot;
    // today wears the ring; 23–31 July read as future.
    expect(july.querySelector('.cal-mini-cell.b1')).not.toBeNull();
    expect(july.querySelector('.cal-mini-cell.today')).not.toBeNull();
    expect(july.querySelectorAll('.cal-mini-cell.future')).toHaveLength(9);
    expect(july).toHaveTextContent('£210');

    // A month after today is faint, untappable and shows no takings.
    const august = screen.getByRole('button', { name: 'Open August 2026' });
    expect(august).toBeDisabled();
    expect(august).toHaveClass('future');
    expect(august).toHaveTextContent('—');
  });

  it('zooms into a month from a mini and steps between years with clamps', async () => {
    const user = userEvent.setup();
    renderCalendar();
    await user.click(screen.getByRole('button', { name: '2026' }));

    await user.click(screen.getByRole('button', { name: 'Open May 2026' }));
    const monthNav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(within(monthNav).getByRole('button', { name: 'May' })).toBeDisabled();

    // Back up to the year, then sideways to 2025, clamped at both data edges.
    await user.click(screen.getByRole('button', { name: '2026' }));
    expect(screen.getByRole('button', { name: 'Next year' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Previous year' }));
    const yearNav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(within(yearNav).getByRole('button', { name: '2025' })).toBeDisabled();
    expect(screen.getByText('£80.00')).toBeInTheDocument();
    expect(screen.getByText('1 day worked')).toBeInTheDocument();
    expect(screen.getByText('£80 a day')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous year' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next year' })).toBeEnabled();
  });

  it('zooms from a day straight up to its year', async () => {
    const user = userEvent.setup();
    renderCalendar();

    await user.click(screen.getByRole('button', { name: 'Open 10 July' }));
    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    await user.click(within(nav).getByRole('button', { name: '2026' }));
    const yearNav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(within(yearNav).getByRole('button', { name: '2026' })).toBeDisabled();
    expect(screen.getAllByRole('button', { name: /^Open \w+ 2026$/ })).toHaveLength(12);
  });
});

describe('StatsCalendar — day level', () => {
  it('shows the hero, the split bar and the fare cards on a both-category day', async () => {
    const user = userEvent.setup();
    const { container } = renderCalendar();

    await user.click(screen.getByRole('button', { name: 'Open 22 July' }));

    // The hero's crumb trail ends on the current day, whose supporting line
    // wears the live Today tag.
    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(
      within(nav).getByRole('button', { name: formatWeekdayDay(parseISODate(TODAY)) }),
    ).toBeDisabled();
    expect(screen.getByText('Today')).toBeInTheDocument();
    expect(screen.getByText('£50.00')).toBeInTheDocument();
    expect(screen.getByText('2 trips')).toBeInTheDocument();

    // Both categories are present, so the split bar and its legend render.
    const split = container.querySelector('.cal-day-split');
    expect(split).not.toBeNull();
    expect(split?.children).toHaveLength(2);
    const legend = container.querySelector('.cal-catkey');
    expect(legend).toHaveTextContent('Standard Fare £30.00');
    expect(legend).toHaveTextContent('School Run £20.00');

    // The fares as read-only cards, oldest first despite the fixture's order.
    const cards = screen.getAllByRole('listitem');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('Standard Fare');
    expect(cards[0]).toHaveTextContent('09:00');
    expect(cards[0]).toHaveTextContent('£30.00');
    expect(cards[1]).toHaveTextContent('School Run');
    expect(cards[1]).toHaveTextContent('15:00');
    expect(cards[1]).toHaveTextContent('£20.00');
    expect(screen.queryByRole('button', { name: /Edit/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Delete/ })).toBeNull();
  });

  it('hides the split bar and legend on an all-standard day', async () => {
    const user = userEvent.setup();
    const { container } = renderCalendar();

    await user.click(screen.getByRole('button', { name: 'Open 10 July' }));
    expect(container.querySelector('.cal-day-split')).toBeNull();
    expect(container.querySelector('.cal-catkey')).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    // A past day is not today, so no Today tag.
    expect(screen.queryByText('Today')).toBeNull();
  });

  it('steps between days across a month boundary', async () => {
    const user = userEvent.setup();
    renderCalendar();

    await user.click(screen.getByRole('button', { name: 'Open 1 July' }));
    await user.click(screen.getByRole('button', { name: 'Previous day' }));

    // 30 June — and the breadcrumb's month follows the day sideways.
    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(
      within(nav).getByRole('button', { name: formatWeekdayDay(parseISODate('2026-06-30')) }),
    ).toBeDisabled();
    expect(within(nav).getByRole('button', { name: 'June' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Next day' }));
    expect(
      within(nav).getByRole('button', { name: formatWeekdayDay(parseISODate('2026-07-01')) }),
    ).toBeDisabled();
  });

  it('clamps the day steppers at the first fare and at today', async () => {
    const user = userEvent.setup();
    renderCalendar();

    await user.click(screen.getByRole('button', { name: 'Open 22 July' }));
    expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous day' })).toBeEnabled();

    // Walk back to the earliest data month and open the first fare's day.
    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    await user.click(within(nav).getByRole('button', { name: 'July' }));
    for (let step = 0; step < 7; step += 1) {
      await user.click(screen.getByRole('button', { name: 'Previous month' }));
    }
    await user.click(screen.getByRole('button', { name: 'Open 5 December' }));
    expect(screen.getByRole('button', { name: 'Previous day' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next day' })).toBeEnabled();
  });

  it('keeps the hero on a day off, with the centred note instead of cards', async () => {
    const user = userEvent.setup();
    renderCalendar();

    await user.click(screen.getByRole('button', { name: 'Open 5 July' }));
    expect(screen.getByText('£0.00')).toBeInTheDocument();
    expect(screen.getByText('no fares')).toBeInTheDocument();
    expect(screen.getByText('Day off — no fares')).toBeInTheDocument();
    expect(screen.queryByRole('listitem')).toBeNull();

    // A past day off still steps to its neighbours.
    expect(screen.getByRole('button', { name: 'Previous day' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Next day' })).toBeEnabled();
  });
});

describe('StatsCalendar — editing a past day’s fare', () => {
  const FRIDAY = 'Edit trip, Friday 10 July';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  /** Open Friday 10 July's one £100 fare in the edit sheet. */
  async function openEditor(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: 'Open 10 July' }));
    await user.click(
      screen.getByRole('button', { name: 'Edit Standard Fare of £100.00 at 09:00' }),
    );
    return screen.getByRole('dialog', { name: FRIDAY });
  }

  it('names the day, saves the correction and flashes the card', async () => {
    const user = userEvent.setup();
    renderCalendar();

    const dialog = await openEditor(user);
    expect(within(dialog).getByText('Friday 10 July')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'School Run' }));
    await user.click(within(dialog).getByRole('button', { name: 'Card' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(editFareMock).toHaveBeenCalledWith('d', {
        amount: 100,
        category: 'school_run',
        paymentMethod: 'card',
      }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(showToastMock).toHaveBeenCalledWith('Trip updated');
    const amount = within(screen.getByRole('listitem')).getByText('£100.00');
    expect(amount).toHaveClass('card-amt-flash');
    await waitFor(() => expect(amount).not.toHaveClass('card-amt-flash'));
  });

  it('records no payment method on an old fare unless he picks one', async () => {
    const user = userEvent.setup();
    renderCalendar();

    const dialog = await openEditor(user);
    expect(within(dialog).getByRole('button', { name: 'Cash' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(within(dialog).getByRole('button', { name: 'Card' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(editFareMock).toHaveBeenCalledWith('d', { amount: 100, category: 'standard_fare' }),
    );
  });

  it('carries a corrected amount into the day, week, month and year totals', async () => {
    const user = userEvent.setup();
    const { rerender } = renderCalendar();
    await user.click(screen.getByRole('button', { name: 'Open 10 July' }));

    // The live subscription delivers the saved £100 fare back as £90.
    const corrected = FIXTURE.map((t) => (t.id === 'd' ? { ...t, amount: 90 } : t));
    rerender(<StatsCalendar transactions={corrected} today={TODAY} />);

    const hero = screen.getByRole('region', { name: 'Period total' });
    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(within(hero).getByText('£90.00')).toBeInTheDocument();
    await user.click(within(nav).getByRole('button', { name: 'July' }));
    expect(within(hero).getByText('£200.00')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open week of 6 July' }));
    expect(within(hero).getByText('£150.00')).toBeInTheDocument();
    await user.click(within(nav).getByRole('button', { name: '2026' }));
    expect(within(hero).getByText('£200.00')).toBeInTheDocument();
  });

  it('deletes the fare with the deleted sound', async () => {
    const user = userEvent.setup();
    renderCalendar();

    const dialog = await openEditor(user);
    await user.click(within(dialog).getByRole('button', { name: 'Delete trip' }));

    await waitFor(() => expect(deleteFareMock).toHaveBeenCalledWith('d'));
    expect(playSoundMock.mock.calls).toEqual([['deleted']]);
    expect(showToastMock).toHaveBeenCalledWith('Deleted');
  });

  it('closes without saving', async () => {
    const user = userEvent.setup();
    renderCalendar();

    await openEditor(user);
    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(editFareMock).not.toHaveBeenCalled();
  });

  it('warns and sounds Failed when the save is rejected', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    editFareMock.mockImplementationOnce(() => Promise.reject(new Error('permission denied')));
    renderCalendar();

    const dialog = await openEditor(user);
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(showToastMock).toHaveBeenCalledWith('Could not save changes'));
    expect(playSoundMock.mock.calls).toEqual([['failed']]);
  });
});

describe('StatsCalendar — hero reveal', () => {
  // A controllable requestAnimationFrame, as in useCountUp.test: frames queue
  // and only run when flushed, so the sweep can be stepped deterministically.
  let now = 0;
  let pending: FrameRequestCallback[] = [];

  beforeEach(() => {
    now = 0;
    pending = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => pending.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function flush(dt: number): void {
    now += dt;
    const batch = pending;
    pending = [];
    act(() => {
      for (const cb of batch) cb(now);
    });
  }

  /** The animated visual amount (the sr-only span always holds the target). */
  function visibleAmount(container: HTMLElement): string {
    return container.querySelector('.cal-hero-amt [aria-hidden]')?.textContent ?? '';
  }

  /** The calendar under a persistent reveal store, with a tab-switch toggle. */
  function Harness({ mounted }: { mounted: boolean }) {
    return (
      <RevealProvider>
        {mounted ? <StatsCalendar transactions={FIXTURE} today={TODAY} /> : null}
      </RevealProvider>
    );
  }

  it('sweeps the total up from zero once, and not again on a remount', () => {
    const view = render(<Harness mounted />);

    // Owes the reveal: the visible figure starts at zero, then sweeps up.
    expect(visibleAmount(view.container)).toBe('£0.00');
    flush(0);
    flush(3000);
    expect(visibleAmount(view.container)).toBe('£210.00');

    // A tab switch away and back remounts the calendar under the same store:
    // the figure shows at once and no replay is queued.
    view.rerender(<Harness mounted={false} />);
    view.rerender(<Harness mounted />);
    expect(visibleAmount(view.container)).toBe('£210.00');
    expect(pending).toHaveLength(0);
  });

  it('re-counts with the quick tick on a zoom, not a snap', async () => {
    const user = userEvent.setup();
    const view = render(<Harness mounted />);
    flush(0);
    flush(3000);
    expect(visibleAmount(view.container)).toBe('£210.00');

    // Zoom to a day with a different total. The hero survives the zoom (it
    // never remounts), so the figure ticks from the month's £210.00 towards
    // the day's £100.00 instead of snapping straight there.
    await user.click(screen.getByRole('button', { name: 'Open 10 July' }));
    flush(0);
    flush(210);
    const mid = visibleAmount(view.container);
    expect(mid).not.toBe('£210.00');
    expect(mid).not.toBe('£100.00');
    flush(3000);
    expect(visibleAmount(view.container)).toBe('£100.00');
  });
});

/**
 * The split strip, wired into the calendar. The fixture puts the derived
 * boundary at 16 July: June and early July predate it, 16 and 20 July carry
 * methods, and May is empty — so one calendar reaches all four states without
 * any of them being staged.
 */
describe('StatsCalendar — the payment split strip', () => {
  const SPLIT_FIXTURE: readonly Transaction[] = [
    // April only exists so May is a reachable empty month between two worked
    // ones — the steppers clamp at the first fare.
    fare('apr', '2026-04-08', 20),
    fare('jun', '2026-06-10', 50),
    fare('jul-early', '2026-07-06', 10),
    fare('jul-a', '2026-07-16', 60, { paymentMethod: 'cash' }),
    fare('jul-b', '2026-07-16', 40, { paymentMethod: 'card' }),
    fare('jul-c', '2026-07-20', 30, { paymentMethod: 'cash' }),
    fare('jul-d', '2026-07-20', 10, { paymentMethod: 'card' }),
  ];

  function renderSplit() {
    return render(<StatsCalendar transactions={SPLIT_FIXTURE} today={TODAY} />);
  }

  it('narrows the landing month to its recorded part', () => {
    renderSplit();

    // July straddles the boundary: £90 cash and £50 card over 16–20 July only,
    // and the line says which dates that is rather than answering for all of it.
    expect(
      screen.getByRole('button', { name: 'How it was paid, from 16 Jul: 64% cash, 36% card' }),
    ).toHaveTextContent('From 16 Jul');
  });

  it('goes quiet on a month that predates recording, and holds the seat on an empty one', async () => {
    const user = userEvent.setup();
    const { container } = renderSplit();

    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByText(/Cash\/card recorded from 16 Jul/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /How it was paid/ })).toBeNull();

    // May has no fares at all: the line goes, the seat stays, so the grid below
    // does not move as the driver flicks past it.
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(container.querySelector('.cal-split.gone')).not.toBeNull();
    expect(screen.queryByText(/recorded from/)).toBeNull();
  });

  it('re-targets to the week, which is only another date range', async () => {
    const user = userEvent.setup();
    renderSplit();

    // The week of 20 July holds one worked day, all of it recorded: £30 cash
    // of £40, so the strip answers for the week rather than for July.
    await user.click(screen.getByRole('button', { name: 'Open week of 20 July' }));
    expect(
      screen.getByRole('button', { name: 'How it was paid: 75% cash, 25% card' }),
    ).toBeInTheDocument();
  });

  it('re-targets in place at the year and day levels', async () => {
    const user = userEvent.setup();
    const { container } = renderSplit();

    // The year straddles the boundary the same way its July does.
    await user.click(screen.getByRole('button', { name: '2026' }));
    expect(
      screen.getByRole('button', { name: 'How it was paid, from 16 Jul: 64% cash, 36% card' }),
    ).toBeInTheDocument();

    // A single recorded day is simply a covered range: £30 cash of £40.
    await user.click(screen.getByRole('button', { name: 'Open July 2026' }));
    await user.click(screen.getByRole('button', { name: 'Open 20 July' }));
    const day = screen.getByRole('button', { name: 'How it was paid: 75% cash, 25% card' });
    expect(day).not.toHaveTextContent(/From/);

    // 19 July is a day off: nothing to gate, so the seat is held silently.
    await user.click(screen.getByRole('button', { name: 'Previous day' }));
    expect(container.querySelector('.cal-split.gone')).not.toBeNull();

    // A worked day before the boundary is locked, exactly as its month is.
    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    await user.click(within(nav).getByRole('button', { name: 'July' }));
    await user.click(screen.getByRole('button', { name: 'Open 6 July' }));
    expect(screen.getByText(/Cash\/card recorded from 16 Jul/)).toBeInTheDocument();
  });

  it('says so plainly before any fare anywhere carries a method', () => {
    // The whole app's state until the payment feature shipped: there is no
    // boundary to name, so no date is printed.
    render(<StatsCalendar transactions={FIXTURE} today={TODAY} />);
    expect(screen.getByText(/Cash and card not recorded yet/)).toBeInTheDocument();
  });

  it('opens the sheet on the narrowed month, over the covered range only', async () => {
    const user = userEvent.setup();
    renderSplit();

    await user.click(screen.getByRole('button', { name: /How it was paid/ }));

    const sheet = screen.getByRole('dialog', { name: 'How it was paid' });
    // £140 of July's £150 is recorded — the hero's total is not the sheet's.
    expect(within(sheet).getByText('£140.00 recorded')).toBeInTheDocument();
    expect(within(sheet).getByText('16 Jul – 20 Jul · 2 days')).toBeInTheDocument();
    expect(sheet).toHaveTextContent(
      'July 2026 began before cash and card were recorded, so this covers 16 Jul onwards',
    );
    expect(sheet).toHaveTextContent('£90.00');
    expect(sheet).toHaveTextContent('£50.00');
  });

  it('opens the sheet on a covered day, and closes it again', async () => {
    const user = userEvent.setup();
    renderSplit();

    await user.click(screen.getByRole('button', { name: 'Open 20 July' }));
    await user.click(screen.getByRole('button', { name: 'How it was paid: 75% cash, 25% card' }));

    const dayLabel = `${formatWeekdayDay(parseISODate('2026-07-20'))} ${formatMonthShort(
      parseISODate('2026-07-20'),
    )}`;
    const sheet = screen.getByRole('dialog', { name: 'How it was paid' });
    expect(within(sheet).getByText('£40.00 recorded')).toBeInTheDocument();
    // A covered period names itself and has nothing to narrow to.
    expect(within(sheet).getByText(dayLabel)).toBeInTheDocument();
    expect(sheet).toHaveTextContent(`Every fare in ${dayLabel} has a method recorded.`);

    await user.click(within(sheet).getByRole('button', { name: 'Done' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'How it was paid' })).toBeNull();
    });
  });
});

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

beforeEach(() => {
  boundaryRef.current = 0;
  setState({ transactions: [...FIXTURE] });
});

describe('StatsScreen', () => {
  it('renders the header and the calendar, with the old chrome gone', () => {
    render(<StatsScreen />);

    expect(screen.getByText('Statistics')).toBeInTheDocument();
    // The "Earnings overview" sub-line is retired — the hero says it instead.
    expect(screen.queryByText('Earnings overview')).toBeNull();
    // The calendar lands on the real current month — its crumb sits current.
    const nav = screen.getByRole('navigation', { name: 'Calendar zoom' });
    expect(within(nav).getByRole('button', { name: formatMonthLong(new Date()) })).toBeDisabled();
    expect(
      within(nav).getByRole('button', { name: String(new Date().getFullYear()) }),
    ).toBeEnabled();

    // The retired period control, hero, KPI tiles and ledger no longer render.
    expect(screen.queryByLabelText('Stats period')).toBeNull();
    expect(screen.queryByText('Total takings')).toBeNull();
    expect(screen.queryByText('Best day')).toBeNull();
  });

  it('keeps the loading state', () => {
    setState({ status: 'loading' });
    render(<StatsScreen />);
    expect(screen.getByText('Working out your figures…')).toBeInTheDocument();
  });

  it('keeps the error state', () => {
    setState({ status: 'error', error: new Error('boom') });
    render(<StatsScreen />);
    expect(screen.getByText(/Can’t load your figures right now/)).toBeInTheDocument();
  });
});

/**
 * The shift day, in the mockup's own scenario: the small hours of Saturday 25
 * July 2026 still count as Friday the 24th. Stats must ring the night being
 * worked rather than the calendar date that has technically begun — the same
 * answer the Today tab gives, from the same rule and the same live clock.
 */
describe('StatsScreen — the shift day', () => {
  const FRIDAY = '2026-07-24';
  const AT_THREE = 180;

  /** Freeze the clock at a local time on Saturday 25 July 2026. */
  function setClock(hours: number, minutes: number): void {
    vi.setSystemTime(new Date(2026, 6, 25, hours, minutes));
  }

  beforeEach(() => {
    // `shouldAdvanceTime` keeps the fake clock ticking along with the real one,
    // which is what lets userEvent's own delays resolve; the pinned start time
    // is what the assertions actually depend on.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    boundaryRef.current = AT_THREE;
    // Friday night's takings, filed under the night that earned them.
    setState({
      transactions: [
        fare('fri-1', FRIDAY, 30),
        fare('fri-2', FRIDAY, 20, { createdAt: new Date(`${FRIDAY}T23:30:00`) }),
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('rings the night being worked and holds the new date as future', async () => {
    const user = userEvent.setup();
    setClock(0, 40);
    render(<StatsScreen />);

    // Friday wears the ring over its worked shade, and is still selectable.
    const friday = screen.getByRole('button', { name: 'Open 24 July' });
    expect(friday).toHaveClass('today');
    expect(friday).toBeEnabled();

    // Saturday has begun by the clock but not by the working day, so it reads
    // as future: the guard is stricter during the night window, never looser.
    const saturday = screen.getByRole('button', { name: 'Open 25 July' });
    expect(saturday).toHaveClass('future');
    expect(saturday).toBeDisabled();

    // The day level agrees: the Today tag and the forward clamp sit on Friday.
    await user.click(friday);
    expect(screen.getByText('Today')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled();
  });

  it('rolls the ring over when the boundary passes with the tab still open', () => {
    setClock(0, 40);
    render(<StatsScreen />);
    expect(screen.getByRole('button', { name: 'Open 24 July' })).toHaveClass('today');

    // 3am arrives with Stats on screen. No reload, no remount — the same live
    // clock the Today tab rolls over on moves this too.
    act(() => {
      vi.advanceTimersByTime(2 * 60 * 60 * 1000 + 21 * 60 * 1000);
    });

    expect(screen.getByRole('button', { name: 'Open 24 July' })).not.toHaveClass('today');
    const saturday = screen.getByRole('button', { name: 'Open 25 July' });
    expect(saturday).toHaveClass('today');
    expect(saturday).toBeEnabled();
  });

  it('follows the calendar day exactly with the boundary at midnight', () => {
    boundaryRef.current = 0;
    setClock(0, 40);
    render(<StatsScreen />);

    // The same instant with the feature off: the ring is on the new calendar
    // date and Friday is just another worked day. The regression control.
    expect(screen.getByRole('button', { name: 'Open 25 July' })).toHaveClass('today');
    expect(screen.getByRole('button', { name: 'Open 24 July' })).not.toHaveClass('today');
    expect(screen.getByRole('button', { name: 'Open 25 July' })).toBeEnabled();
  });
});
