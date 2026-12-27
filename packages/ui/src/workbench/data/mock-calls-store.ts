/**
 * A mock's calls, as this page read them (the mocks plan, the surface):
 * the rows of the log its place keeps, held for a mock while a surface
 * watches it — the count on the Log tab and the tab's list read one
 * reading.
 *
 * Nothing polls. The calls are read when a surface begins to watch the
 * mock, at a tick that tells of a call the page does not hold
 * (`mockCallsChanged` carries the latest number and no row), and when the
 * list of what runs changed — a Start opens a new log, an Update and a
 * Stop each leave it a row. A read asks for the calls after the number
 * the page holds, and takes the log's rows that are no call whole; the
 * answer says which log it is of by the time that log opened, so rows of
 * another log are dropped and the new one is read from its first call.
 * A place that could not be asked leaves the rows as they are with the
 * fact beside them.
 */

import {
  hostBridge,
  type MockCallRowWire,
  type MockLogEventWire,
  type MockReadRefusalWire,
} from '@openheaders/core/bridge';
import { MOCK_LOG_ROWS } from '@openheaders/core/mock';

export interface MockCallsReading {
  /** When the log these rows are of opened; `null` = the mock has no log. */
  startedAt: number | null;
  /** The calls held, the oldest first — at most what a place keeps. */
  calls: readonly MockCallRowWire[];
  /**
   * The log's rows that are no call — the mock started, was updated,
   * stopped — the oldest first, as the latest read gave them. None from
   * a place that writes none.
   */
  events: readonly MockLogEventWire[];
  /** Why the place could not be asked; `null` when it answered. */
  refused: MockReadRefusalWire | null;
}

const NO_CALLS: MockCallsReading = { startedAt: null, calls: [], events: [], refused: null };

interface Watch {
  workspaceId: string;
  mockUid: string;
  /** The place asked; `null` = the answering engine's own door. */
  backendId: string | null;
  watchers: number;
  /** The latest read asked for: an earlier one that answers late is dropped. */
  asked: number;
  reading: MockCallsReading;
}

const watched = new Map<string, Watch>();
const listeners = new Set<() => void>();

function keyOf(workspaceId: string, mockUid: string, backendId: string | null): string {
  return `${workspaceId} ${mockUid} ${backendId ?? ''}`;
}

function notify(): void {
  for (const listener of listeners) listener();
}

function latestSeqOf(reading: MockCallsReading): number {
  return reading.calls[reading.calls.length - 1]?.seq ?? 0;
}

function latest(calls: readonly MockCallRowWire[]): readonly MockCallRowWire[] {
  return calls.length > MOCK_LOG_ROWS ? calls.slice(calls.length - MOCK_LOG_ROWS) : calls;
}

async function read(watch: Watch): Promise<void> {
  watch.asked += 1;
  const asked = watch.asked;
  const held = watch.reading;
  const afterSeq = latestSeqOf(held);
  const answer = await hostBridge
    .call('getMockCalls', {
      workspaceId: watch.workspaceId,
      mockUid: watch.mockUid,
      ...(afterSeq > 0 ? { afterSeq } : {}),
      ...(watch.backendId !== null ? { executionPlace: { backendId: watch.backendId } } : {}),
    })
    .catch(() => null);
  if (watch.asked !== asked || watched.get(keyOf(watch.workspaceId, watch.mockUid, watch.backendId)) !== watch) return;

  // A throw the engine did not turn into a fact answers with no rows: the place was not asked.
  if (!Array.isArray(answer?.calls)) {
    watch.reading = { ...held, refused: { reason: 'place-unreachable' } };
    notify();
    return;
  }
  if (answer.refused !== undefined) {
    watch.reading = { ...held, refused: answer.refused };
    notify();
    return;
  }
  if (answer.startedAt !== held.startedAt && afterSeq > 0) {
    // Another log answered: what the page holds is dropped, and the new log is read from its first call.
    watch.reading = { startedAt: answer.startedAt, calls: [], events: [], refused: null };
    notify();
    await read(watch);
    return;
  }
  watch.reading = {
    startedAt: answer.startedAt,
    calls: latest([...held.calls, ...answer.calls.filter((row) => row.seq > afterSeq)]),
    events: answer.events ?? [],
    refused: null,
  };
  notify();
}

/** Start keeping the calls of the mocks this page watches. Returns the stop. */
export function installMockCallsStore(): () => void {
  const stopTicks = hostBridge.subscribe('mockCallsChanged', (tick) => {
    for (const watch of watched.values()) {
      if (watch.workspaceId !== tick.workspaceId || watch.mockUid !== tick.mockUid) continue;
      if (tick.startedAt === watch.reading.startedAt && tick.latestSeq <= latestSeqOf(watch.reading)) continue;
      void read(watch);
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
 * Watch a mock's calls at one place — `backendId` names it, `null` is the
 * answering engine's own door. The first watcher reads them. Returns the
 * stop; with the last watcher gone the rows are dropped.
 */
export function watchMockCalls(workspaceId: string, mockUid: string, backendId: string | null): () => void {
  const key = keyOf(workspaceId, mockUid, backendId);
  const held = watched.get(key);
  const watch = held ?? { workspaceId, mockUid, backendId, watchers: 0, asked: 0, reading: NO_CALLS };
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

export function subscribeMockCalls(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A mock's calls as this page last read them — none where no surface watches it. */
export function getMockCalls(workspaceId: string, mockUid: string): MockCallsReading {
  for (const watch of watched.values()) {
    if (watch.workspaceId === workspaceId && watch.mockUid === mockUid) return watch.reading;
  }
  return NO_CALLS;
}

export function __resetMockCallsStoreForTests(): void {
  watched.clear();
  listeners.clear();
}
