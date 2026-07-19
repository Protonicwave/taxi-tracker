import { describe, expect, it, vi } from 'vitest';
import { retryImport } from './retryImport';

// A zero backoff keeps these tests fast while still exercising the delay/retry path.
describe('retryImport', () => {
  it('resolves on the first attempt without retrying', async () => {
    const factory = vi.fn().mockResolvedValue('module');
    await expect(retryImport(factory, 2, 0)).resolves.toBe('module');
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('retries and resolves when a later attempt succeeds', async () => {
    const factory = vi
      .fn()
      .mockRejectedValueOnce(new Error('network blip'))
      .mockRejectedValueOnce(new Error('network blip'))
      .mockResolvedValue('module');
    await expect(retryImport(factory, 2, 0)).resolves.toBe('module');
    expect(factory).toHaveBeenCalledTimes(3);
  });

  it('rejects after exhausting the initial attempt plus every retry', async () => {
    const factory = vi.fn().mockRejectedValue(new Error('chunk gone'));
    await expect(retryImport(factory, 2, 0)).rejects.toThrow('chunk gone');
    expect(factory).toHaveBeenCalledTimes(3);
  });
});
