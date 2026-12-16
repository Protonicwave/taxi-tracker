/**
 * Fallback for a render bug, or a repeat failure after the one-shot reload
 * that must not loop.
 */
export function ErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="flex h-full w-full flex-col items-center justify-center gap-6 bg-bg px-8 text-center">
      <div className="flex flex-col items-center gap-2">
        <p className="text-xs font-semibold tracking-[0.16em] text-amber uppercase">Taxi Tracker</p>
        <h1 className="text-lg font-[750] text-ink">Something went wrong</h1>
        <p className="max-w-xs text-sm text-ink-2">
          The app could not finish loading. Please try again.
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="add-button rounded-[var(--radius-btn)] px-9 py-3.5 text-[15px] font-[750]"
      >
        Try again
      </button>
    </main>
  );
}
