/**
 * The door a node host hands the mock route (the mocks plan — one
 * runner, two ways in): the listener and the runner behind the engine's
 * seam, and what this host's surfaces are told.
 *
 * `onChanged` says that what runs here changed and carries nothing; a
 * surface reads the list again. `onCalls` says a mock took calls, a few
 * times a second at most (`./call-ticks.ts`).
 *
 * A door is composed only where the host hands its rule for who may
 * call. Nothing it runs outlives it: `dispose` stops every mock.
 */

import type { MockCallsChangedWire } from '@openheaders/core/bridge';
import type { MockRouteDoor } from '@openheaders/oracle/live/mock-route/host';
import { createMockCallTicks, MOCK_CALL_TICK_MS } from './call-ticks';
import { createMockListener } from './listener';
import { createMockRunner, type MockRunner } from './runner';
import type { MockPlacePolicy } from './who-may-call';

export interface MockDoorOptions {
  policy: MockPlacePolicy;
  /** What runs here changed: a mock started, stopped, or took a mock, values or its seed rows again. */
  onChanged: () => void;
  /** A mock took calls. */
  onCalls: (tick: MockCallsChangedWire) => void;
  /** The least time between two tellings of one mock's calls. */
  tickMs?: number;
}

export interface MockDoor extends MockRouteDoor {
  /** Stop every mock and close every port. */
  dispose(): Promise<void>;
}

export function createMockDoor(options: MockDoorOptions): MockDoor {
  const { onChanged } = options;
  const ticks = createMockCallTicks(options.onCalls, options.tickMs ?? MOCK_CALL_TICK_MS);
  const runner: MockRunner = createMockRunner({
    policy: options.policy,
    onCall: (workspaceId, mockUid, row) => {
      const startedAt = runner.logStartedAt(workspaceId, mockUid) ?? row.at;
      ticks.tell({ workspaceId, mockUid, startedAt, latestSeq: row.seq });
    },
  });
  const listener = createMockListener({ runner });

  function changed(done: boolean): boolean {
    if (done) onChanged();
    return done;
  }

  return {
    async start(handed, port) {
      const started = await listener.start(handed, port);
      changed(started.ok);
      return started;
    },
    update: (handed) => changed(listener.update(handed)),
    refresh: (workspaceId, mockUid, values) => changed(runner.refresh(workspaceId, mockUid, values)),
    compare: (handed) => runner.compare(handed),
    clear: (workspaceId, mockUid) => changed(runner.clear(workspaceId, mockUid)),
    stop: async (workspaceId, mockUid) => changed(await listener.stop(workspaceId, mockUid)),
    list: (workspaceId) => listener.list().filter((running) => running.workspaceId === workspaceId),
    calls: (workspaceId, mockUid, afterSeq) => ({
      startedAt: runner.logStartedAt(workspaceId, mockUid),
      calls: runner.calls(workspaceId, mockUid, afterSeq),
      events: runner.logEvents(workspaceId, mockUid),
    }),
    callDetail: (workspaceId, mockUid, seq, view) => runner.callDetail(workspaceId, mockUid, seq, view),
    state: (workspaceId, mockUid) => runner.state(workspaceId, mockUid),
    async dispose() {
      ticks.dispose();
      await listener.stopAll();
    },
  };
}
