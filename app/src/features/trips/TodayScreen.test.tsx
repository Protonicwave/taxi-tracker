import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TransactionsState } from '@/data/transactions';
import type * as Sfx from '@/lib/sfx';
import type { Transaction } from '@/domain/transaction';
import { toISODate } from '@/lib/date';
import { ToastProvider } from '@/ui/ToastProvider';

const {
  addFareMock,
  editFareMock,
  deleteFareMock,
  playSoundMock,
  stateRef,
  quickFaresRef,
  boundaryRef,
} = vi.hoisted(() => ({
  addFareMock: vi.fn(() => Promise.resolve()),
  editFareMock: vi.fn(() => Promise.resolve()),
  deleteFareMock: vi.fn(() => Promise.resolve()),
  playSoundMock: vi.fn<(name: string) => void>(),
  stateRef: { current: undefined as unknown as TransactionsState },
  quickFaresRef: { current: [5, 10, 15] as readonly number[] },
  boundaryRef: { current: 0 },
}));

vi.mock('@/data/transactions', () => ({
  useTransactions: () => stateRef.current,
  addFare: addFareMock,
  editFare: editFareMock,
  deleteFare: deleteFareMock,
}));

// The screen only reads the preset amounts; the provider needs Firestore.
vi.mock('@/data/quick-fares', () => ({
  useQuickFares: () => ({ amounts: quickFaresRef.current, status: 'ready', error: null }),
}));

// Likewise the working-day boundary. It defaults to 0 (midnight) here, which
// is both the feature's off switch and what keeps the cases below independent
// of the real time the suite happens to run at — including between midnight
// and 3am, when the 180 default would name yesterday. The shift-day cases at
// the foot of the file set it explicitly against a controlled clock.
vi.mock('@/data/day-boundary', () => ({
  useDayBoundary: () => ({ boundaryMinutes: boundaryRef.current, status: 'ready', error: null }),
}));

// The settings gear needs the auth context, which is irrelevant to this screen.
vi.mock('@/features/settings/SettingsGear', () => ({ SettingsGear: () => null }));

// The sound engine is recorded, NOT replaced: `playSound` still runs for real
// underneath, so the gating below is the shipping gate rather than a stub of
// it, and a call site that would throw in the engine still fails here. jsdom
// has no Web Audio, so the real call is a silent no-op unless a test hands the
// engine a context factory.
vi.mock('@/lib/sfx', async (importOriginal) => {
  const actual = await importOriginal<typeof Sfx>();
  return {
    ...actual,
    playSound: (name: Sfx.SoundName) => {
      playSoundMock(name);
      actual.playSound(name);
    },
  };
});

// Imported after the mocks are registered so the component picks them up.
const { TodayScreen } = await import('./TodayScreen');
const { setAudioContextFactory } = await import('@/lib/sfx');
const { initFeedback, setFeedbackPreference } = await import('@/lib/feedback');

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

type User = ReturnType<typeof userEvent.setup>;

/** The tappable takings hero (its accessible name is its visible content). */
const heroButton = () => screen.getByRole('button', { name: /today.s takings/i });

/** The save half for a method; each half is one press that saves and records it. */
const addHalf = (method: 'cash' | 'card' = 'cash') =>
  screen.getByRole('button', { name: `Add trip, paid by ${method}` });

/** Open the trips sheet from the hero and return its dialog. */
async function openTrips(user: User) {
  await user.click(heroButton());
  return screen.getByRole('dialog', { name: /today.s trips/i });
}

/** The trips sheet leaves asynchronously after its exit animation. */
const tripsSheetGone = () =>
  waitFor(() =>
    expect(screen.queryByRole('dialog', { name: /today.s trips/i })).not.toBeInTheDocument(),
  );

/**
 * Node's experimental built-in localStorage shadows jsdom's here and resolves
 * to undefined, so provide a plain in-memory Storage (as the theme tests do).
 */
function stubLocalStorage() {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  stubLocalStorage();
  // The feedback switches are cached in their module, so a case that turns the
  // master off would otherwise leak into the next test. Restore them, then
  // refill the engine's preference seam the way boot does.
  setFeedbackPreference('sounds', true);
  setFeedbackPreference('keyClicks', true);
  initFeedback();
  quickFaresRef.current = [5, 10, 15];
  boundaryRef.current = 0;
  setState({
    transactions: [
      tx({ id: 'b', amount: 12.5 }),
      tx({ id: 'a', amount: 8, category: 'school_run' }),
    ],
  });
});

afterEach(() => {
  // Drops any context factory a case installed and clears the engine's sticky
  // "audio is impossible here" flag, which jsdom sets on the first real play.
  setAudioContextFactory(null);
});

describe('TodayScreen', () => {
  it('shows today’s takings and keeps the entries behind the hero', async () => {
    const user = userEvent.setup();
    renderScreen();
    expect(screen.getByText('20.50')).toBeInTheDocument(); // meter total
    expect(screen.getByText('2 trips')).toBeInTheDocument();
    // The list no longer lives on the page — it opens from the hero.
    expect(
      screen.queryByRole('button', { name: 'Edit Standard Fare of £12.50' }),
    ).not.toBeInTheDocument();

    const dialog = await openTrips(user);
    expect(
      within(dialog).getByRole('button', { name: 'Edit Standard Fare of £12.50' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Edit School Run of £8.00' }),
    ).toBeInTheDocument();
  });

  it('opens the trips sheet from the hero and closes it via Done, Escape and the backdrop', async () => {
    const user = userEvent.setup();
    renderScreen();

    const dialog = await openTrips(user);
    expect(within(dialog).getByText('2 entries · £20.50')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    await tripsSheetGone();

    await openTrips(user);
    await user.keyboard('{Escape}');
    await tripsSheetGone();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Close trip list' }));
    await tripsSheetGone();
  });

  it('opens the trips sheet with the keyboard', async () => {
    const user = userEvent.setup();
    renderScreen();

    heroButton().focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog', { name: /today.s trips/i })).toBeInTheDocument();
  });

  it('logs a fare through addFare and keeps the keypad ready', async () => {
    const user = userEvent.setup();
    renderScreen();

    // Card-machine entry: digits fill from the right as pennies, so 5 then 0 is £0.50.
    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(addHalf());

    expect(addFareMock).toHaveBeenCalledWith({
      date: TODAY,
      amount: 0.5,
      category: 'standard_fare',
      paymentMethod: 'cash',
    });
    expect(screen.getByText('Trip added')).toBeInTheDocument();
  });

  it('saves with the method of the half pressed, and names it in the confirmation', async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(addHalf('card'));

    // The pressed half is the method: it travels straight into the write.
    expect(addFareMock).toHaveBeenCalledWith({
      date: TODAY,
      amount: 0.5,
      category: 'standard_fare',
      paymentMethod: 'card',
    });
    // He is told what landed rather than left to trust the half he hit, and
    // both halves stay mounted underneath the confirmation.
    expect(screen.getByText(/Added/)).toHaveTextContent('card');
    expect(addHalf('cash')).toBeInTheDocument();
    expect(addHalf('card')).toBeInTheDocument();
  });

  it('carries no method between fares, and remembers none across a remount', async () => {
    const user = userEvent.setup();
    const { unmount } = renderScreen();

    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(addHalf('card'));

    // Nothing on the screen holds a method, so a card fare cannot bias the
    // next one: the following cash press writes cash.
    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(addHalf('cash'));
    expect(addFareMock).toHaveBeenLastCalledWith({
      date: TODAY,
      amount: 0.5,
      category: 'standard_fare',
      paymentMethod: 'cash',
    });

    // And nothing was remembered for the next launch either: a fresh mount
    // opens with the same two halves and no method chosen.
    unmount();
    renderScreen();
    expect(addHalf('cash')).toBeInTheDocument();
  });

  it('leaves no payment method setting on the console', () => {
    renderScreen();

    // The method is the button he presses now, so there is nothing to set:
    // the old toggle and its group are gone from the screen entirely.
    expect(screen.queryByRole('group', { name: 'Payment method' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cash' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Card' })).not.toBeInTheDocument();
  });

  it('keeps both halves disabled until the amount is saveable', async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(addHalf('cash')).toBeDisabled();
    expect(addHalf('card')).toBeDisabled();

    await user.click(screen.getByRole('button', { name: '5' }));
    expect(addHalf('cash')).toBeEnabled();
    expect(addHalf('card')).toBeEnabled();
    expect(addFareMock).not.toHaveBeenCalled();
  });

  it('renders the quick-fare chips from the subscribed presets', () => {
    quickFaresRef.current = [4, 7.5, 20];
    renderScreen();

    const row = screen.getByRole('group', { name: 'Quick fares' });
    const chips = within(row).getAllByRole('button');
    expect(chips.map((chip) => chip.textContent)).toEqual(['£4', '£7.50', '£20']);
  });

  it('fills the amount from a chip and Add commits the preset value', async () => {
    const user = userEvent.setup();
    renderScreen();

    const chip = screen.getByRole('button', { name: 'Set amount to £5.00' });
    await user.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'true');

    await user.click(addHalf());
    expect(addFareMock).toHaveBeenCalledWith({
      date: TODAY,
      amount: 5,
      category: 'standard_fare',
      paymentMethod: 'cash',
    });
  });

  it('keeps card-machine typing after a chip and unlights it on divergence', async () => {
    const user = userEvent.setup();
    renderScreen();

    const chip = screen.getByRole('button', { name: 'Set amount to £5.00' });
    await user.click(chip);
    // "500" + 0 → "5000": the amount diverges and the chip lets go.
    await user.click(screen.getByRole('button', { name: '0' }));
    expect(chip).toHaveAttribute('aria-pressed', 'false');

    await user.click(addHalf());
    expect(addFareMock).toHaveBeenCalledWith({
      date: TODAY,
      amount: 50,
      category: 'standard_fare',
      paymentMethod: 'cash',
    });
  });

  // The rack focus dims the keypad and the quick fares together while a key is
  // in the air, and the chips are a sibling of the pad rather than a child of
  // it — so the flag has to come out of the pad and land on the tray above
  // both. Real timers and `fireEvent`: `userEvent` deadlocks against a fake
  // clock here, and the hold is only 230ms.
  it('arms the rack focus on the tray the keypad and the chips share', async () => {
    const { container } = renderScreen();

    const tray = container.querySelector('.console-tray');
    expect(tray).not.toBeNull();
    expect(tray).not.toHaveClass('is-busy');

    // Down-stroke, not click: the press starts as the finger lands now.
    fireEvent.pointerDown(screen.getByRole('button', { name: '5' }));
    expect(tray).toHaveClass('is-busy');

    await waitFor(() => expect(tray).not.toHaveClass('is-busy'));
  });

  it('re-tints the chips with the active category accent', async () => {
    const user = userEvent.setup();
    renderScreen();

    const row = screen.getByRole('group', { name: 'Quick fares' });
    expect(row.style.getPropertyValue('--qf-accent')).toBe('var(--color-amber)');

    await user.click(screen.getByRole('button', { name: 'School Run' }));
    expect(row.style.getPropertyValue('--qf-accent')).toBe('var(--color-teal)');
  });

  it('deletes a fare through deleteFare', async () => {
    const user = userEvent.setup();
    renderScreen();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Delete School Run of £8.00' }));
    expect(deleteFareMock).toHaveBeenCalledWith('a');
  });

  it('edits a fare through the sheet', async () => {
    const user = userEvent.setup();
    renderScreen();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Edit Standard Fare of £12.50' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit trip' });
    expect(dialog).toBeInTheDocument();

    // The sheet plays its exit animation before committing, so await the save.
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(editFareMock).toHaveBeenCalledWith('b', {
        amount: 12.5,
        category: 'standard_fare',
        paymentMethod: 'cash',
      }),
    );
  });

  it('keeps the sheet keypad hidden until the amount is tapped', async () => {
    const user = userEvent.setup();
    renderScreen();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Edit Standard Fare of £12.50' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit trip' });
    expect(within(dialog).queryByRole('group', { name: 'Amount keypad' })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /change amount/ }));
    expect(within(dialog).getByRole('group', { name: 'Amount keypad' })).toBeInTheDocument();
  });

  it('saves a category change made through the chips', async () => {
    const user = userEvent.setup();
    renderScreen();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Edit School Run of £8.00' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit trip' });
    const chip = within(dialog).getByRole('button', { name: 'Standard Fare' });
    expect(chip).toHaveAttribute('aria-pressed', 'false');

    await user.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(editFareMock).toHaveBeenCalledWith('a', {
        amount: 8,
        category: 'standard_fare',
        paymentMethod: 'cash',
      }),
    );
  });

  it('tags each trip with its payment method, muted for a legacy fare', async () => {
    const user = userEvent.setup();
    setState({
      transactions: [
        tx({ id: 'c', amount: 20, paymentMethod: 'card' }),
        tx({ id: 'b', amount: 12.5, paymentMethod: 'cash' }),
        tx({ id: 'a', amount: 8 }), // legacy: no method recorded
      ],
    });
    renderScreen();

    const dialog = await openTrips(user);
    // Recorded fares show their method label; the legacy fare shows a muted "—".
    expect(within(dialog).getByText('Card')).toBeInTheDocument();
    expect(within(dialog).getByText('Cash')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Method not recorded')).toBeInTheDocument();
  });

  it('seeds the edit sheet from the fare’s method and saves a change', async () => {
    const user = userEvent.setup();
    setState({
      transactions: [tx({ id: 'b', amount: 12.5, paymentMethod: 'card' })],
    });
    renderScreen();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Edit Standard Fare of £12.50' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit trip' });

    // Seeded on the fare's stored method: Card pressed, Cash not.
    const cardChip = within(dialog).getByRole('button', { name: 'Card' });
    const cashChip = within(dialog).getByRole('button', { name: 'Cash' });
    expect(cardChip).toHaveAttribute('aria-pressed', 'true');
    expect(cashChip).toHaveAttribute('aria-pressed', 'false');

    // Correct it to cash; Save carries the changed method through.
    await user.click(cashChip);
    expect(cashChip).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(editFareMock).toHaveBeenCalledWith('b', {
        amount: 12.5,
        category: 'standard_fare',
        paymentMethod: 'cash',
      }),
    );
  });

  it('saves an amount retyped on the revealed keypad', async () => {
    const user = userEvent.setup();
    renderScreen();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Edit Standard Fare of £12.50' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit trip' });
    await user.click(within(dialog).getByRole('button', { name: 'Amount £12.50 — change amount' }));

    // Card-machine entry appends to the prefilled pennies: "1250" + 0 → £125.00.
    await user.click(within(dialog).getByRole('button', { name: '0' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(editFareMock).toHaveBeenCalledWith('b', {
        amount: 125,
        category: 'standard_fare',
        paymentMethod: 'cash',
      }),
    );
  });

  it('disables Save while the amount is deleted to nothing', async () => {
    const user = userEvent.setup();
    renderScreen();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Edit School Run of £8.00' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit trip' });
    await user.click(within(dialog).getByRole('button', { name: /change amount/ }));

    const backspace = within(dialog).getByRole('button', { name: 'Delete last digit' });
    await user.click(backspace);
    await user.click(backspace);
    await user.click(backspace);
    expect(within(dialog).getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  it('cancels without saving via the close button, Escape and the backdrop', async () => {
    const user = userEvent.setup();
    renderScreen();
    await openTrips(user);
    const openSheet = () =>
      user.click(screen.getByRole('button', { name: 'Edit Standard Fare of £12.50' }));
    // Closing plays a short exit animation, so the sheet leaves asynchronously.
    const sheetGone = () =>
      waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Edit trip' })).not.toBeInTheDocument(),
      );

    await openSheet();
    const dialog = screen.getByRole('dialog', { name: 'Edit trip' });
    await user.click(within(dialog).getByRole('button', { name: 'Close editor' }));
    await sheetGone();

    await openSheet();
    await user.keyboard('{Escape}');
    await sheetGone();
    // Escape closed only the top sheet — the trips sheet beneath stays open.
    expect(screen.getByRole('dialog', { name: /today.s trips/i })).toBeInTheDocument();

    await openSheet();
    // The backdrop is the close control that sits outside the dialog itself.
    const reopened = screen.getByRole('dialog', { name: 'Edit trip' });
    const backdrop = screen
      .getAllByRole('button', { name: 'Close editor' })
      .find((button) => !reopened.contains(button));
    if (backdrop === undefined) throw new Error('backdrop close control not found');
    await user.click(backdrop);
    await sheetGone();

    expect(editFareMock).not.toHaveBeenCalled();
  });

  it('deletes a fare from the sheet', async () => {
    const user = userEvent.setup();
    renderScreen();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Edit School Run of £8.00' }));
    await user.click(screen.getByRole('button', { name: 'Delete trip' }));
    await waitFor(() => expect(deleteFareMock).toHaveBeenCalledWith('a'));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Edit trip' })).not.toBeInTheDocument(),
    );
  });

  it('flashes only the saved card’s amount after the sheet closes', async () => {
    const user = userEvent.setup();
    renderScreen();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Edit Standard Fare of £12.50' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(editFareMock).toHaveBeenCalled());

    const saved = screen.getByRole('button', { name: 'Edit Standard Fare of £12.50' });
    expect(within(saved).getByText('£12.50')).toHaveClass('card-amt-flash');
    const other = screen.getByRole('button', { name: 'Edit School Run of £8.00' });
    expect(within(other).getByText('£8.00')).not.toHaveClass('card-amt-flash');
  });

  it('shows the loading, error and empty states inside the trips sheet', async () => {
    const user = userEvent.setup();
    setState({ transactions: [], status: 'loading' });
    const { rerender } = renderScreen();
    await openTrips(user);
    expect(screen.getByText(/loading today/i)).toBeInTheDocument();

    setState({ transactions: [], status: 'error', error: new Error('nope') });
    rerender(
      <ToastProvider>
        <TodayScreen />
      </ToastProvider>,
    );
    expect(screen.getByText(/can.t load your trips/i)).toBeInTheDocument();

    setState({ transactions: [] });
    rerender(
      <ToastProvider>
        <TodayScreen />
      </ToastProvider>,
    );
    expect(screen.getByText(/no trips yet/i)).toBeInTheDocument();
  });
});

/**
 * The three consequential sounds. These prove the policy — which sound fires,
 * where, how many times, and that the switches still govern it — never how
 * anything sounds: jsdom has no Web Audio, so the waveform is the mockup's
 * business and the car's.
 */
describe('TodayScreen — sound', () => {
  /** Every sound asked for so far, in order. */
  const played = () => playSoundMock.mock.calls.flat();

  /**
   * The same record with the keypad's ticks dropped. Typing a fare is what
   * these tests do to reach Add, and since Phase 4 every digit on the way there
   * asks for a tick of its own — which is the keypad's business, covered in
   * `Keypad.test.tsx`, and only noise in an assertion about consequences.
   */
  const consequences = () => played().filter((name) => name !== 'tick' && name !== 'backspace');

  /** A context factory that records being reached without pretending to work. */
  function watchAudioLayer() {
    const factory = vi.fn(() => ({}) as unknown as AudioContext);
    setAudioContextFactory(factory);
    return factory;
  }

  it('sounds Saved once when a fare is added, and reaches the audio layer', async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    // Watched only from here, so what reaches the audio layer below is Saved
    // itself and not a tick from one of the digits above.
    const factory = watchAudioLayer();
    await user.click(addHalf());

    expect(consequences()).toEqual(['saved']);
    // Not merely requested: the engine actually went for a context.
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('sounds Failed when the write is rejected, alongside the toast', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // Rejected on call, not up front: a pre-built rejected promise sits
    // unhandled until the click reaches it, which Node reports as an error.
    addFareMock.mockImplementationOnce(() => Promise.reject(new Error('permission denied')));
    renderScreen();

    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(addHalf());

    await waitFor(() => expect(screen.getByText('Could not save trip')).toBeInTheDocument());
    // Saved fired at the point of action, as the toast did, and the rejection
    // arriving later puts Failed on top of it. Nothing can retract either one:
    // offline the promise never settles and the fare really is saved.
    expect(consequences()).toEqual(['saved', 'failed']);
  });

  it('sounds Deleted once from the trips sheet', async () => {
    const user = userEvent.setup();
    renderScreen();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Delete School Run of £8.00' }));

    expect(deleteFareMock).toHaveBeenCalledWith('a');
    expect(played()).toEqual(['deleted']);
  });

  it('sounds Deleted once from the edit sheet too', async () => {
    const user = userEvent.setup();
    renderScreen();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Edit School Run of £8.00' }));
    await user.click(screen.getByRole('button', { name: 'Delete trip' }));

    await waitFor(() => expect(deleteFareMock).toHaveBeenCalledWith('a'));
    // Both routes meet in `removeTrip`, so neither doubles up.
    expect(played()).toEqual(['deleted']);
  });

  it('stays silent when an edit succeeds', async () => {
    const user = userEvent.setup();
    renderScreen();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Edit Standard Fare of £12.50' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(editFareMock).toHaveBeenCalled());
    // A correction he is looking straight at is not a consequence.
    expect(played()).toEqual([]);
  });

  it('sounds Failed and never Saved when an edit is rejected', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    editFareMock.mockImplementationOnce(() => Promise.reject(new Error('permission denied')));
    renderScreen();

    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Edit Standard Fare of £12.50' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.getByText('Could not save changes')).toBeInTheDocument());
    expect(played()).toEqual(['failed']);
  });

  it('makes no noise at all with the master switch off', async () => {
    const user = userEvent.setup();
    const factory = watchAudioLayer();
    setFeedbackPreference('sounds', false);
    renderScreen();

    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(addHalf());
    await openTrips(user);
    await user.click(screen.getByRole('button', { name: 'Delete School Run of £8.00' }));

    // The call sites still ask — deliberately, because the gate belongs in one
    // place. Nothing reaches the audio layer: no sound, and no context either.
    // Asserted unfiltered on purpose: the two ticks from the digits are part of
    // what the master switch has to silence.
    expect(played()).toEqual(['tick', 'tick', 'saved', 'deleted']);
    expect(factory).not.toHaveBeenCalled();
  });
});

/**
 * The working day. Friday 24 July 2026 is the night being worked and Saturday
 * the 25th is the calendar day its small hours fall in, matching the mockup's
 * scenario. The clock is controlled throughout, so these hold whatever time the
 * suite actually runs at.
 */
describe('TodayScreen — the shift day', () => {
  const FRIDAY = '2026-07-24';
  const SATURDAY = '2026-07-25';
  const AT_THREE = 180;

  /** Move the system clock to a local time on Saturday 25 July 2026. */
  function setClock(hours: number, minutes: number): void {
    vi.setSystemTime(new Date(2026, 6, 25, hours, minutes));
  }

  /** The takings hero, whatever day it is currently naming. */
  const hero = () => screen.getByRole('button', { name: /.s takings/i });

  /**
   * The hero animates a changed total over 420ms of rAF, which the fake clock
   * also drives — step past it so the figure has settled before it is read.
   */
  function settleHero(): void {
    act(() => void vi.advanceTimersByTime(1000));
  }

  beforeEach(() => {
    // `shouldAdvanceTime` keeps the fake clock ticking along with the real one,
    // which is what lets userEvent's own delays resolve; the pinned start time
    // is what the assertions actually depend on.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    boundaryRef.current = AT_THREE;
    // The night's takings, filed under the night that earned them.
    setState({
      transactions: [
        tx({ id: 'b', amount: 12.5, date: FRIDAY }),
        tx({ id: 'a', amount: 8, date: FRIDAY, category: 'school_run' }),
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps counting the night before, and says which night it is', async () => {
    const user = userEvent.setup();
    setClock(0, 40);
    renderScreen();

    // The header names the shift day, not the calendar day.
    expect(screen.getByText('Friday')).toBeInTheDocument();
    const marker = screen.getByText('night shift · 24 July');
    expect(marker).toHaveClass('text-night');

    // The hero still holds the night's money, under that night's name.
    expect(hero()).toHaveAccessibleName(/friday.s takings/i);
    expect(screen.getByText('20.50')).toBeInTheDocument();
    expect(screen.getByText('2 trips')).toBeInTheDocument();

    // ...and so does the sheet behind it.
    await user.click(hero());
    const dialog = screen.getByRole('dialog', { name: 'Friday’s trips' });
    expect(within(dialog).getByRole('heading', { name: 'Friday' })).toBeInTheDocument();
  });

  it('stamps a fare added in the night window with the night that earned it', async () => {
    const user = userEvent.setup();
    setClock(0, 40);
    renderScreen();

    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(addHalf());

    expect(addFareMock).toHaveBeenCalledWith({
      date: FRIDAY,
      amount: 0.5,
      category: 'standard_fare',
      paymentMethod: 'cash',
    });
  });

  it('rolls over to the new day once the boundary has passed', async () => {
    const user = userEvent.setup();
    setClock(3, 10);
    renderScreen();

    expect(screen.getByText('Saturday')).toBeInTheDocument();
    expect(screen.getByText('25 July')).toBeInTheDocument();
    expect(screen.queryByText(/night shift/)).not.toBeInTheDocument();
    expect(hero()).toHaveAccessibleName(/today.s takings/i);

    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(addHalf());
    expect(addFareMock).toHaveBeenCalledWith({
      date: SATURDAY,
      amount: 0.5,
      category: 'standard_fare',
      paymentMethod: 'cash',
    });
  });

  it('rolls over live, without the screen being reopened', () => {
    setClock(2, 59);
    renderScreen();
    expect(screen.getByText('Friday')).toBeInTheDocument();
    expect(screen.getByText('20.50')).toBeInTheDocument();

    // The frozen `new Date()` this replaced would have sat on Friday all night.
    act(() => void vi.advanceTimersByTime(60_000));
    settleHero();

    expect(screen.getByText('Saturday')).toBeInTheDocument();
    expect(screen.queryByText(/night shift/)).not.toBeInTheDocument();
    expect(hero()).toHaveAccessibleName(/today.s takings/i);
    // A genuinely new day starting empty: plain £0.00, no error state.
    expect(screen.getByText('0.00')).toBeInTheDocument();
    expect(screen.getByText('0 trips')).toBeInTheDocument();
  });

  it('re-reads the clock when the app returns to the foreground', () => {
    setClock(2, 59);
    renderScreen();
    expect(screen.getByText('Friday')).toBeInTheDocument();

    // Asleep in a pocket across the boundary, so the timeout never ran.
    setClock(7, 0);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(screen.getByText('Saturday')).toBeInTheDocument();
  });

  it('behaves exactly as a calendar day with the boundary at midnight', async () => {
    const user = userEvent.setup();
    boundaryRef.current = 0;
    setClock(0, 40);
    renderScreen();

    // Same instant as the night-window case, and none of it applies.
    expect(screen.getByText('Saturday')).toBeInTheDocument();
    expect(screen.getByText('25 July')).toBeInTheDocument();
    expect(screen.queryByText(/night shift/)).not.toBeInTheDocument();
    expect(hero()).toHaveAccessibleName(/today.s takings/i);
    // Friday's fares are the previous day's now, so the day starts empty.
    expect(screen.getByText('0.00')).toBeInTheDocument();

    await user.click(hero());
    expect(screen.getByRole('dialog', { name: 'Today’s trips' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(addHalf());
    expect(addFareMock).toHaveBeenCalledWith({
      date: SATURDAY,
      amount: 0.5,
      category: 'standard_fare',
      paymentMethod: 'cash',
    });
  });
});
