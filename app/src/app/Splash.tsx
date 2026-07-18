/**
 * The brief full-screen splash shown while the persisted session is restored
 * and while the authenticated app chunk loads. Kept deliberately quiet: a
 * calm amber pulse under the app name, no spinner jitter.
 */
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
