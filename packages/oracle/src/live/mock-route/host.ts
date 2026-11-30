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
 */

import type {
  MockBindRefusalWire,
  MockCallDetailWire,
  MockCallRowWire,
  MockCallViewWire,
  MockListStateWire,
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

export type MockDoorStart =
  | { ok: true; port: number; addresses: string[] }
  | { ok: false; refusal: MockBindRefusalWire };

export interface MockRouteDoor {
  /** Start a mock on its port, or on `port` this once. */
  start(handed: MockHandOver, port?: number): Promise<MockDoorStart>;
  /** False when the mock does not run — as for every call below that answers a boolean. */
  update(handed: MockHandOver): boolean;
  refresh(workspaceId: string, mockUid: string, values: MockHandedValues): boolean;
  /** `null` when the mock does not run. */
  compare(handed: MockHandOver): { mock: MockSameness; values: MockSameness } | null;
  clear(workspaceId: string, mockUid: string): boolean;
  stop(workspaceId: string, mockUid: string): Promise<boolean>;
  /** The mocks of one workspace that run here. */
  list(workspaceId: string): RunningMockWire[];
  calls(workspaceId: string, mockUid: string, afterSeq: number): { startedAt: number | null; calls: MockCallRowWire[] };
  callDetail(workspaceId: string, mockUid: string, seq: number, view: MockCallViewWire): MockCallDetailWire | null;
  /** `null` when the mock does not run. */
  state(workspaceId: string, mockUid: string): MockListStateWire[] | null;
}
