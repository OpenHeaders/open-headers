/**
 * A running mock's state as its tab reads it: the page's store of state
 * (`mock-state-store`) behind a watch and a read.
 */

import { useEffect, useSyncExternalStore } from 'react';
import { getMockState, type MockStateReading, subscribeMockState, watchMockState } from '../../data/mock-state-store';

/**
 * Keep a mock's state read while `watching` — the State tab is shown and
 * its place can be asked: `backendId` names the place, `null` is this
 * engine's own door.
 */
export function useWatchMockState(
  workspaceId: string | null,
  mockUid: string,
  watching: boolean,
  backendId: string | null,
): void {
  useEffect(() => {
    if (workspaceId === null || !watching) return;
    return watchMockState(workspaceId, mockUid, backendId);
  }, [workspaceId, mockUid, watching, backendId]);
}

const NO_STATE: MockStateReading = { lists: null, refused: null };

/** The state of a mock as the page last read it. */
export function useMockState(workspaceId: string | null, mockUid: string): MockStateReading {
  return useSyncExternalStore(subscribeMockState, () =>
    workspaceId === null ? NO_STATE : getMockState(workspaceId, mockUid),
  );
}
