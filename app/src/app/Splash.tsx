/** Shown while the session restores and the authed chunk loads. */
export function Splash() {
  return (
    <main className="flex h-full w-full flex-col items-center justify-center gap-3 bg-bg">
      <p className="text-xs font-semibold tracking-[0.16em] text-amber uppercase">Taxi Tracker</p>
      <span
        role="status"
        aria-label="Loading"
        className="splash-pulse h-1.5 w-24 rounded-full bg-amber-soft"
      />
    </main>
  );
}
