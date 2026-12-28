/**
 * What runs in a workspace, as a surface reads it: the page's store of
 * running mocks (`running-mocks-store`) behind its hooks — the one that
 * watches a workspace at every place this surface starts a mock on, and
 * those that read what the watch brought.
 *
 * A mock is read at the place its own Start goes to: this device's pick
 * for it, else the automatic one. Two places may be on offer at once —
 * the desktop app and the workspace's server — and what runs at one is
 * not what runs at the other.
 *
 * The watch asks only where a place can be asked: a surface with no
 * place for a mock (the extension with no desktop app and no server
 * that takes one, a served tab) watches nothing, and reads as nothing
 * running.
 */

import type { RunningMockWire } from '@openheaders/core/bridge';
import {
  type MockStartPlace,
  mockStartPlacesFromFacts,
  type ResolvedExecutionPlace,
  resolveExecutionPlaceFromFacts,
} from '@openheaders/core/execution-place';
import type { Mock } from '@openheaders/core/types';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  getRunningMock,
  getRunningMocks,
  getRunningMocksReads,
  getRunningMocksSnapshot,
  type RunningMocksReading,
  subscribeRunningMocks,
  watchRunningMocks,
} from '../../data/running-mocks-store';
import { useRequestExecutionPlaces } from '../../execution-place/local-place';
import { useExecutionPlace, useExecutionPlaceFacts } from '../../execution-place/useExecutionPlace';

const NOTHING_RUNS: RunningMocksReading = { mocks: [], refused: null };
const NO_ROWS: readonly RunningMockWire[] = [];

/** The places a mock can be started on from this surface now. */
export function useMockStartPlaces(): readonly MockStartPlace[] {
  const facts = useExecutionPlaceFacts();
  return useMemo(() => mockStartPlacesFromFacts(facts), [facts]);
}

/** Where one mock's Start goes on this device: its pick, else the automatic place. */
export function useMockPlace(workspaceId: string | null, mockUid: string): ResolvedExecutionPlace {
  const picks = useRequestExecutionPlaces(workspaceId);
  return useExecutionPlace({ kind: 'mock', preference: picks.placeOf(mockUid) ?? 'auto' });
}

/** Keep `workspaceId`'s running mocks read at every place a mock starts on, for as long as the caller is mounted. */
export function useWatchRunningMocks(workspaceId: string | null): void {
  const places = useMockStartPlaces();
  // The places by what a call names, as one value: a fact that changes no place starts no new read.
  const named = JSON.stringify(places.map((place) => place.backendId));
  useEffect(() => {
    if (workspaceId === null) return;
    const backendIds: (string | null)[] = JSON.parse(named);
    const stops = backendIds.map((backendId) => watchRunningMocks(workspaceId, backendId));
    return () => {
      for (const stop of stops) stop();
    };
  }, [workspaceId, named]);
}

/** The mocks that run in a workspace at one place, with why the place could not be asked. */
export function useRunningMocks(workspaceId: string | null, backendId: string | null): RunningMocksReading {
  return useSyncExternalStore(subscribeRunningMocks, () =>
    workspaceId === null ? NOTHING_RUNS : getRunningMocks(workspaceId, backendId),
  );
}

/** How many times the list of what runs at one place was read — a number that moves at each read, whatever it brought. */
export function useRunningMocksReads(workspaceId: string | null, backendId: string | null): number {
  return useSyncExternalStore(subscribeRunningMocks, () =>
    workspaceId === null ? 0 : getRunningMocksReads(workspaceId, backendId),
  );
}

/** One mock's running row at one place — `null` while it does not run there. */
export function useRunningMock(
  workspaceId: string | null,
  backendId: string | null,
  mockUid: string,
): RunningMockWire | null {
  return useSyncExternalStore(subscribeRunningMocks, () =>
    workspaceId === null ? null : getRunningMock(workspaceId, backendId, mockUid),
  );
}

/** The workspace's mocks that run, each read at the place its own Start goes to. */
export function useOwnRunningMocks(workspaceId: string | null, mocks: readonly Mock[]): readonly RunningMockWire[] {
  const facts = useExecutionPlaceFacts();
  const picks = useRequestExecutionPlaces(workspaceId);
  const lists = useSyncExternalStore(subscribeRunningMocks, getRunningMocksSnapshot);
  return useMemo(() => {
    if (workspaceId === null) return NO_ROWS;
    const rows: RunningMockWire[] = [];
    for (const mock of mocks) {
      const preference = picks.placeOf(mock.uid) ?? 'auto';
      const place = resolveExecutionPlaceFromFacts(facts, { kind: 'mock', preference });
      const row = lists.mock(workspaceId, place.target?.backendId ?? null, mock.uid);
      if (row !== null) rows.push(row);
    }
    return rows.length > 0 ? rows : NO_ROWS;
  }, [workspaceId, mocks, facts, picks, lists]);
}
