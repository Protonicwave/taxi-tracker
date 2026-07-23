import { useEffect, useRef, useState } from 'react';
import {
  addQuickFare,
  MAX_QUICK_FARES,
  MIN_QUICK_FARES,
  removeQuickFare,
  updateQuickFare,
  useQuickFares,
} from '@/data/quick-fares';
import { useAuth } from '@/features/auth/useAuth';
import { amountToInput, applyKey, formatAmount, parseAmount } from '@/features/trips/amount';
import { cn } from '@/lib/cn';
import { type ThemePreference, useThemePreference } from '@/lib/theme';
import { Keypad } from '@/ui/Keypad';
import { useShowToast } from '@/ui/toast-context';

/** How long the sheet's exit animation runs before the parent may unmount it. */
const EXIT_MS = 180;

/** The Appearance choices, in the mockup's order. Icons are decorative. */
const THEME_OPTIONS: readonly { value: ThemePreference; icon: string; label: string }[] = [
  { value: 'light', icon: '☀', label: 'Light' },
  { value: 'dark', icon: '☾', label: 'Dark' },
  { value: 'auto', icon: '◐', label: 'Auto' },
];

/** True when the user has asked the OS to reduce motion. Guarded for SSR/jsdom. */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** The editor drilled into: one existing preset by position, or a new one. */
type EditorTarget = { kind: 'edit'; index: number } | { kind: 'new' };

interface SettingsSheetProps {
  /** Dismiss the sheet without further action. */
  onClose: () => void;
}

/**
 * The Settings sheet behind the header gear: a list view — the quick-fare
 * presets as pills (plus a dashed + up to the cap of four) and the Account
 * section that now houses sign out — and, drilled in by tapping a pill, a
 * per-preset editor with the exact trip-edit anatomy: the big tappable amount
 * with its pencil, the rule going live as the compact keypad unfolds, Save
 * changes committing that one preset, and a red remove link (hidden for a new
 * preset and for the last remaining one). Escape backs out one level at a
 * time; every full close plays the trip editor's exit-then-commit animation.
 *
 * Preset writes are fire-and-forget like the console's addFare: the shared
 * live subscription updates the console chips at once (even offline), so only
 * a genuine rejection surfaces a toast.
 */
export function SettingsSheet({ onClose }: SettingsSheetProps) {
  const { amounts } = useQuickFares();
  const { user, signOut } = useAuth();
  const show = useShowToast();
  const [themePreference, setThemePreference] = useThemePreference();

  const [editor, setEditor] = useState<EditorTarget | null>(null);
  const [amount, setAmount] = useState('');
  const [padOpen, setPadOpen] = useState(false);
  // While true the exit animation is playing and nothing is interactable.
  const [closing, setClosing] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  /**
   * Play the exit animation, then run the commit — which is what unmounts the
   * sheet via the parent — once the exit ends. Under reduced motion the commit
   * runs at once. The timeout is deliberately never cleared: it carries the
   * user's action, which must still land even if the sheet is torn down early.
   */
  const dismiss = (action: () => void) => {
    if (closing) return;
    if (prefersReducedMotion()) {
      action();
      return;
    }
    setClosing(true);
    setTimeout(action, EXIT_MS);
  };

  const openEditor = (index: number) => {
    const preset = amounts[index];
    if (preset === undefined) return;
    setEditor({ kind: 'edit', index });
    setAmount(amountToInput(preset));
    setPadOpen(false);
  };

  const openNew = () => {
    setEditor({ kind: 'new' });
    setAmount('');
    // A new preset is all about the amount, so the keypad starts unfolded.
    setPadOpen(true);
  };

  /** Leave the editor without saving; the old value stays untouched. */
  const backToList = () => {
    setEditor(null);
    setAmount('');
    setPadOpen(false);
  };

  // Escape backs out one level: the editor returns to the list, the list
  // closes the sheet. Kept in a ref so the mount effect installs one handler.
  const escapeRef = useRef<() => void>(() => {});
  escapeRef.current = () => {
    if (editor !== null) backToList();
    else dismiss(onClose);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialog?.focus();

    // Trap Tab within the sheet and back out on Escape, so keyboard and
    // screen-reader users cannot wander into the inert content behind it.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        escapeRef.current();
        return;
      }
      if (event.key !== 'Tab' || dialog === null) return;
      const focusable = dialog.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (first === undefined || last === undefined) return;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    // Lock background scroll while the sheet is open.
    const { body } = document;
    const previousOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, []);

  // Swapping views unmounts whichever control was focused; pull focus back
  // onto the sheet so keyboard users (and the trap) never lose their place.
  const view = editor === null ? 'list' : 'editor';
  useEffect(() => {
    dialogRef.current?.focus();
  }, [view]);

  /** Fire a preset write and forget it (mirrors the console's addFare use). */
  const persist = (op: Promise<void>, failMessage: string) => {
    op.catch((cause: unknown) => {
      if (import.meta.env.DEV) console.error(failMessage, cause);
      show(failMessage);
    });
  };

  const value = parseAmount(amount);
  const canSave = value !== null;

  /** Commit this one preset — there is no sheet-level save. */
  const save = () => {
    if (editor === null || value === null) return;
    persist(
      editor.kind === 'new'
        ? addQuickFare(amounts, value)
        : updateQuickFare(amounts, editor.index, value),
      'Could not save quick fare',
    );
    backToList();
  };

  const remove = () => {
    if (editor === null || editor.kind !== 'edit') return;
    persist(removeQuickFare(amounts, editor.index), 'Could not remove quick fare');
    backToList();
  };

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex flex-col justify-end',
        closing && 'pointer-events-none',
      )}
    >
      <button
        type="button"
        aria-label="Close settings"
        onClick={() => dismiss(onClose)}
        className={cn('sheet-backdrop absolute inset-0 cursor-default', closing && 'is-closing')}
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        tabIndex={-1}
        className={cn(
          'sheet-panel relative mx-auto max-h-[calc(100svh-40px)] w-full max-w-[440px] overflow-y-auto overscroll-contain rounded-t-[24px] bg-sheet px-[18px] pt-4 pb-6 outline-none',
          closing && 'is-closing',
        )}
      >
        <div aria-hidden="true" className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-line" />

        {editor === null ? (
          <>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-[750] text-ink">Settings</h2>
              <button
                type="button"
                onClick={() => dismiss(onClose)}
                aria-label="Close settings"
                className="rounded-lg px-2 py-1 text-[18px] leading-none text-muted transition-colors active:bg-panel-2"
              >
                ✕
              </button>
            </div>

            <p className="mx-0.5 mt-0.5 mb-2 text-[11px] font-extrabold tracking-[0.16em] text-ink-2 uppercase">
              Appearance
            </p>
            <div role="group" aria-label="Appearance" className="theme-seg">
              {THEME_OPTIONS.map(({ value, icon, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={themePreference === value}
                  onClick={() => setThemePreference(value)}
                  className="theme-opt"
                >
                  <span aria-hidden="true" className="theme-opt-icon">
                    {icon}
                  </span>
                  {label}
                </button>
              ))}
            </div>

            <p className="mx-0.5 mt-3.5 mb-1 text-[11px] font-extrabold tracking-[0.16em] text-ink-2 uppercase">
              Quick fares
            </p>
            <p className="mx-0.5 mb-[11px] text-[12px] leading-[1.45] font-semibold text-muted">
              Your one-tap amounts on the Today screen. Tap one to change it, or <b>+</b> to add
              another.
            </p>

            <div role="group" aria-label="Quick fare presets" className="pset-row">
              {amounts.map((preset, index) => {
                // One pounds → pennies conversion feeds the label and the
                // accessible name, so the two always agree.
                const input = amountToInput(preset);
                return (
                  <button
                    // Presets may repeat and reorder wholesale, so position is the key.
                    key={index}
                    type="button"
                    aria-label={`Edit the £${formatAmount(input)} quick fare`}
                    onClick={() => openEditor(index)}
                    className="pset-pill mono"
                  >
                    <span aria-hidden="true" className="mr-px text-[13px] text-muted">
                      £
                    </span>
                    {formatAmount(input)}
                  </button>
                );
              })}
              {amounts.length < MAX_QUICK_FARES && (
                <button
                  type="button"
                  aria-label="Add a quick fare"
                  onClick={openNew}
                  className="pset-add"
                >
                  +
                </button>
              )}
            </div>

            <div className="mt-[18px] border-t border-line pt-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-px">
                  <span className="text-[11px] font-extrabold tracking-[0.16em] text-ink-2 uppercase">
                    Account
                  </span>
                  <span className="truncate text-[12.5px] font-semibold text-muted">
                    {user?.email ?? user?.displayName ?? 'Signed in'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="flex shrink-0 items-center gap-[7px] rounded-xl border-[1.5px] border-line bg-panel px-[13px] py-[9px] text-[12.5px] font-[750] text-red transition-colors active:bg-[color-mix(in_srgb,var(--color-red)_8%,var(--color-panel))]"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  Sign out
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-[750] text-ink">
                {editor.kind === 'new' ? 'New quick fare' : 'Edit quick fare'}
              </h2>
              <button
                type="button"
                onClick={backToList}
                aria-label="Cancel"
                className="rounded-lg px-2 py-1 text-[18px] leading-none text-muted transition-colors active:bg-panel-2"
              >
                ✕
              </button>
            </div>

            <button
              type="button"
              aria-label={`Amount £${formatAmount(amount)} — change amount`}
              aria-expanded={padOpen}
              onClick={() => setPadOpen(true)}
              className="block w-full pt-3.5 text-center"
            >
              <span className="mono text-[38px] leading-none font-bold tracking-[-0.015em] text-ink">
                <span className="mr-0.5 text-[20px] text-muted">£</span>
                {formatAmount(amount)}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'ml-[7px] align-[6px] text-[14px] text-muted',
                  padOpen && 'invisible',
                )}
              >
                ✎
              </span>
              {/* No --edit-accent set: the live rule falls back to amber, per the mockup. */}
              <span
                aria-hidden="true"
                className={cn('edit-amt-rule block', padOpen && 'is-live')}
              />
            </button>

            <div className={cn('edit-pad-exp', padOpen && 'is-open')}>
              <div className="edit-pad-exp-in">
                {padOpen && (
                  <div className="mt-3">
                    <Keypad
                      compact
                      onKey={(key) => setAmount((current) => applyKey(current, key))}
                    />
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={!canSave}
              onClick={save}
              className="add-button mt-3.5 w-full rounded-[14px] p-[13px] text-[14px] font-extrabold tracking-[0.01em]"
            >
              Save changes
            </button>

            {editor.kind === 'edit' && amounts.length > MIN_QUICK_FARES && (
              <button
                type="button"
                onClick={remove}
                className="mt-1 w-full rounded-xl p-2.5 text-[13px] font-bold text-red transition-colors active:bg-[color-mix(in_srgb,var(--color-red)_10%,transparent)]"
              >
                Remove quick fare
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
