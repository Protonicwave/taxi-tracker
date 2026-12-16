/**
 * Retry a dynamic-import factory with a fixed backoff, so a network blip or a
 * service-worker swap does not fail a `React.lazy` import outright. Rejects
 * only after every attempt fails, leaving the error boundary to take over.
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
