/**
 * What runs, by workspace and by place (the mocks plan, the surface):
 * the mocks of a workspace that run at a place this page starts them on
 * — kept for this page's life at the workbench level, so the sidebar's
 * row, a tab's mark and a mock's own tab read one list a place. A mock is
 * read at the place its own Start goes to.
 *
 * Nothing polls. A list is read when a surface begins to watch its
 * workspace and place, and read again when the engine says the list
 * changed (`runningMocksChanged` carries nothing) or a surface asks
 * after its own Start or Stop. A list is watched only where a place can
 * be asked; unwatched, a workspace reads as nothing running. A place
 * that could not be asked leaves the list empty with the fact beside it.
 */

import { hostBridge, type MockReadRefusalWire, type RunningMockWire } from '@openheaders/core/bridge';

export interface RunningMocksReading {
  mocks: readonly RunningMockWire[];
  /** Why the place could not be asked; `null` when it answered. */
  refused: MockReadRefusalWire | null;
}

const NOTHING_RUNS: RunningMocksReading = { mocks: [], refused: null };
const NO_ANSWER: RunningMocksReading = { mocks: [], refused: { reason: 'place-unreachable' } };

interface Watch {
  workspaceId: string;
  /** The place asked; `null` = the answering engine's own door. */
  backendId: string | null;
  watchers: number;
  /** The latest read asked for: an earlier one that answers late is dropped. */
  asked: number;
  /** How many reads answered — what a surface asks its own question on when the list was read again. */
  reads: number;
  reading: RunningMocksReading;
}

const watched = new Map<string, Watch>();
const listeners = new Set<() => void>();

function keyOf(workspaceId: string, backendId: string | null): string {
  return `${workspaceId} ${backendId ?? ''}`;
}

/**
 * Every list this page holds, as one value that is another one whenever
 * any of them changed: what a surface that reads several mocks at once
 * derives from.
 */
export interface RunningMocksSnapshot {
  reading(workspaceId: string, backendId: string | null): RunningMocksReading;
  reads(workspaceId: string, backendId: string | null): number;
  mock(workspaceId: string, backendId: string | null, mockUid: string): RunningMockWire | null;
}

function snapshotNow(): RunningMocksSnapshot {
  return { reading: getRunningMocks, reads: getRunningMocksReads, mock: getRunningMock };
}

let snapshot = snapshotNow();

function notify(): void {
  snapshot = snapshotNow();
  for (const listener of listeners) listener();
}

export function getRunningMocksSnapshot(): RunningMocksSnapshot {
  return snapshot;
}

async function read(watch: Watch): Promise<void> {
  watch.asked += 1;
  const asked = watch.asked;
  const answer = await hostBridge
    .call('listRunningMocks', {
      workspaceId: watch.workspaceId,
      ...(watch.backendId !== null ? { executionPlace: { backendId: watch.backendId } } : {}),
    })
    .catch(() => null);
  if (watch.asked !== asked || watched.get(keyOf(watch.workspaceId, watch.backendId)) !== watch) return;
  // A throw the engine did not turn into a fact answers with no list: the place was not asked.
  watch.reading = Array.isArray(answer?.mocks) ? { mocks: answer.mocks, refused: answer.refused ?? null } : NO_ANSWER;
  watch.reads += 1;
  notify();
}

/** Start keeping what runs on this page. Returns the stop. */
export function installRunningMocksStore(): () => void {
  return hostBridge.subscribe('runningMocksChanged', () => {
    for (const watch of watched.values()) void read(watch);
  });
}

/**
 * Watch a workspace's running mocks at one place — `backendId` names it,
 * `null` is the answering engine's own door. The first watcher reads the
 * list. Returns the stop; with the last watcher gone the list is dropped.
 */
export function watchRunningMocks(workspaceId: string, backendId: string | null): () => void {
  const key = keyOf(workspaceId, backendId);
  const held = watched.get(key);
  const watch = held ?? { workspaceId, backendId, watchers: 0, asked: 0, reads: 0, reading: NOTHING_RUNS };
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

/** Read a workspace's watched lists again — after this surface's own Start, Stop or save. */
export function refreshRunningMocks(workspaceId: string): void {
  for (const watch of watched.values()) {
    if (watch.workspaceId === workspaceId) void read(watch);
  }
}

export function subscribeRunningMocks(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** What runs in a workspace at one place, as this page last read it — nothing where no surface watches it there. */
export function getRunningMocks(workspaceId: string, backendId: string | null): RunningMocksReading {
  return watched.get(keyOf(workspaceId, backendId))?.reading ?? NOTHING_RUNS;
}

/** How many reads of a workspace's list at one place answered since a surface began to watch it there. */
export function getRunningMocksReads(workspaceId: string, backendId: string | null): number {
  return watched.get(keyOf(workspaceId, backendId))?.reads ?? 0;
}

/** One mock's row in its workspace's list at one place — `null` when it does not run there. */
export function getRunningMock(workspaceId: string, backendId: string | null, mockUid: string): RunningMockWire | null {
  return getRunningMocks(workspaceId, backendId).mocks.find((mock) => mock.mockUid === mockUid) ?? null;
}

export function __resetRunningMocksStoreForTests(): void {
  watched.clear();
  listeners.clear();
  snapshot = snapshotNow();
}
