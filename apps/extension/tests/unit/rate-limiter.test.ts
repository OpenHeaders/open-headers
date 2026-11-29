/**
 * Shared per-host rate limiter — the token bucket that gates OAuth
 * token refreshes + Live Workflow chain step fetches so a provider
 * serving 20 workflows against one host doesn't rocket to 429.
 *
 * Contract:
 *   - Keyed by `URL.origin` — different schemes / ports get different
 *     buckets.
 *   - Concurrency ≤ `maxConcurrent` per origin.
 *   - Starts ≤ `maxPerMinute` in any sliding 60-second window per
 *     origin.
 *   - Non-HTTP URLs (data:, about:, malformed) bypass the bucket.
 *   - Exceptions thrown by the wrapped `fn` still release the slot.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import {
  __configureRateLimiterForTests,
  __resetRateLimiterForTests,
  inspectRateLimiter,
  withRefreshRateLimit,
} from '@/background/modules/refresh-scheduler';

function defer<T>(): { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void } {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((r, e) => {
    resolve = r;
    reject = e;
  });
  return { promise, resolve, reject };
}

afterEach(() => {
  __resetRateLimiterForTests();
});

describe('withRefreshRateLimit', () => {
  it('runs fn immediately when no backpressure', async () => {
    const out = await withRefreshRateLimit('https://openheaders.io/a', async () => 'ok');
    expect(out).toBe('ok');
    const snap = inspectRateLimiter('https://openheaders.io');
    expect(snap).toEqual({ inFlight: 0, recentStartsInMinute: 1, queued: 0 });
  });

  it('serializes concurrent calls to the same origin at maxConcurrent=1', async () => {
    __configureRateLimiterForTests({ maxConcurrent: 1, maxPerMinute: 100 });
    const first = defer<string>();
    const second = defer<string>();

    const a = withRefreshRateLimit('https://openheaders.io/a', () => first.promise);
    // Give microtask queue time to let `a` enter the critical section.
    await Promise.resolve();
    const b = withRefreshRateLimit('https://openheaders.io/b', () => second.promise);
    await Promise.resolve();

    // `a` is in-flight; `b` is queued.
    const mid = inspectRateLimiter('https://openheaders.io');
    expect(mid).toEqual(expect.objectContaining({ inFlight: 1, queued: 1 }));

    first.resolve('A');
    expect(await a).toBe('A');

    // After `a` completes, `b` starts.
    await Promise.resolve();
    const after = inspectRateLimiter('https://openheaders.io');
    expect(after?.inFlight).toBe(1);

    second.resolve('B');
    expect(await b).toBe('B');
  });

  it('releases the slot when fn throws', async () => {
    __configureRateLimiterForTests({ maxConcurrent: 1, maxPerMinute: 10 });
    await expect(
      withRefreshRateLimit('https://openheaders.io/x', async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    const snap = inspectRateLimiter('https://openheaders.io');
    expect(snap?.inFlight).toBe(0);
    expect(snap?.queued).toBe(0);
  });

  it('different origins get independent buckets', async () => {
    __configureRateLimiterForTests({ maxConcurrent: 1, maxPerMinute: 10 });
    const first = defer<void>();
    const second = defer<void>();

    const a = withRefreshRateLimit('https://a.openheaders.io/x', () => first.promise);
    await Promise.resolve();
    const b = withRefreshRateLimit('https://b.openheaders.io/x', () => second.promise);
    await Promise.resolve();

    // Both are in-flight because they hit different origins.
    expect(inspectRateLimiter('https://a.openheaders.io')?.inFlight).toBe(1);
    expect(inspectRateLimiter('https://b.openheaders.io')?.inFlight).toBe(1);

    first.resolve();
    second.resolve();
    await Promise.all([a, b]);
  });

  it('bypasses limiting for non-HTTP URLs', async () => {
    __configureRateLimiterForTests({ maxConcurrent: 0, maxPerMinute: 0 });
    // Even with a fully locked-out config, a data: URL should run.
    const out = await withRefreshRateLimit('data:text/plain,hi', async () => 'direct');
    expect(out).toBe('direct');
  });

  it('honors maxPerMinute even when concurrency is free', async () => {
    vi.useFakeTimers();
    try {
      __configureRateLimiterForTests({ maxConcurrent: 10, maxPerMinute: 2 });
      // Two fast calls consume the minute budget.
      await withRefreshRateLimit('https://openheaders.io/a', async () => 1);
      await withRefreshRateLimit('https://openheaders.io/b', async () => 2);
      const afterBurst = inspectRateLimiter('https://openheaders.io');
      expect(afterBurst?.recentStartsInMinute).toBe(2);

      // The third call must wait for the minute window to age out.
      let resolved = false;
      const third = withRefreshRateLimit('https://openheaders.io/c', async () => {
        resolved = true;
        return 3;
      });
      await vi.advanceTimersByTimeAsync(100);
      expect(resolved).toBe(false);
      expect(inspectRateLimiter('https://openheaders.io')?.queued).toBe(1);

      // Age past the 60-second window. The limiter's internal setTimeout
      // drains the waiter.
      await vi.advanceTimersByTimeAsync(61_000);
      await third;
      expect(resolved).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('what a caller hears and may ask', () => {
  it('a call that starts at once hears that it leaves, and never that it waits', async () => {
    const heard: string[] = [];
    await withRefreshRateLimit('https://openheaders.io/a', async () => heard.push('sent'), {
      onHeld: () => heard.push('held'),
      onLeave: () => heard.push('leave'),
    });
    expect(heard).toEqual(['leave', 'sent']);
  });

  it('a call the limiter does not gate hears that it leaves', async () => {
    const onLeave = vi.fn();
    await withRefreshRateLimit('data:text/plain,hi', async () => 'direct', { onLeave });
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it('a queued call hears that it waits, then that it leaves as its slot opens', async () => {
    __configureRateLimiterForTests({ maxConcurrent: 1, maxPerMinute: 100 });
    const first = defer<void>();
    const heard: string[] = [];

    const a = withRefreshRateLimit('https://openheaders.io/a', () => first.promise);
    await Promise.resolve();
    const b = withRefreshRateLimit('https://openheaders.io/b', async () => heard.push('sent'), {
      onHeld: () => heard.push('held'),
      onLeave: () => heard.push('leave'),
    });
    await Promise.resolve();
    expect(heard).toEqual(['held']);

    first.resolve();
    await Promise.all([a, b]);
    expect(heard).toEqual(['held', 'leave', 'sent']);
  });

  it('an uncounted start passes a full minute window and adds nothing to it', async () => {
    __configureRateLimiterForTests({ maxConcurrent: 1, maxPerMinute: 2 });
    await withRefreshRateLimit('https://openheaders.io/a', async () => 1);
    await withRefreshRateLimit('https://openheaders.io/b', async () => 2);

    const onHeld = vi.fn();
    const out = await withRefreshRateLimit('https://openheaders.io/c', async () => 3, { uncounted: true, onHeld });

    expect(out).toBe(3);
    expect(onHeld).not.toHaveBeenCalled();
    expect(inspectRateLimiter('https://openheaders.io')).toEqual({ inFlight: 0, recentStartsInMinute: 2, queued: 0 });
  });

  it('an uncounted start still waits for the one in flight', async () => {
    __configureRateLimiterForTests({ maxConcurrent: 1, maxPerMinute: 100 });
    const first = defer<void>();
    const onHeld = vi.fn();

    const a = withRefreshRateLimit('https://openheaders.io/a', () => first.promise);
    await Promise.resolve();
    const b = withRefreshRateLimit('https://openheaders.io/b', async () => 'B', { uncounted: true, onHeld });
    await Promise.resolve();
    expect(onHeld).toHaveBeenCalledTimes(1);
    expect(inspectRateLimiter('https://openheaders.io')).toEqual(expect.objectContaining({ inFlight: 1, queued: 1 }));

    first.resolve();
    await a;
    expect(await b).toBe('B');
  });

  it('an uncounted waiter starts behind one the minute window holds', async () => {
    vi.useFakeTimers();
    try {
      __configureRateLimiterForTests({ maxConcurrent: 1, maxPerMinute: 1 });
      const first = defer<void>();
      const order: string[] = [];

      const a = withRefreshRateLimit('https://openheaders.io/a', () => first.promise);
      await Promise.resolve();
      const counted = withRefreshRateLimit('https://openheaders.io/b', async () => order.push('counted'));
      const uncounted = withRefreshRateLimit('https://openheaders.io/c', async () => order.push('uncounted'), {
        uncounted: true,
      });
      await Promise.resolve();

      first.resolve();
      await a;
      await uncounted;
      expect(order).toEqual(['uncounted']);

      await vi.advanceTimersByTimeAsync(61_000);
      await counted;
      expect(order).toEqual(['uncounted', 'counted']);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a call given up while it waits', () => {
  it('leaves the queue and never starts; the call behind it starts when the slot opens', async () => {
    __configureRateLimiterForTests({ maxConcurrent: 1, maxPerMinute: 100 });
    const first = defer<string>();
    const giving = new AbortController();
    const started: string[] = [];

    const a = withRefreshRateLimit('https://openheaders.io/a', () => first.promise);
    await Promise.resolve();
    const givenUp = withRefreshRateLimit('https://openheaders.io/b', async () => started.push('given up'), {
      signal: giving.signal,
    });
    const behind = withRefreshRateLimit('https://openheaders.io/c', async () => started.push('behind'));
    await Promise.resolve();
    expect(inspectRateLimiter('https://openheaders.io')).toEqual(expect.objectContaining({ inFlight: 1, queued: 2 }));

    giving.abort();
    await expect(givenUp).rejects.toThrow('Stopped before it was sent.');
    expect(inspectRateLimiter('https://openheaders.io')).toEqual(expect.objectContaining({ inFlight: 1, queued: 1 }));

    first.resolve('A');
    await a;
    await behind;
    expect(started).toEqual(['behind']);
    expect(inspectRateLimiter('https://openheaders.io')).toEqual(expect.objectContaining({ inFlight: 0, queued: 0 }));
  });

  it('given up before it asked, it takes no slot and hears nothing', async () => {
    const giving = new AbortController();
    giving.abort();
    const heard: string[] = [];

    await expect(
      withRefreshRateLimit('https://openheaders.io/a', async () => 'sent', {
        signal: giving.signal,
        onHeld: () => heard.push('held'),
        onLeave: () => heard.push('leave'),
      }),
    ).rejects.toThrow('Stopped before it was sent.');
    expect(heard).toEqual([]);
    expect(inspectRateLimiter('https://openheaders.io')).toEqual(expect.objectContaining({ inFlight: 0, queued: 0 }));
  });

  it('a call that already started is not the limiter’s to give up: its slot frees when it ends', async () => {
    __configureRateLimiterForTests({ maxConcurrent: 1, maxPerMinute: 100 });
    const giving = new AbortController();
    const wire = defer<string>();

    const going = withRefreshRateLimit('https://openheaders.io/a', () => wire.promise, { signal: giving.signal });
    await Promise.resolve();
    giving.abort();
    expect(inspectRateLimiter('https://openheaders.io')?.inFlight).toBe(1);

    wire.resolve('A');
    expect(await going).toBe('A');
    expect(inspectRateLimiter('https://openheaders.io')?.inFlight).toBe(0);
  });
});
