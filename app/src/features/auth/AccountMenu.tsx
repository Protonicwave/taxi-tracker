import { useEffect, useState } from 'react';
import { useAuth } from './useAuth';

/**
 * A quiet account control tucked in the top corner: the signed-in identity and
 * a sign-out action behind a small menu. Phase 3 places this within the final
 * Today header; kept self-contained and unobtrusive for now.
 */
export function AccountMenu() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        onClick={() => setOpen((value) => !value)}
        className="flex h-8 w-8 items-center justify-center rounded-full text-ink-2 transition-colors active:bg-panel-2"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="5" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="12" cy="19" r="1.8" />
        </svg>
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-hidden="true"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-10 cursor-default"
          />
          <div
            role="menu"
            className="absolute right-0 z-20 mt-1 w-56 rounded-[var(--radius-tile)] border border-line bg-panel p-2 shadow-lg"
          >
            <p className="truncate px-2 py-1.5 text-xs text-muted">
              {user?.email ?? user?.displayName ?? 'Signed in'}
            </p>
            <button
              type="button"
              role="menuitem"
              onClick={() => void signOut()}
              className="w-full rounded-[var(--radius-btn)] px-2 py-2 text-left text-sm text-ink transition-colors active:bg-panel-2"
            >
              Sign out
            </button>
          </div>
        </>
      )}
    </div>
  );
}
