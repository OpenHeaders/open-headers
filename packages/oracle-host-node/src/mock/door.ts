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

import type { MockCallsChangedWire, RunningMockWire } from '@openheaders/core/bridge';
import type {
  MockDoorStart,
  MockHandedValues,
  MockHandOver,
  MockRouteDoor,
} from '@openheaders/oracle/live/mock-route/host';
import { createMockCallTicks, MOCK_CALL_TICK_MS } from './call-ticks';
import { createMockListener, type MockListener } from './listener';
import { createMockRunner, type MockRunner } from './runner';
import type { MockPlacePolicy } from './who-may-call';

export interface MockDoorOptions {
  policy: MockPlacePolicy;
  /**
   * The listener over the runner. Absent, a port a mock on this computer
   * — the desktop app's; a server hands the listener of its one address.
   */
  listen?: (runner: MockRunner) => MockListener;
  /** What runs here changed: a mock started, stopped, or took a mock, values or its seed rows again. */
  onChanged: () => void;
  /** A mock took calls. */
  onCalls: (tick: MockCallsChangedWire) => void;
  /** The least time between two tellings of one mock's calls. */
  tickMs?: number;
}

/**
 * `by` is the user a hand-over came from, where it came from one. A
 * Start, an Update and a Refresh each hand the mock that person's
 * values, so each makes them the one whose values it answers with —
 * kept while the mock runs, as a fact: a mock belongs to its workspace,
 * never to whoever handed it over.
 */
export interface MockDoor extends MockRouteDoor {
  start(handed: MockHandOver, port?: number, otherDevices?: boolean, by?: string): Promise<MockDoorStart>;
  update(handed: MockHandOver, by?: string): boolean;
  refresh(workspaceId: string, mockUid: string, values: MockHandedValues, by?: string): boolean;
  /** The user whose values a running mock answers with; `null` when none was named or it does not run. */
  handedBy(workspaceId: string, mockUid: string): string | null;
  /** Every mock that runs here, whichever workspace it belongs to — what the host's administrator reads. */
  listAll(): RunningMockWire[];
  /** How many calls a mock took since it started; 0 for one that never did. */
  callCount(workspaceId: string, mockUid: string): number;
  /** Stop every mock and close every port. */
  dispose(): Promise<void>;
}

function keyOf(workspaceId: string, mockUid: string): string {
  return `${workspaceId} ${mockUid}`;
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
  const listener = options.listen?.(runner) ?? createMockListener({ runner });
  const hands = new Map<string, string>();

  /** A hand-over the mock took: its values are `by`'s now, or no named person's. */
  function took(done: boolean, workspaceId: string, mockUid: string, by: string | undefined): boolean {
    if (done) {
      if (by !== undefined) hands.set(keyOf(workspaceId, mockUid), by);
      else hands.delete(keyOf(workspaceId, mockUid));
      onChanged();
    }
    return done;
  }

  function changed(done: boolean): boolean {
    if (done) onChanged();
    return done;
  }

  return {
    async start(handed, port, otherDevices, by) {
      const started = await listener.start(handed, port, otherDevices);
      took(started.ok, handed.workspaceId, handed.mock.uid, by);
      return started;
    },
    handedBy: (workspaceId, mockUid) => hands.get(keyOf(workspaceId, mockUid)) ?? null,
    update: (handed, by) => took(listener.update(handed), handed.workspaceId, handed.mock.uid, by),
    refresh: (workspaceId, mockUid, values, by) =>
      took(runner.refresh(workspaceId, mockUid, values), workspaceId, mockUid, by),
    compare: (handed) => runner.compare(handed),
    clear: (workspaceId, mockUid) => changed(runner.clear(workspaceId, mockUid)),
    async stop(workspaceId, mockUid) {
      const stopped = await listener.stop(workspaceId, mockUid);
      if (stopped) hands.delete(keyOf(workspaceId, mockUid));
      return changed(stopped);
    },
    list: (workspaceId) => listener.list().filter((running) => running.workspaceId === workspaceId),
    listAll: () => listener.list(),
    callCount: (workspaceId, mockUid) => runner.callCount(workspaceId, mockUid),
    calls: (workspaceId, mockUid, afterSeq) => ({
      startedAt: runner.logStartedAt(workspaceId, mockUid),
      calls: runner.calls(workspaceId, mockUid, afterSeq),
      events: runner.logEvents(workspaceId, mockUid),
    }),
    callDetail: (workspaceId, mockUid, seq, view) => runner.callDetail(workspaceId, mockUid, seq, view),
    state: (workspaceId, mockUid) => runner.state(workspaceId, mockUid),
    async dispose() {
      ticks.dispose();
      hands.clear();
      await listener.stopAll();
    },
  };
}
