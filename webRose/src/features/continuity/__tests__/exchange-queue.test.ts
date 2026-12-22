import { afterEach, expect, it, vi } from 'vitest';
import { exchangeQueue } from '../exchange-queue';
afterEach(() => {
  vi.useRealTimers();
});
it('coalesces edits and drains a change made during a request without overlapping exchanges', async () => {
  vi.useFakeTimers();
  let release = () => {};
  const run = vi
    .fn(async () => {})
    .mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
  const queue = exchangeQueue(run, () => false);
  const first = queue.start();
  queue.request();
  queue.request();
  await vi.advanceTimersByTimeAsync(100);
  expect(run).toHaveBeenCalledTimes(1);
  release();
  await first;
  await vi.advanceTimersByTimeAsync(1);
  expect(run).toHaveBeenCalledTimes(2);
  queue.request();
  queue.request();
  await vi.advanceTimersByTimeAsync(65);
  expect(run).toHaveBeenCalledTimes(3);
  queue.stop();
  await vi.advanceTimersByTimeAsync(5000);
  expect(run).toHaveBeenCalledTimes(3);
});
