/**
 * The mock bridge routes — the ONE host-neutral answer for the calls a
 * surface runs a mock by (the mocks plan — handed over at Start): start,
 * update, refresh values, compare, clear and stop, and the reads — the
 * running list, the calls, a call opened, the state.
 *
 * Every call names its workspace and its mock; none falls back to the
 * active workspace. A call that hands something over reads the mock
 * from this engine's own copy (`./hand-over.ts`) and gives it to the
 * door the host handed in (`./host.ts`). A host with no door runs no
 * mocks: its writes answer `no-place`, its reads answer empty.
 *
 * Update, Refresh and Compare look for the running mock first: values
 * are resolved — a secret manager asked — only for a mock that runs.
 */

import type {
  BridgeRpcResponse,
  MockCallViewWire,
  MockCompareAnswer,
  MockRiderAnswer,
  MockStartAnswer,
} from '@openheaders/core/bridge';
import { buildMockHandOver, getMockInWorkspace, resolveMockValues } from './hand-over';
import type { MockRouteDoor } from './host';

const MOCK_TYPES = new Set([
  'startMock',
  'updateMock',
  'refreshMockValues',
  'compareMock',
  'clearMockState',
  'stopMock',
  'listRunningMocks',
  'getMockCalls',
  'getMockCallDetail',
  'getMockState',
]);

export type MockRpcType =
  | 'startMock'
  | 'updateMock'
  | 'refreshMockValues'
  | 'compareMock'
  | 'clearMockState'
  | 'stopMock'
  | 'listRunningMocks'
  | 'getMockCalls'
  | 'getMockCallDetail'
  | 'getMockState';

export function isMockRpc(type: unknown): type is MockRpcType {
  return typeof type === 'string' && MOCK_TYPES.has(type);
}

interface Refused<Reason extends string> {
  success: false;
  reason: Reason;
}

const NO_PLACE: Refused<'no-place'> = { success: false, reason: 'no-place' };
const NO_MOCK: Refused<'no-mock'> = { success: false, reason: 'no-mock' };
const NOT_RUNNING: Refused<'not-running'> = { success: false, reason: 'not-running' };

function stringOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function environmentOf(message: Record<string, unknown>): string | null | undefined {
  return typeof message.environmentId === 'string' || message.environmentId === null
    ? message.environmentId
    : undefined;
}

function isRunning(door: MockRouteDoor, workspaceId: string, mockUid: string): boolean {
  return door.list(workspaceId).some((running) => running.mockUid === mockUid);
}

function riderAnswer(done: boolean): MockRiderAnswer {
  return done ? { success: true } : NOT_RUNNING;
}

export async function handleStartMock(
  message: Record<string, unknown>,
  door: MockRouteDoor | null,
): Promise<MockStartAnswer> {
  if (door === null) return NO_PLACE;
  const handed = await buildMockHandOver(
    stringOf(message.workspaceId),
    stringOf(message.mockUid),
    environmentOf(message),
  );
  if (handed === null) return NO_MOCK;
  const started = await door.start(handed, typeof message.port === 'number' ? message.port : undefined);
  if (!started.ok) return { success: false, reason: 'bind-refused', refusal: started.refusal };
  return { success: true, port: started.port, addresses: started.addresses };
}

export async function handleUpdateMock(
  message: Record<string, unknown>,
  door: MockRouteDoor | null,
): Promise<MockRiderAnswer> {
  if (door === null) return NO_PLACE;
  const workspaceId = stringOf(message.workspaceId);
  const mockUid = stringOf(message.mockUid);
  if (!isRunning(door, workspaceId, mockUid)) return NOT_RUNNING;
  const handed = await buildMockHandOver(workspaceId, mockUid, environmentOf(message));
  if (handed === null) return NO_MOCK;
  return riderAnswer(door.update(handed));
}

export async function handleRefreshMockValues(
  message: Record<string, unknown>,
  door: MockRouteDoor | null,
): Promise<MockRiderAnswer> {
  if (door === null) return NO_PLACE;
  const workspaceId = stringOf(message.workspaceId);
  const mockUid = stringOf(message.mockUid);
  if (!isRunning(door, workspaceId, mockUid)) return NOT_RUNNING;
  const mock = getMockInWorkspace(mockUid, workspaceId);
  if (mock === null) return NO_MOCK;
  const values = await resolveMockValues(mock, workspaceId, environmentOf(message));
  return riderAnswer(door.refresh(workspaceId, mockUid, values));
}

export async function handleCompareMock(
  message: Record<string, unknown>,
  door: MockRouteDoor | null,
): Promise<MockCompareAnswer> {
  if (door === null) return NO_PLACE;
  const workspaceId = stringOf(message.workspaceId);
  const mockUid = stringOf(message.mockUid);
  if (!isRunning(door, workspaceId, mockUid)) return NOT_RUNNING;
  const handed = await buildMockHandOver(workspaceId, mockUid, environmentOf(message));
  if (handed === null) return NO_MOCK;
  const compared = door.compare(handed);
  return compared === null ? NOT_RUNNING : { success: true, ...compared };
}

export function handleClearMockState(message: Record<string, unknown>, door: MockRouteDoor | null): MockRiderAnswer {
  if (door === null) return NO_PLACE;
  return riderAnswer(door.clear(stringOf(message.workspaceId), stringOf(message.mockUid)));
}

export async function handleStopMock(
  message: Record<string, unknown>,
  door: MockRouteDoor | null,
): Promise<MockRiderAnswer> {
  if (door === null) return NO_PLACE;
  return riderAnswer(await door.stop(stringOf(message.workspaceId), stringOf(message.mockUid)));
}

export function handleListRunningMocks(
  message: Record<string, unknown>,
  door: MockRouteDoor | null,
): BridgeRpcResponse<'listRunningMocks'> {
  return { mocks: door?.list(stringOf(message.workspaceId)) ?? [] };
}

export function handleGetMockCalls(
  message: Record<string, unknown>,
  door: MockRouteDoor | null,
): BridgeRpcResponse<'getMockCalls'> {
  if (door === null) return { startedAt: null, calls: [] };
  const afterSeq = typeof message.afterSeq === 'number' ? message.afterSeq : 0;
  return door.calls(stringOf(message.workspaceId), stringOf(message.mockUid), afterSeq);
}

export function handleGetMockCallDetail(
  message: Record<string, unknown>,
  door: MockRouteDoor | null,
): BridgeRpcResponse<'getMockCallDetail'> {
  if (door === null || typeof message.seq !== 'number') return { detail: null };
  const view: MockCallViewWire = message.view === 'raw' ? 'raw' : 'masked';
  return { detail: door.callDetail(stringOf(message.workspaceId), stringOf(message.mockUid), message.seq, view) };
}

export function handleGetMockState(
  message: Record<string, unknown>,
  door: MockRouteDoor | null,
): BridgeRpcResponse<'getMockState'> {
  return { lists: door?.state(stringOf(message.workspaceId), stringOf(message.mockUid)) ?? null };
}

/** Route one bridge message over the host's door; `undefined` when the type is not ours. */
export async function handleMockRpc(
  type: string,
  message: Record<string, unknown>,
  door: MockRouteDoor | null,
): Promise<unknown> {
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
    case 'listRunningMocks':
      return handleListRunningMocks(message, door);
    case 'getMockCalls':
      return handleGetMockCalls(message, door);
    case 'getMockCallDetail':
      return handleGetMockCallDetail(message, door);
    case 'getMockState':
      return handleGetMockState(message, door);
    default:
      return undefined;
  }
}
