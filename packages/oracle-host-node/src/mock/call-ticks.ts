/**
 * How often a surface is told a mock took calls (the mocks plan — who is
 * told): the first call at once, then at most one telling an interval a
 * mock, carrying the latest call's number. A surface reads the rows
 * after the number it holds, so nothing is lost between two tellings.
 */

import type { MockCallsChangedWire } from '@openheaders/core/bridge';

/** The most a mock's calls are told: four times a second. */
export const MOCK_CALL_TICK_MS = 250;

export interface MockCallTicks {
  tell(tick: MockCallsChangedWire): void;
  /** Drop what waits to be told. */
  dispose(): void;
}

interface Waiting {
  timer: ReturnType<typeof setTimeout>;
  latest: MockCallsChangedWire | null;
}

export function createMockCallTicks(emit: (tick: MockCallsChangedWire) => void, intervalMs: number): MockCallTicks {
  const waiting = new Map<string, Waiting>();

  function tell(tick: MockCallsChangedWire): void {
    const key = `${tick.workspaceId} ${tick.mockUid}`;
    const held = waiting.get(key);
    if (held !== undefined) {
      held.latest = tick;
      return;
    }
    emit(tick);
    const entry: Waiting = {
      latest: null,
      timer: setTimeout(() => {
        waiting.delete(key);
        if (entry.latest !== null) tell(entry.latest);
      }, intervalMs),
    };
    entry.timer.unref();
    waiting.set(key, entry);
  }

  return {
    tell,
    dispose() {
      for (const entry of waiting.values()) clearTimeout(entry.timer);
      waiting.clear();
    },
  };
}
