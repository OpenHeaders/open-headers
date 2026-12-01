/**
 * A running mock's state, as this page read it (the mocks plan, ruling
 * 3): the lists its place keeps — one a list route — held for a mock
 * while a surface watches it: the State tab.
 *
 * Nothing polls. The state is read when a surface begins to watch the
 * mock, at a tick of the mock's calls (a call may have written a list,
 * and nothing else tells of it), when the list of what runs changed — a
 * Start seeds the lists, a Stop empties them, an Update or a Clear
 * changes them — and when a surface asks after its own Clear. A place
 * that could not be asked leaves the lists as they are with the fact
 * beside them.
 */

import { hostBridge, type MockListStateWire, type MockReadRefusalWire } from '@openheaders/core/bridge';

export interface MockStateReading {
  /** The lists, one a list route; `null` = the mock does not run. */
  lists: readonly MockListStateWire[] | null;
  /** Why the place could not be asked; `null` when it answered. */
  refused: MockReadRefusalWire | null;
}

const NO_STATE: MockStateReading = { lists: null, refused: null };

interface Watch {
  workspaceId: string;
  mockUid: string;
  /** The place asked; `null` = the answering engine's own door. */
  backendId: string | null;
  watchers: number;
  /** The latest read asked for: an earlier one that answers late is dropped. */
  asked: number;
  reading: MockStateReading;
}

const watched = new Map<string, Watch>();
const listeners = new Set<() => void>();

function keyOf(workspaceId: string, mockUid: string, backendId: string | null): string {
  return `${workspaceId} ${mockUid} ${backendId ?? ''}`;
}

function notify(): void {
  for (const listener of listeners) listener();
}

async function read(watch: Watch): Promise<void> {
  watch.asked += 1;
  const asked = watch.asked;
  const held = watch.reading;
  const answer = await hostBridge
    .call('getMockState', {
      workspaceId: watch.workspaceId,
      mockUid: watch.mockUid,
      ...(watch.backendId !== null ? { executionPlace: { backendId: watch.backendId } } : {}),
    })
    .catch(() => null);
  if (watch.asked !== asked || watched.get(keyOf(watch.workspaceId, watch.mockUid, watch.backendId)) !== watch) return;

  // A throw the engine did not turn into a fact answers with no `lists` at all: the place was not asked.
  if (answer === null || !('lists' in answer)) {
    watch.reading = { ...held, refused: { reason: 'place-unreachable' } };
  } else if (answer.refused !== undefined) {
    watch.reading = { ...held, refused: answer.refused };
  } else {
    watch.reading = { lists: answer.lists, refused: null };
  }
  notify();
}

/** Start keeping the state of the mocks this page watches. Returns the stop. */
export function installMockStateStore(): () => void {
  const stopTicks = hostBridge.subscribe('mockCallsChanged', (tick) => {
    for (const watch of watched.values()) {
      if (watch.workspaceId === tick.workspaceId && watch.mockUid === tick.mockUid) void read(watch);
    }
  });
  const stopList = hostBridge.subscribe('runningMocksChanged', () => {
    for (const watch of watched.values()) void read(watch);
  });
  return () => {
    stopTicks();
    stopList();
  };
}

/**
 * Watch a mock's state at one place — `backendId` names it, `null` is the
 * answering engine's own door. The first watcher reads it. Returns the
 * stop; with the last watcher gone the lists are dropped.
 */
export function watchMockState(workspaceId: string, mockUid: string, backendId: string | null): () => void {
  const key = keyOf(workspaceId, mockUid, backendId);
  const held = watched.get(key);
  const watch = held ?? { workspaceId, mockUid, backendId, watchers: 0, asked: 0, reading: NO_STATE };
  watch.watchers += 1;
  if (held === undefined) {
    watched.set(key, watch);
    void read(watch);
  }
  return () => {
    watch.watchers -= 1;
    if (watch.watchers > 0 || watched.get(key) !== watch) return;
    watched.delete(key);
    notify();
  };
}

/** Read a mock's watched state again — after this surface's own Clear. */
export function refreshMockState(workspaceId: string, mockUid: string): void {
  for (const watch of watched.values()) {
    if (watch.workspaceId === workspaceId && watch.mockUid === mockUid) void read(watch);
  }
}

export function subscribeMockState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A mock's state as this page last read it — none where no surface watches it. */
export function getMockState(workspaceId: string, mockUid: string): MockStateReading {
  for (const watch of watched.values()) {
    if (watch.workspaceId === workspaceId && watch.mockUid === mockUid) return watch.reading;
  }
  return NO_STATE;
}

export function __resetMockStateStoreForTests(): void {
  watched.clear();
  listeners.clear();
}
