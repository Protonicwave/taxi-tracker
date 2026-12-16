import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/ui/ToastProvider';

const {
  addMock,
  updateMock,
  removeMock,
  signOutMock,
  amountsRef,
  setThemeMock,
  themeRef,
  setAccentMock,
  accentRef,
  previewHueMock,
  commitHueMock,
  hueRef,
  setBoundaryMock,
  boundaryRef,
} = vi.hoisted(() => ({
  addMock: vi.fn(() => Promise.resolve()),
  updateMock: vi.fn(() => Promise.resolve()),
  removeMock: vi.fn(() => Promise.resolve()),
  signOutMock: vi.fn(() => Promise.resolve()),
  amountsRef: { current: [5, 10, 15] as readonly number[] },
  setThemeMock: vi.fn(),
  themeRef: { current: 'light' as 'light' | 'dark' | 'auto' },
  setAccentMock: vi.fn(),
  accentRef: {
    current: 'amber' as 'amber' | 'ocean' | 'violet' | 'rose' | 'graphite' | 'custom',
  },
  previewHueMock: vi.fn(),
  commitHueMock: vi.fn(),
  hueRef: { current: 250 },
  setBoundaryMock: vi.fn(() => Promise.resolve()),
  // The stored 3:00 am default, so the block renders its normal state.
  boundaryRef: { current: 180 },
}));

// The sheet reads the shared amounts and calls the mutations; the real
// module opens a Firestore stream, so both sides are mocked here.
vi.mock('@/data/quick-fares', () => ({
  useQuickFares: () => ({ amounts: amountsRef.current, status: 'ready', error: null }),
  addQuickFare: addMock,
  updateQuickFare: updateMock,
  removeQuickFare: removeMock,
  MIN_QUICK_FARES: 1,
  MAX_QUICK_FARES: 4,
}));

// Likewise the shared working-day boundary: the sheet reads it and writes it,
// and the real module opens a Firestore stream.
vi.mock('@/data/day-boundary', () => ({
  useDayBoundary: () => ({ boundaryMinutes: boundaryRef.current, status: 'ready', error: null }),
  setDayBoundary: setBoundaryMock,
}));

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({ user: { email: 'driver@example.com' }, signOut: signOutMock }),
}));

// The sheet's tax-year section reads the fares; the real module opens a
// Firestore stream.
vi.mock('@/data/transactions', () => ({
  useTransactions: () => ({ transactions: [], status: 'ready' }),
}));

// The theme engine owns document-level state and localStorage (covered by its
// own tests); the sheet only reads the preferences and calls the setters.
vi.mock('@/lib/theme', () => ({
  useThemePreference: () => [themeRef.current, setThemeMock] as const,
  useAccentPreference: () => [accentRef.current, setAccentMock] as const,
  useCustomHue: () => [hueRef.current, previewHueMock, commitHueMock] as const,
}));

// Imported after the mocks are registered so the components pick them up.
const { SettingsGear } = await import('./SettingsGear');
// NOT mocked, unlike the theme: the feedback switches are plain booleans over
// localStorage with no document-level state, so the sheet is tested against the
// real module. It caches, hence the reset below.
const { readFeedbackPreferences, setFeedbackPreference } = await import('@/lib/feedback');

function renderGear() {
  return render(
    <ToastProvider>
      <SettingsGear />
    </ToastProvider>,
  );
}

type User = ReturnType<typeof userEvent.setup>;

async function openSheet(user: User): Promise<HTMLElement> {
  await user.click(screen.getByRole('button', { name: 'Settings' }));
  return screen.getByRole('dialog', { name: 'Settings' });
}

/** Closing plays a short exit animation, so the sheet leaves asynchronously. */
function sheetGone() {
  return waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument(),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  amountsRef.current = [5, 10, 15];
  themeRef.current = 'light';
  accentRef.current = 'amber';
  hueRef.current = 250;
  boundaryRef.current = 180;
  // The module caches across tests in this file; put every switch back on.
  setFeedbackPreference('sounds', true);
  setFeedbackPreference('keyClicks', true);
  setFeedbackPreference('haptics', true);
});

describe('SettingsGear', () => {
  it('opens the Settings sheet listing the presets, the add pill and the account', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    const pills = within(dialog).getByRole('group', { name: 'Quick fare presets' });
    expect(
      within(pills)
        .getAllByRole('button')
        .map((pill) => pill.textContent),
    ).toEqual(['£5.00', '£10.00', '£15.00', '+']);
    expect(within(dialog).getByText('driver@example.com')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('shows the Appearance control above Quick fares with the stored choice active', async () => {
    const user = userEvent.setup();
    themeRef.current = 'auto';
    renderGear();

    const dialog = await openSheet(user);
    const appearance = within(dialog).getByRole('group', { name: 'Appearance' });
    const options = within(appearance).getAllByRole('button');
    expect(options.map((option) => option.textContent)).toEqual(['☀Light', '☾Dark', '◐Auto']);
    expect(options.map((option) => option.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'true',
    ]);

    // Appearance sits above the Quick fares section, matching the mockup.
    const presets = within(dialog).getByRole('group', { name: 'Quick fare presets' });
    expect(
      appearance.compareDocumentPosition(presets) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('switches the theme on tap', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Dark' }));
    expect(setThemeMock).toHaveBeenCalledWith('dark');

    await user.click(within(dialog).getByRole('button', { name: 'Auto' }));
    expect(setThemeMock).toHaveBeenCalledWith('auto');
  });

  it('shows the Colour row between Appearance and Quick fares with the stored accent active', async () => {
    const user = userEvent.setup();
    accentRef.current = 'rose';
    renderGear();

    const dialog = await openSheet(user);
    const colour = within(dialog).getByRole('group', { name: 'Colour' });
    const swatches = within(colour).getAllByRole('button');
    expect(swatches.map((swatch) => swatch.textContent)).toEqual([
      'Amber',
      'Ocean',
      'Violet',
      'Rose',
      'Graphite',
      'Custom',
    ]);
    expect(swatches.map((swatch) => swatch.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'false',
      'true',
      'false',
      'false',
    ]);

    // Colour sits below Appearance and above Quick fares, matching the mockup.
    const appearance = within(dialog).getByRole('group', { name: 'Appearance' });
    const presets = within(dialog).getByRole('group', { name: 'Quick fare presets' });
    expect(
      appearance.compareDocumentPosition(colour) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      colour.compareDocumentPosition(presets) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('switches the accent on tap', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Ocean' }));
    expect(setAccentMock).toHaveBeenCalledWith('ocean');

    await user.click(within(dialog).getByRole('button', { name: 'Custom' }));
    expect(setAccentMock).toHaveBeenCalledWith('custom');
  });

  it('keeps the hue panel folded unless Custom is active', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    expect(
      within(dialog).queryByRole('slider', { name: 'Custom accent hue' }),
    ).not.toBeInTheDocument();
    expect(within(dialog).queryByText('Your colour')).not.toBeInTheDocument();
  });

  it('unfolds the hue panel while Custom is active, naming the stored hue', async () => {
    const user = userEvent.setup();
    accentRef.current = 'custom';
    hueRef.current = 85;
    renderGear();

    const dialog = await openSheet(user);
    const slider = within(dialog).getByRole('slider', { name: 'Custom accent hue' });
    expect((slider as HTMLInputElement).value).toBe('85');
    expect(within(dialog).getByText('Your colour')).toBeInTheDocument();
    // 85° sits in the mockup's Gold band — the readout names the band.
    expect(within(dialog).getByText('Gold')).toBeInTheDocument();
  });

  it('previews the hue live while dragging and commits when the drag settles', async () => {
    const user = userEvent.setup();
    accentRef.current = 'custom';
    renderGear();

    const dialog = await openSheet(user);
    const slider = within(dialog).getByRole('slider', { name: 'Custom accent hue' });

    // Each drag frame previews live — the engine's no-fade, no-persist path.
    fireEvent.change(slider, { target: { value: '310' } });
    expect(previewHueMock).toHaveBeenCalledWith(310);
    expect(commitHueMock).not.toHaveBeenCalled();

    // Releasing the pointer settles the drag and persists the hue.
    fireEvent.pointerUp(slider);
    expect(commitHueMock).toHaveBeenCalledTimes(1);

    // Keyboard: arrow keys re-tint live too, and the key release persists.
    fireEvent.keyUp(slider, { key: 'ArrowRight' });
    expect(commitHueMock).toHaveBeenCalledTimes(2);
  });

  it('shows the three Feedback switches between Colour and Quick fares, all on by default', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    const switches = within(dialog).getAllByRole('switch');
    expect(switches.map((control) => control.getAttribute('aria-label'))).toEqual([
      'Sounds',
      'Key clicks',
      'Haptics',
    ]);
    // He asked for this, so it works before he has ever opened Settings.
    switches.forEach((control) => expect(control).toBeChecked());

    const colour = within(dialog).getByRole('group', { name: 'Colour' });
    const presets = within(dialog).getByRole('group', { name: 'Quick fare presets' });
    const feedback = within(dialog).getByText('Feedback');
    expect(colour.compareDocumentPosition(feedback) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(feedback.compareDocumentPosition(presets) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('renders a stored off switch as off', async () => {
    const user = userEvent.setup();
    setFeedbackPreference('keyClicks', false);
    renderGear();

    const dialog = await openSheet(user);
    expect(within(dialog).getByRole('switch', { name: 'Key clicks' })).not.toBeChecked();
    // Key clicks is its own switch, not a sub-setting: the master is untouched.
    expect(within(dialog).getByRole('switch', { name: 'Sounds' })).toBeChecked();
  });

  it('toggles each switch independently and remembers it', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('switch', { name: 'Sounds' }));
    expect(within(dialog).getByRole('switch', { name: 'Sounds' })).not.toBeChecked();
    expect(readFeedbackPreferences()).toEqual({
      sounds: false,
      keyClicks: true,
      haptics: true,
    });

    await user.click(within(dialog).getByRole('switch', { name: 'Haptics' }));
    expect(readFeedbackPreferences().haptics).toBe(false);

    // And back, so nothing is one-way.
    await user.click(within(dialog).getByRole('switch', { name: 'Sounds' }));
    expect(within(dialog).getByRole('switch', { name: 'Sounds' })).toBeChecked();
    expect(readFeedbackPreferences().sounds).toBe(true);
  });

  it('says out loud that haptics do nothing on an iPhone', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    expect(within(dialog).getByText(/iPhone does not support this/)).toBeInTheDocument();
  });

  it('hides the add pill at the cap of four presets', async () => {
    const user = userEvent.setup();
    amountsRef.current = [5, 10, 15, 20];
    renderGear();

    const dialog = await openSheet(user);
    expect(
      within(dialog).queryByRole('button', { name: 'Add a quick fare' }),
    ).not.toBeInTheDocument();
  });

  it('edits a preset like editing a fare: keypad on demand, Save commits it', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Edit the £10.00 quick fare' }));

    // The editor opens on the prefilled amount with the keypad still folded.
    expect(within(dialog).getByText('Edit quick fare')).toBeInTheDocument();
    expect(within(dialog).queryByRole('group', { name: 'Amount keypad' })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Amount £10.00 — change amount' }));
    expect(within(dialog).getByRole('group', { name: 'Amount keypad' })).toBeInTheDocument();

    // Card-machine entry appends to the prefilled pennies: "1000" + 0 → £100.00.
    await user.click(within(dialog).getByRole('button', { name: '0' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(updateMock).toHaveBeenCalledWith([5, 10, 15], 1, 100);
    // Save returns to the list view.
    expect(within(dialog).getByRole('group', { name: 'Quick fare presets' })).toBeInTheDocument();
  });

  it('adds a new preset with the keypad already unfolded', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Add a quick fare' }));

    expect(within(dialog).getByText('New quick fare')).toBeInTheDocument();
    expect(within(dialog).getByRole('group', { name: 'Amount keypad' })).toBeInTheDocument();
    // Nothing typed yet, so Save is disabled and Remove is absent for a new one.
    expect(within(dialog).getByRole('button', { name: 'Save changes' })).toBeDisabled();
    expect(
      within(dialog).queryByRole('button', { name: 'Remove quick fare' }),
    ).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: '7' }));
    await user.click(within(dialog).getByRole('button', { name: '5' }));
    await user.click(within(dialog).getByRole('button', { name: '0' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(addMock).toHaveBeenCalledWith([5, 10, 15], 7.5);
    expect(within(dialog).getByRole('group', { name: 'Quick fare presets' })).toBeInTheDocument();
  });

  it('disables Save while the amount is deleted to nothing', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Edit the £5.00 quick fare' }));
    await user.click(within(dialog).getByRole('button', { name: /change amount/ }));

    const backspace = within(dialog).getByRole('button', { name: 'Delete last digit' });
    await user.click(backspace);
    await user.click(backspace);
    await user.click(backspace);
    expect(within(dialog).getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  it('removes the edited preset', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Edit the £5.00 quick fare' }));
    await user.click(within(dialog).getByRole('button', { name: 'Remove quick fare' }));

    expect(removeMock).toHaveBeenCalledWith([5, 10, 15], 0);
    expect(within(dialog).getByRole('group', { name: 'Quick fare presets' })).toBeInTheDocument();
  });

  it('hides Remove for the last remaining preset', async () => {
    const user = userEvent.setup();
    amountsRef.current = [5];
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Edit the £5.00 quick fare' }));
    expect(
      within(dialog).queryByRole('button', { name: 'Remove quick fare' }),
    ).not.toBeInTheDocument();
  });

  it('cancels the editor back to the list keeping the old value', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Edit the £5.00 quick fare' }));
    await user.click(within(dialog).getByRole('button', { name: /change amount/ }));
    await user.click(within(dialog).getByRole('button', { name: '0' }));
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(within(dialog).getByRole('group', { name: 'Quick fare presets' })).toBeInTheDocument();
    expect(updateMock).not.toHaveBeenCalled();
    expect(addMock).not.toHaveBeenCalled();
  });

  it('backs out one view at a time on Escape', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Edit the £5.00 quick fare' }));

    // Escape in the editor returns to the list, keeping the sheet open.
    await user.keyboard('{Escape}');
    expect(within(dialog).getByRole('group', { name: 'Quick fare presets' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();

    // Escape in the list closes the sheet.
    await user.keyboard('{Escape}');
    await sheetGone();
  });

  it('closes from the list ✕ and from the backdrop', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Close settings' }));
    await sheetGone();

    // The backdrop is the close control that sits outside the dialog itself.
    const reopened = await openSheet(user);
    const backdrop = screen
      .getAllByRole('button', { name: 'Close settings' })
      .find((button) => !reopened.contains(button));
    if (backdrop === undefined) throw new Error('backdrop close control not found');
    await user.click(backdrop);
    await sheetGone();
  });

  it('shows the Working day block between Quick fares and Account, at the stored boundary', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    const heading = within(dialog).getByText('Working day');

    // The eyebrow and the value share one live region, so a step announces
    // "Day starts at 3:00 am" rather than a bare time.
    const readout = within(dialog).getByRole('status');
    expect(readout).toHaveTextContent('Day starts at');
    expect(readout).toHaveTextContent('3:00 am');

    expect(within(dialog).getByText(/count towards the night before/).textContent).toBe(
      'Fares logged before 3:00 am count towards the night before.',
    );

    // Below Quick fares and above Account, matching the mockup.
    const presets = within(dialog).getByRole('group', { name: 'Quick fare presets' });
    const account = within(dialog).getByText('Account');
    expect(
      presets.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      heading.compareDocumentPosition(account) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('steps the boundary by half an hour in each direction', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Start the working day later' }));
    expect(setBoundaryMock).toHaveBeenCalledWith(210);

    await user.click(within(dialog).getByRole('button', { name: 'Start the working day earlier' }));
    expect(setBoundaryMock).toHaveBeenCalledWith(150);
  });

  it('reads as off at midnight, with − disabled', async () => {
    const user = userEvent.setup();
    boundaryRef.current = 0;
    renderGear();

    const dialog = await openSheet(user);
    expect(within(dialog).getByRole('status')).toHaveTextContent('Midnight');
    expect(within(dialog).getByText(/each day ends at midnight/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/count towards the night before/)).not.toBeInTheDocument();

    expect(
      within(dialog).getByRole('button', { name: 'Start the working day earlier' }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole('button', { name: 'Start the working day later' }),
    ).toBeEnabled();
  });

  it('disables + at the 6:00 am ceiling', async () => {
    const user = userEvent.setup();
    boundaryRef.current = 360;
    renderGear();

    const dialog = await openSheet(user);
    expect(within(dialog).getByRole('status')).toHaveTextContent('6:00 am');
    expect(
      within(dialog).getByRole('button', { name: 'Start the working day later' }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole('button', { name: 'Start the working day earlier' }),
    ).toBeEnabled();
  });

  it('hides the decorative day bar from assistive technology', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    // The caption already says this in words; the bar is illustration only.
    expect(
      within(dialog).getByText('Counts as today').closest('[aria-hidden="true"]'),
    ).not.toBeNull();
  });

  it('surfaces a toast when the boundary write is rejected', async () => {
    const user = userEvent.setup();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    setBoundaryMock.mockImplementationOnce(() => Promise.reject(new Error('rules denied')));
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Start the working day later' }));

    expect(await screen.findByText('Could not save the working day')).toBeInTheDocument();
    errorSpy.mockRestore();
  });

  it('signs out from the Account section', async () => {
    const user = userEvent.setup();
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Sign out' }));
    expect(signOutMock).toHaveBeenCalled();
  });

  it('surfaces a toast when a preset write is rejected', async () => {
    const user = userEvent.setup();
    // The DEV path logs the failure; keep the test output quiet.
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    // Reject lazily so the promise exists only once `persist` is attached to it.
    updateMock.mockImplementationOnce(() => Promise.reject(new Error('rules denied')));
    renderGear();

    const dialog = await openSheet(user);
    await user.click(within(dialog).getByRole('button', { name: 'Edit the £5.00 quick fare' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Could not save quick fare')).toBeInTheDocument();
    errorSpy.mockRestore();
  });
});
