/**
 * The mock route's host seam — the door a host that runs mocks hands
 * the ONE host-neutral route in this directory (the mocks plan — one
 * runner, two ways in).
 *
 * The route reads the mock from the engine's own copy of its workspace
 * and resolves the values its references name; the door takes that
 * hand-over and runs it. A door holds no workspace: everything it knows
 * of one arrived in a hand-over. A host that runs no mocks hands no
 * door, and every call that would start or change one answers so.
 *
 * A door answers at once or after a wait: this host's own door runs the
 * mock in this process, a door over a wire (`./delegating-door.ts`)
 * hands it to a place. A door that could not ask its place throws a
 * {@link MockPlaceFailure}, which the route answers as a fact.
 */

import type {
  MockBindRefusalWire,
  MockCallDetailWire,
  MockCallRowWire,
  MockCallViewWire,
  MockListStateWire,
  MockLogEventWire,
  MockReadRefusalWire,
  MockSameness,
  RunningMockWire,
} from '@openheaders/core/bridge';
import type { Mock } from '@openheaders/core/types';

/** The values a mock's references resolve to, by a reference's own text: `host`, `env.host`, `vault.key`. */
export type MockHandedValues = Readonly<Record<string, string>>;

/** What Start and Update hand the place: the mock as stored, unresolved, and its values. */
export interface MockHandOver {
  workspaceId: string;
  mock: Mock;
  values: MockHandedValues;
}

/** `address` is the mock's whole address, where its place gives it one. */
export type MockDoorStart =
  | { ok: true; port: number; addresses: string[]; address?: string }
  | { ok: false; refusal: MockBindRefusalWire };

export interface MockRouteDoor {
  /**
   * Start a mock on its port, or on `port` this once. `otherDevices`
   * asks the place to answer the devices on its network too; a place
   * whose door is not the surface's to open passes it by.
   */
  start(handed: MockHandOver, port?: number, otherDevices?: boolean): Promise<MockDoorStart>;
  /** False when the mock does not run — as for every call below that answers a boolean. */
  update(handed: MockHandOver): boolean;
  refresh(workspaceId: string, mockUid: string, values: MockHandedValues): boolean;
  /** `null` when the mock does not run. */
  compare(handed: MockHandOver): { mock: MockSameness; values: MockSameness } | null;
  clear(workspaceId: string, mockUid: string): boolean;
  stop(workspaceId: string, mockUid: string): Promise<boolean>;
  /** The mocks of one workspace that run here. */
  list(workspaceId: string): RunningMockWire[];
  /** `events` are the log's rows that are no call, whole; absent from a place that writes none. */
  calls(
    workspaceId: string,
    mockUid: string,
    afterSeq: number,
  ): { startedAt: number | null; calls: MockCallRowWire[]; events?: MockLogEventWire[] };
  callDetail(workspaceId: string, mockUid: string, seq: number, view: MockCallViewWire): MockCallDetailWire | null;
  /** `null` when the mock does not run. */
  state(workspaceId: string, mockUid: string): MockListStateWire[] | null;
}

/**
 * A door as the route asks it: every answer awaited. This host's own
 * door answers at once; a door over a wire answers after a wait.
 */
export type AwaitedMockRouteDoor = {
  [Call in keyof MockRouteDoor]: (
    ...args: Parameters<MockRouteDoor[Call]>
  ) => ReturnType<MockRouteDoor[Call]> | Promise<Awaited<ReturnType<MockRouteDoor[Call]>>>;
};

/** The door of the place a call names by its backend id — the way out a host hands the route. */
export type MockWayOut = (backendId: string) => AwaitedMockRouteDoor;

/** Thrown by a door that could not ask its place, with the reason as the route answers it. */
export class MockPlaceFailure extends Error {
  constructor(readonly failure: MockReadRefusalWire) {
    super(failure.reason);
    this.name = 'MockPlaceFailure';
  }
}
