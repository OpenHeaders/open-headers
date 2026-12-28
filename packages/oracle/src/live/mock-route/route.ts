/**
 * The mock bridge routes — the ONE host-neutral answer for the calls a
 * surface runs a mock by (the mocks plan — handed over at Start): start,
 * update, refresh values, compare, clear and stop, and the reads — the
 * running list, the calls, a call opened, the state.
 *
 * Every call names its workspace and its mock; none falls back to the
 * active workspace. A call that hands something over reads the mock
 * from this engine's own copy (`./hand-over.ts`) and gives it to a door
 * (`./host.ts`): the door of the place the call names by its backend
 * id, through the way out the host handed in, or this host's own door
 * when the call names none. A host with no door runs no mocks: its
 * writes answer `no-place`, its reads answer empty.
 *
 * A named place that did not take a call is a fact too: a write answers
 * why, a read answers empty with `refused` beside it. A host that
 * handed no way out answers a named place `no-place`.
 *
 * Update, Refresh and Compare look for the running mock first: values
 * are resolved — a secret manager asked — only for a mock that runs.
 *
 * A mock that asks its callers a key whose secret has no value here is
 * handed to no place — it would refuse every call: Start, Update and
 * Refresh answer `no-caller-key`.
 */

import type {
  BridgeRpcResponse,
  MockCallViewWire,
  MockCompareAnswer,
  MockRiderAnswer,
  MockStartAnswer,
} from '@openheaders/core/bridge';
import { callerKeyName } from '@openheaders/core/mock';
import type { Mock } from '@openheaders/core/types';
import { executionPlaceBackendIdOf } from '../execution-place-target';
import { buildMockHandOver, getMockInWorkspace, resolveMockValues } from './hand-over';
import { type AwaitedMockRouteDoor, type MockHandedValues, MockPlaceFailure, type MockWayOut } from './host';

const MOCK_WRITE_TYPES = [
  'startMock',
  'updateMock',
  'refreshMockValues',
  'compareMock',
  'clearMockState',
  'stopMock',
] as const;

const MOCK_READ_TYPES = ['listRunningMocks', 'getMockCalls', 'getMockCallDetail', 'getMockState'] as const;

type MockWriteType = (typeof MOCK_WRITE_TYPES)[number];
type MockReadType = (typeof MOCK_READ_TYPES)[number];

export type MockRpcType = MockWriteType | MockReadType;

/** The ten calls the route answers. */
export const MOCK_RPC_TYPES: readonly MockRpcType[] = [...MOCK_WRITE_TYPES, ...MOCK_READ_TYPES];

const MOCK_TYPES: ReadonlySet<string> = new Set(MOCK_RPC_TYPES);
const MOCK_READS: ReadonlySet<string> = new Set(MOCK_READ_TYPES);

export function isMockRpc(type: unknown): type is MockRpcType {
  return typeof type === 'string' && MOCK_TYPES.has(type);
}

interface Refused<Reason extends string> {
  success: false;
  reason: Reason;
}

const NO_PLACE: Refused<'no-place'> = { success: false, reason: 'no-place' };
const NO_MOCK: Refused<'no-mock'> = { success: false, reason: 'no-mock' };
const NO_CALLER_KEY: Refused<'no-caller-key'> = { success: false, reason: 'no-caller-key' };
const NOT_RUNNING: Refused<'not-running'> = { success: false, reason: 'not-running' };

/**
 * Whether a mock asks its callers a key that no value answers to here.
 * Handed over so, it would refuse every call: nothing is handed.
 */
function lacksCallerKey(mock: Mock, values: MockHandedValues): boolean {
  if (mock.callerKey === undefined) return false;
  const name = callerKeyName(mock);
  const value: string | undefined = name === null ? undefined : values[name];
  return value === undefined || value === '';
}

function stringOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function environmentOf(message: Record<string, unknown>): string | null | undefined {
  return typeof message.environmentId === 'string' || message.environmentId === null
    ? message.environmentId
    : undefined;
}

async function isRunning(door: AwaitedMockRouteDoor, workspaceId: string, mockUid: string): Promise<boolean> {
  return (await door.list(workspaceId)).some((running) => running.mockUid === mockUid);
}

function riderAnswer(done: boolean): MockRiderAnswer {
  return done ? { success: true } : NOT_RUNNING;
}

export async function handleStartMock(
  message: Record<string, unknown>,
  door: AwaitedMockRouteDoor | null,
): Promise<MockStartAnswer> {
  if (door === null) return NO_PLACE;
  const handed = await buildMockHandOver(
    stringOf(message.workspaceId),
    stringOf(message.mockUid),
    environmentOf(message),
  );
  if (handed === null) return NO_MOCK;
  if (lacksCallerKey(handed.mock, handed.values)) return NO_CALLER_KEY;
  const started = await door.start(
    handed,
    typeof message.port === 'number' ? message.port : undefined,
    message.otherDevices === true,
  );
  if (!started.ok) return { success: false, reason: 'bind-refused', refusal: started.refusal };
  const { port, addresses, address } = started;
  return { success: true, port, addresses, ...(address !== undefined ? { address } : {}) };
}

export async function handleUpdateMock(
  message: Record<string, unknown>,
  door: AwaitedMockRouteDoor | null,
): Promise<MockRiderAnswer> {
  if (door === null) return NO_PLACE;
  const workspaceId = stringOf(message.workspaceId);
  const mockUid = stringOf(message.mockUid);
  if (!(await isRunning(door, workspaceId, mockUid))) return NOT_RUNNING;
  const handed = await buildMockHandOver(workspaceId, mockUid, environmentOf(message));
  if (handed === null) return NO_MOCK;
  if (lacksCallerKey(handed.mock, handed.values)) return NO_CALLER_KEY;
  return riderAnswer(await door.update(handed));
}

export async function handleRefreshMockValues(
  message: Record<string, unknown>,
  door: AwaitedMockRouteDoor | null,
): Promise<MockRiderAnswer> {
  if (door === null) return NO_PLACE;
  const workspaceId = stringOf(message.workspaceId);
  const mockUid = stringOf(message.mockUid);
  if (!(await isRunning(door, workspaceId, mockUid))) return NOT_RUNNING;
  const mock = getMockInWorkspace(mockUid, workspaceId);
  if (mock === null) return NO_MOCK;
  const values = await resolveMockValues(mock, workspaceId, environmentOf(message));
  if (lacksCallerKey(mock, values)) return NO_CALLER_KEY;
  return riderAnswer(await door.refresh(workspaceId, mockUid, values));
}

export async function handleCompareMock(
  message: Record<string, unknown>,
  door: AwaitedMockRouteDoor | null,
): Promise<MockCompareAnswer> {
  if (door === null) return NO_PLACE;
  const workspaceId = stringOf(message.workspaceId);
  const mockUid = stringOf(message.mockUid);
  if (!(await isRunning(door, workspaceId, mockUid))) return NOT_RUNNING;
  const handed = await buildMockHandOver(workspaceId, mockUid, environmentOf(message));
  if (handed === null) return NO_MOCK;
  const compared = await door.compare(handed);
  return compared === null ? NOT_RUNNING : { success: true, ...compared };
}

export async function handleClearMockState(
  message: Record<string, unknown>,
  door: AwaitedMockRouteDoor | null,
): Promise<MockRiderAnswer> {
  if (door === null) return NO_PLACE;
  return riderAnswer(await door.clear(stringOf(message.workspaceId), stringOf(message.mockUid)));
}

export async function handleStopMock(
  message: Record<string, unknown>,
  door: AwaitedMockRouteDoor | null,
): Promise<MockRiderAnswer> {
  if (door === null) return NO_PLACE;
  return riderAnswer(await door.stop(stringOf(message.workspaceId), stringOf(message.mockUid)));
}

export async function handleListRunningMocks(
  message: Record<string, unknown>,
  door: AwaitedMockRouteDoor | null,
): Promise<BridgeRpcResponse<'listRunningMocks'>> {
  return { mocks: door === null ? [] : await door.list(stringOf(message.workspaceId)) };
}

export async function handleGetMockCalls(
  message: Record<string, unknown>,
  door: AwaitedMockRouteDoor | null,
): Promise<BridgeRpcResponse<'getMockCalls'>> {
  if (door === null) return { startedAt: null, calls: [] };
  const afterSeq = typeof message.afterSeq === 'number' ? message.afterSeq : 0;
  return door.calls(stringOf(message.workspaceId), stringOf(message.mockUid), afterSeq);
}

export async function handleGetMockCallDetail(
  message: Record<string, unknown>,
  door: AwaitedMockRouteDoor | null,
): Promise<BridgeRpcResponse<'getMockCallDetail'>> {
  if (door === null || typeof message.seq !== 'number') return { detail: null };
  const view: MockCallViewWire = message.view === 'raw' ? 'raw' : 'masked';
  return {
    detail: await door.callDetail(stringOf(message.workspaceId), stringOf(message.mockUid), message.seq, view),
  };
}

export async function handleGetMockState(
  message: Record<string, unknown>,
  door: AwaitedMockRouteDoor | null,
): Promise<BridgeRpcResponse<'getMockState'>> {
  return { lists: door === null ? null : await door.state(stringOf(message.workspaceId), stringOf(message.mockUid)) };
}

function isMockRead(type: MockRpcType): type is MockReadType {
  return MOCK_READS.has(type);
}

function answerWrite(
  type: MockWriteType,
  message: Record<string, unknown>,
  door: AwaitedMockRouteDoor | null,
): Promise<MockStartAnswer | MockRiderAnswer | MockCompareAnswer> {
  switch (type) {
    case 'startMock':
      return handleStartMock(message, door);
    case 'updateMock':
      return handleUpdateMock(message, door);
    case 'refreshMockValues':
      return handleRefreshMockValues(message, door);
    case 'compareMock':
      return handleCompareMock(message, door);
    case 'clearMockState':
      return handleClearMockState(message, door);
    case 'stopMock':
      return handleStopMock(message, door);
  }
}

function answerRead(
  type: MockReadType,
  message: Record<string, unknown>,
  door: AwaitedMockRouteDoor | null,
): Promise<BridgeRpcResponse<MockReadType>> {
  switch (type) {
    case 'listRunningMocks':
      return handleListRunningMocks(message, door);
    case 'getMockCalls':
      return handleGetMockCalls(message, door);
    case 'getMockCallDetail':
      return handleGetMockCallDetail(message, door);
    case 'getMockState':
      return handleGetMockState(message, door);
  }
}

/**
 * Route one bridge message; `undefined` when the type is not ours.
 * `door` is this host's own, `null` where it runs no mocks; `wayOut`
 * gives the door of a place a call names, `null` where this host hands
 * nothing over a wire.
 */
export async function handleMockRpc(
  type: string,
  message: Record<string, unknown>,
  door: AwaitedMockRouteDoor | null,
  wayOut: MockWayOut | null = null,
): Promise<unknown> {
  if (!isMockRpc(type)) return undefined;
  const answer = (through: AwaitedMockRouteDoor | null) =>
    isMockRead(type) ? answerRead(type, message, through) : answerWrite(type, message, through);
  try {
    const backendId = executionPlaceBackendIdOf(message);
    if (backendId === undefined) return await answer(door);
    if (wayOut === null) throw new MockPlaceFailure({ reason: 'no-place' });
    return await answer(wayOut(backendId));
  } catch (err) {
    if (!(err instanceof MockPlaceFailure)) throw err;
    if (!isMockRead(type)) return { success: false, ...err.failure };
    // A read that could not ask answers as a host with no door does, and says why beside it.
    return { ...(await answerRead(type, message, null)), refused: err.failure };
  }
}
