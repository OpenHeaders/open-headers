/**
 * A mock's calls as its tab reads them: the page's store of calls
 * (`mock-calls-store`) behind a watch and a read, and one call opened —
 * read from the place when its row is pressed, never kept by the page.
 *
 * A call is opened raw (the mocks plan, ruling 29): whoever may edit the
 * workspace reads it whole. A person the place would refuse the whole of
 * is asked for the masked one instead — its secrets as markers, no
 * bodies — which the place answers whoever reads the workspace.
 */

import {
  hostBridge,
  type MockCallDetailWire,
  type MockCallViewWire,
  type MockReadRefusalWire,
} from '@openheaders/core/bridge';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { getMockCalls, type MockCallsReading, subscribeMockCalls, watchMockCalls } from '../../data/mock-calls-store';

/**
 * Keep a mock's calls read for as long as the caller is mounted — where
 * its place can be asked: `backendId` names the place, `null` is this
 * engine's own door.
 */
export function useWatchMockCalls(
  workspaceId: string | null,
  mockUid: string,
  ready: boolean,
  backendId: string | null,
): void {
  useEffect(() => {
    if (workspaceId === null || !ready) return;
    return watchMockCalls(workspaceId, mockUid, backendId);
  }, [workspaceId, mockUid, ready, backendId]);
}

const NO_CALLS: MockCallsReading = { startedAt: null, calls: [], events: [], refused: null };

/** The calls of a mock as the page last read them. */
export function useMockCalls(workspaceId: string | null, mockUid: string): MockCallsReading {
  return useSyncExternalStore(subscribeMockCalls, () =>
    workspaceId === null ? NO_CALLS : getMockCalls(workspaceId, mockUid),
  );
}

/** Which call is opened: its number in the log that opened at `startedAt`. */
export interface OpenedMockCall {
  startedAt: number;
  seq: number;
}

/** What the place answered for an opened call; `detail` is `null` when the log no longer keeps it. */
export interface MockCallRead {
  detail: MockCallDetailWire | null;
  /** Why the place could not be asked; `null` when it answered. */
  refused: MockReadRefusalWire | null;
  /** The view the place was asked for: a masked call was never to carry its bodies. */
  view: MockCallViewWire;
}

interface Held {
  key: string;
  read: MockCallRead;
}

/** One call opened in `view` — `null` while nothing is opened, and while the place has not answered yet. */
export function useMockCallDetail(
  workspaceId: string | null,
  mockUid: string,
  backendId: string | null,
  opened: OpenedMockCall | null,
  view: MockCallViewWire,
): MockCallRead | null {
  const [held, setHeld] = useState<Held | null>(null);
  const seq = opened?.seq ?? null;
  const key =
    seq === null || workspaceId === null ? null : `${workspaceId} ${mockUid} ${opened?.startedAt} ${seq} ${view}`;

  useEffect(() => {
    if (key === null || workspaceId === null || seq === null) return;
    let current = true;
    void hostBridge
      .call('getMockCallDetail', {
        workspaceId,
        mockUid,
        seq,
        view,
        ...(backendId !== null ? { executionPlace: { backendId } } : {}),
      })
      .catch(() => null)
      .then((answer) => {
        if (!current) return;
        // A throw the engine did not turn into a fact carries no detail: the place was not asked.
        const read: MockCallRead =
          answer === null || answer.detail === undefined
            ? { detail: null, refused: { reason: 'place-unreachable' }, view }
            : { detail: answer.detail, refused: answer.refused ?? null, view };
        setHeld({ key, read });
      });
    return () => {
      current = false;
    };
  }, [key, workspaceId, mockUid, backendId, seq, view]);

  return held !== null && held.key === key ? held.read : null;
}
