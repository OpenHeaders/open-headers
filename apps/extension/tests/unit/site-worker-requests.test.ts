/**
 * Site worker requests — when a site asked the network with no tab behind it,
 * kept for a while, and from when that is known.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __resetSiteWorkerRequestsForTests,
  askedBySiteBetween,
  KEPT_MS,
  listenForSiteWorkerRequests,
  MOST_REQUESTS,
  STEADY_MS,
  startSiteWorkerRequests,
} from '@/background/modules/net/site-worker-requests';

const SITE = 'https://app.openheaders.io';
const OTHER = 'https://docs.openheaders.io';

let tell: ((origin: string, startedAtMs: number) => void) | null;
const stop = vi.fn(() => {
  tell = null;
});
const source = vi.fn((listener: (origin: string, startedAtMs: number) => void) => {
  tell = listener;
  return stop;
});

/** A while later, on the faked clock. */
function later(ms: number): number {
  vi.advanceTimersByTime(ms);
  return Date.now();
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-22T10:00:00Z') });
  __resetSiteWorkerRequestsForTests();
  tell = null;
  source.mockClear();
  stop.mockClear();
  startSiteWorkerRequests(source);
});
afterEach(() => vi.useRealTimers());

describe('what a site asked the network with no tab behind it', () => {
  it('is something where a request of that site started between the two moments, their ends included', () => {
    listenForSiteWorkerRequests(true);
    const at = later(1_000);
    tell?.(SITE, at);
    expect(askedBySiteBetween(SITE, at - 5, at + 5)).toBe('something');
    expect(askedBySiteBetween(SITE, at, at)).toBe('something');
  });

  it('is nothing where it asked before or after, or another site did', () => {
    listenForSiteWorkerRequests(true);
    const at = later(1_000);
    tell?.(SITE, at);
    tell?.(OTHER, at + 20);
    expect(askedBySiteBetween(SITE, at + 1, at + 50)).toBe('nothing');
    expect(askedBySiteBetween(SITE, at - 50, at - 1)).toBe('nothing');
    expect(askedBySiteBetween(OTHER, at - 5, at + 5)).toBe('nothing');
  });

  it('is not known for a time at or before the listening began', () => {
    const began = Date.now();
    listenForSiteWorkerRequests(true);
    later(1_000);
    expect(askedBySiteBetween(SITE, began, began + 10)).toBe('unknown');
    expect(askedBySiteBetween(SITE, began - 500, began + 500)).toBe('unknown');
    expect(askedBySiteBetween(SITE, began + 1, began + 10)).toBe('nothing');
  });

  it('is not known while nobody listens, and what was noted goes with the listening', () => {
    expect(askedBySiteBetween(SITE, Date.now() - 10, Date.now())).toBe('unknown');
    listenForSiteWorkerRequests(true);
    const at = later(1_000);
    tell?.(SITE, at);
    listenForSiteWorkerRequests(false);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(askedBySiteBetween(SITE, at - 5, at + 5)).toBe('unknown');

    later(1_000);
    listenForSiteWorkerRequests(true);
    later(1_000);
    expect(askedBySiteBetween(SITE, at - 5, at + 5)).toBe('unknown');
    expect(askedBySiteBetween(SITE, Date.now() - 5, Date.now())).toBe('nothing');
  });

  it('listens once however often it is asked to', () => {
    listenForSiteWorkerRequests(true);
    listenForSiteWorkerRequests(true);
    expect(source).toHaveBeenCalledTimes(1);
    listenForSiteWorkerRequests(false);
    listenForSiteWorkerRequests(false);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

describe('what is kept of it', () => {
  it('is not known for a time older than it is kept', () => {
    listenForSiteWorkerRequests(true);
    const early = later(1_000);
    later(KEPT_MS);
    expect(askedBySiteBetween(SITE, early, early + 10)).toBe('unknown');
    expect(askedBySiteBetween(SITE, Date.now() - 1_000, Date.now())).toBe('nothing');
  });

  it('drops a start older than it is kept as a newer one comes', () => {
    listenForSiteWorkerRequests(true);
    const early = later(1_000);
    tell?.(SITE, early);
    const late = later(KEPT_MS + 1);
    tell?.(OTHER, late);
    expect(askedBySiteBetween(SITE, early - 5, early + 5)).toBe('unknown');
    expect(askedBySiteBetween(OTHER, late - 5, late + 5)).toBe('something');
  });

  it('keeps the newest starts only, and knows nothing of the time before the oldest it dropped', () => {
    listenForSiteWorkerRequests(true);
    const first = later(1_000);
    for (let index = 0; index <= MOST_REQUESTS; index += 1) tell?.(SITE, first + index);
    // The first went: a time that reaches back to it cannot be judged.
    expect(askedBySiteBetween(OTHER, first, first + 1)).toBe('unknown');
    expect(askedBySiteBetween(SITE, first + 1, first + 1)).toBe('something');
    expect(askedBySiteBetween(OTHER, first + 1, first + MOST_REQUESTS)).toBe('nothing');
  });
});

describe('a machine that slept, or whose clock was set', () => {
  it.each([
    ['on', 1],
    ['back', -1],
  ])('lets go of what was noted where the wall clock ran %s without this worker’s own', (_way, sign) => {
    listenForSiteWorkerRequests(true);
    const at = later(1_000);
    tell?.(SITE, at);
    later(1_000);
    vi.setSystemTime(Date.now() + sign * (STEADY_MS + 1));
    expect(askedBySiteBetween(SITE, at - 5, at + 5)).toBe('unknown');
    expect(askedBySiteBetween(SITE, Date.now() - 5, Date.now())).toBe('unknown');
    // Known again from then on, and still listening.
    const after = later(1_000);
    tell?.(SITE, after);
    expect(askedBySiteBetween(SITE, after - 5, after + 5)).toBe('something');
    expect(source).toHaveBeenCalledTimes(1);
  });

  it('keeps what was noted through a drift too small to be either', () => {
    listenForSiteWorkerRequests(true);
    const at = later(1_000);
    tell?.(SITE, at);
    vi.setSystemTime(Date.now() + STEADY_MS - 1);
    expect(askedBySiteBetween(SITE, at - 5, at + 5)).toBe('something');
  });
});

describe('before it is started', () => {
  it('nothing is listened for and nothing is known: a browser that is not asked', () => {
    __resetSiteWorkerRequestsForTests();
    listenForSiteWorkerRequests(true);
    expect(source).not.toHaveBeenCalled();
    expect(askedBySiteBetween(SITE, Date.now() - 10, Date.now())).toBe('unknown');
  });
});
