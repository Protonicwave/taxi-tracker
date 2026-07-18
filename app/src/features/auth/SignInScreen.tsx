import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@/ui/Button';
import { useAuth } from './useAuth';
import { authErrorMessage, isBenignAuthError } from './authError';

/**
 * The sign-in gate the driver sees only on first use (auth persists locally
 * afterwards). Google is the one-tap primary; email and password is the
 * fallback, tucked below a divider.
 */
export function SignInScreen() {
  const { signInWithGoogle, signInWithEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (thrown) {
      if (!isBenignAuthError(thrown)) setError(authErrorMessage(thrown));
    } finally {
      setBusy(false);
    }
  }

  function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(() => signInWithEmail(email, password));
  }

  return (
    <main className="mx-auto flex h-full w-full max-w-[440px] flex-col justify-center bg-bg px-7">
      <div className="rounded-[var(--radius-card)] bg-panel p-7 shadow-sm">
        <p className="text-xs font-semibold tracking-[0.14em] text-amber uppercase">Taxi Tracker</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">Sign in</h1>
        <p className="mt-1 text-sm text-muted">Log your fares and see your takings.</p>

        <div className="mt-6">
          <Button disabled={busy} onClick={() => void run(signInWithGoogle)}>
            Continue with Google
          </Button>
        </div>

        <div className="my-5 flex items-center gap-3 text-xs text-muted">
          <span className="h-px flex-1 bg-line" />
          or
          <span className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={handleEmailSubmit} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm text-ink-2">
            Email
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="rounded-[var(--radius-btn)] border border-line bg-panel-2 px-3 py-2.5 text-ink outline-none focus:border-amber"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-ink-2">
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="rounded-[var(--radius-btn)] border border-line bg-panel-2 px-3 py-2.5 text-ink outline-none focus:border-amber"
            />
          </label>
          <Button type="submit" variant="ghost" disabled={busy}>
            Sign in with email
          </Button>
        </form>

        <p aria-live="polite" className="mt-3 min-h-5 text-sm text-red">
          {error}
        </p>
      </div>
    </main>
  );
}
