/**
 * What runs in a workspace, as a surface reads it: the page's store of
 * running mocks (`running-mocks-store`) behind its hooks — the one
 * that watches a workspace at the place this surface starts a mock on,
 * and those that read what the watch brought.
 *
 * The watch asks only where a place can be asked: a surface with no
 * place for a mock (the extension with no desktop app, a served tab)
 * watches nothing, and reads as nothing running.
 */

import type { RunningMockWire } from '@openheaders/core/bridge';
import { useEffect, useSyncExternalStore } from 'react';
import {
  getRunningMock,
  getRunningMocks,
  getRunningMocksReads,
  type RunningMocksReading,
  subscribeRunningMocks,
  watchRunningMocks,
} from '../../data/running-mocks-store';
import { useExecutionPlace } from '../../execution-place/useExecutionPlace';

const NOTHING_RUNS: RunningMocksReading = { mocks: [], refused: null };

/** Keep `workspaceId`'s running mocks read for as long as the caller is mounted. */
export function useWatchRunningMocks(workspaceId: string | null): void {
  const place = useExecutionPlace({ kind: 'mock' });
  const ready = place.state === 'ready';
  const backendId = place.target?.backendId ?? null;
  useEffect(() => {
    if (workspaceId === null || !ready) return;
    return watchRunningMocks(workspaceId, backendId);
  }, [workspaceId, ready, backendId]);
}

/** The mocks that run in a workspace, with why the place could not be asked. */
export function useRunningMocks(workspaceId: string | null): RunningMocksReading {
  return useSyncExternalStore(subscribeRunningMocks, () =>
    workspaceId === null ? NOTHING_RUNS : getRunningMocks(workspaceId),
  );
}

/** How many times the list of what runs was read — a number that moves at each read, whatever it brought. */
export function useRunningMocksReads(workspaceId: string | null): number {
  return useSyncExternalStore(subscribeRunningMocks, () =>
    workspaceId === null ? 0 : getRunningMocksReads(workspaceId),
  );
}

/** One mock's running row — `null` while it does not run. */
export function useRunningMock(workspaceId: string | null, mockUid: string): RunningMockWire | null {
  return useSyncExternalStore(subscribeRunningMocks, () =>
    workspaceId === null ? null : getRunningMock(workspaceId, mockUid),
  );
}
