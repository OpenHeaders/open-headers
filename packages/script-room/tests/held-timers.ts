/**
 * The platform's timers, watched for the cases that hold the unit to
 * what it keeps of its host: every timer set while the watch is on is
 * counted until it is called or cleared. The test runner's own timers
 * are not among them — it took the platform's functions before any
 * case ran.
 */

import { vi } from 'vitest';

export interface WatchedTimers {
  /** How many timers set since the watch began are still waiting. */
  held(): number;
}

/** Watches the platform's timers until the case's globals are put back (`vi.unstubAllGlobals`). */
export function watchTimers(): WatchedTimers {
  const set = globalThis.setTimeout;
  const clear = globalThis.clearTimeout;
  const waiting = new Set<NodeJS.Timeout>();

  vi.stubGlobal('setTimeout', (call: () => void, ms?: number): NodeJS.Timeout => {
    const timer = set(() => {
      waiting.delete(timer);
      call();
    }, ms);
    waiting.add(timer);
    return timer;
  });
  vi.stubGlobal('clearTimeout', (timer: NodeJS.Timeout | undefined): void => {
    if (timer !== undefined) waiting.delete(timer);
    clear(timer);
  });

  return { held: () => waiting.size };
}
