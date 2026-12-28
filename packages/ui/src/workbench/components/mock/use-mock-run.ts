/**
 * Running a mock from its tab (the mocks plan, the surface): the calls
 * a surface makes — Start, Stop, the Update a save or a press sends
 * while the mock runs, the Refresh of its values, the Clear of its
 * state — and what each left to say.
 *
 * A call names its workspace, its mock and, where this surface hands a
 * mock to a place, that place. The engine answers a fact; the fact is
 * kept as the failure the tab words, and the list of what runs is read
 * again whatever the answer was.
 */

import {
  type ExecutionPlaceTarget,
  hostBridge,
  type MockRiderAnswer,
  type MockStartAnswer,
} from '@openheaders/core/bridge';
import { useCallback, useState } from 'react';
import { refreshMockState } from '../../data/mock-state-store';
import { refreshRunningMocks } from '../../data/running-mocks-store';

export type MockRunAct = 'start' | 'stop' | 'update' | 'refresh' | 'clear';

/** What a call left to say: the engine's own fact, or that the call got no fact at all. */
export type MockRunFailure =
  | Exclude<MockStartAnswer, { success: true }>
  | { success: false; reason: 'failed'; act: MockRunAct };

export interface MockRun {
  busy: 'starting' | 'stopping' | null;
  failure: MockRunFailure | null;
  /** `port` starts it on another port this once — 0 lets the system pick. */
  start: (port?: number) => Promise<void>;
  stop: () => Promise<void>;
  /** Hand the running mock the saved one — what a save does while it runs. */
  update: () => Promise<void>;
  /** Hand the running mock the values its references resolve to now. */
  refresh: () => Promise<void>;
  /** Put the running mock's lists back to their seed rows. */
  clear: () => Promise<void>;
  dismiss: () => void;
}

function failureOf(answer: MockStartAnswer | MockRiderAnswer | null, act: MockRunAct): MockRunFailure | null {
  if (answer === null) return { success: false, reason: 'failed', act };
  if (answer.success) return null;
  switch (answer.reason) {
    // A mock that stopped meanwhile is no failure: the list says so.
    case 'not-running':
      return null;
    case 'no-mock':
    case 'no-place':
    case 'no-caller-key':
      return { success: false, reason: answer.reason };
    case 'bind-refused':
    case 'too-large':
    case 'place-unreachable':
    case 'place-refused':
      return answer;
    // A throw the engine did not turn into a fact carries no reason.
    default:
      return { success: false, reason: 'failed', act };
  }
}

/**
 * `otherDevices` is this device's word for the mock where its place is
 * one a Start can ask it of: a Start then asks the place to answer the
 * devices on its network too.
 */
export function useMockRun(
  workspaceId: string | null,
  mockUid: string,
  target: ExecutionPlaceTarget | null,
  otherDevices = false,
): MockRun {
  const [busy, setBusy] = useState<MockRun['busy']>(null);
  const [failure, setFailure] = useState<MockRunFailure | null>(null);
  const backendId = target?.backendId ?? null;

  const start = useCallback(
    async (port?: number) => {
      if (workspaceId === null) return;
      setBusy('starting');
      setFailure(null);
      const answer = await hostBridge
        .call('startMock', {
          workspaceId,
          mockUid,
          ...(backendId !== null ? { executionPlace: { backendId } } : {}),
          ...(port !== undefined ? { port } : {}),
          ...(otherDevices ? { otherDevices } : {}),
        })
        .catch(() => null);
      setFailure(failureOf(answer, 'start'));
      setBusy(null);
      refreshRunningMocks(workspaceId);
    },
    [workspaceId, mockUid, backendId, otherDevices],
  );

  const stop = useCallback(async () => {
    if (workspaceId === null) return;
    setBusy('stopping');
    setFailure(null);
    const answer = await hostBridge
      .call('stopMock', { workspaceId, mockUid, ...(backendId !== null ? { executionPlace: { backendId } } : {}) })
      .catch(() => null);
    setFailure(failureOf(answer, 'stop'));
    setBusy(null);
    refreshRunningMocks(workspaceId);
  }, [workspaceId, mockUid, backendId]);

  const update = useCallback(async () => {
    if (workspaceId === null) return;
    const answer = await hostBridge
      .call('updateMock', { workspaceId, mockUid, ...(backendId !== null ? { executionPlace: { backendId } } : {}) })
      .catch(() => null);
    setFailure(failureOf(answer, 'update'));
    refreshRunningMocks(workspaceId);
  }, [workspaceId, mockUid, backendId]);

  const refresh = useCallback(async () => {
    if (workspaceId === null) return;
    const answer = await hostBridge
      .call('refreshMockValues', {
        workspaceId,
        mockUid,
        ...(backendId !== null ? { executionPlace: { backendId } } : {}),
      })
      .catch(() => null);
    setFailure(failureOf(answer, 'refresh'));
    refreshRunningMocks(workspaceId);
  }, [workspaceId, mockUid, backendId]);

  const clear = useCallback(async () => {
    if (workspaceId === null) return;
    const answer = await hostBridge
      .call('clearMockState', {
        workspaceId,
        mockUid,
        ...(backendId !== null ? { executionPlace: { backendId } } : {}),
      })
      .catch(() => null);
    setFailure(failureOf(answer, 'clear'));
    refreshRunningMocks(workspaceId);
    refreshMockState(workspaceId, mockUid);
  }, [workspaceId, mockUid, backendId]);

  const dismiss = useCallback(() => setFailure(null), []);

  return { busy, failure, start, stop, update, refresh, clear, dismiss };
}
