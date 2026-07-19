/**
 * Wrap a dynamic-import factory with a small retry-and-backoff, so a transient
 * network blip or the brief window during a service-worker swap does not fail the
 * import outright. Returns a promise `React.lazy` can consume; only once every
 * attempt has failed does it reject, letting the error boundary take over.
 *
 * Pure and framework-free: no React, no module state, fully unit-testable.
 */
export function retryImport<T>(
  factory: () => Promise<T>,
  retries = 2,
  backoffMs = 400,
): Promise<T> {
  return factory().catch((error: unknown) => {
    if (retries <= 0) {
      throw error;
    }
    return delay(backoffMs).then(() => retryImport(factory, retries - 1, backoffMs));
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve();
    }, ms);
  });
}
