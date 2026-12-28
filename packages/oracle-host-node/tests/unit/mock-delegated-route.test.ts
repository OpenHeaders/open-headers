/**
 * The mock route toward a named place, end to end (the mocks plan —
 * handed over at Start): the route reads the mock from the engine's own
 * copy, the door over a wire leaves it as a frame, and the node host's
 * plane takes that frame under its gate and runs it on its real door,
 * at ports the system picks. The wire here carries what a wire carries:
 * the frame as text one way, the answer as text the other, a refusal as
 * the place's words.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  refreshIdentitySnapshotFromHostStorage,
} from '@openheaders/core/identity';
import { setHostLogger } from '@openheaders/core/logger';
import { LOCAL_PEER_EXECUTE_DISABLED_MESSAGE } from '@openheaders/core/protocol';
import { OH, setHostStorage } from '@openheaders/core/storage';
import { buildAddMockBatch, buildUpdateMockBatch } from '@openheaders/core/sync-builders/mutations/mock-mutations';
import type { Mock } from '@openheaders/core/types';
import { createDelegatingMockDoor } from '@openheaders/oracle/live/mock-route/delegating-door';
import { handleMockRpc } from '@openheaders/oracle/live/mock-route/route';
import { hostStorage } from '@openheaders/oracle/storage';
import { __initSyncServiceForTests, dispose as disposeSyncService } from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDelegatedMocksRpc } from '../../src/daemon/delegated-mocks-rpc';
import type { WsPeerRpcContext, WsPeerRpcHooks } from '../../src/host-runtime/ws-server';
import type { McpToolDefinition } from '../../src/mcp/registry';
import { applyMcpMutation, mintMcpContext } from '../../src/mcp/tools/common';
import { createWriteToolDefinitions } from '../../src/mcp/tools/write-tools';
import { createMockDoor, desktopMockPolicy, type MockDoor } from '../../src/mock';
import { createHostStorageFake } from './_host-storage-fake';
import { makeAnswer, makeListRoute, makeMock, makeRoute, send } from './_mock-fixtures';
import { type AgentsToken, anAgentOfTheOperator } from './_operators-token';

const wsId = 'ws-mocks';
const MOCK = 'mock0001';
const PLACE = 'backend-desktop-app';
let CTX: AgentsToken;

const BODY = '{"host":"{{host}}","id":"{{call.path.id}}","kept":"{{nothing}}"}';

const WRITES = ['startMock', 'updateMock', 'refreshMockValues', 'compareMock', 'clearMockState', 'stopMock'];

const EMPTY_READS: Array<[string, Record<string, unknown>, Record<string, unknown>]> = [
  ['listRunningMocks', {}, { mocks: [] }],
  ['getMockCalls', {}, { startedAt: null, calls: [] }],
  ['getMockCallDetail', { seq: 1, view: 'masked' }, { detail: null }],
  ['getMockState', {}, { lists: null }],
];

// ── Harness ─────────────────────────────────────────────────────────

const tools = new Map<string, McpToolDefinition>(createWriteToolDefinitions().map((t) => [t.name, t]));

function setVariable(name: string, value: string): Promise<unknown> {
  const definition = tools.get('variables_set');
  if (!definition) throw new Error('missing tool variables_set');
  return definition.handler({ workspaceId: wsId, name, value }, CTX);
}

function notesMock(overrides: Partial<Mock> = {}): Mock {
  return makeMock({
    routes: [makeListRoute(), makeRoute({ answers: [makeAnswer({ body: BODY })] })],
    ...overrides,
  });
}

async function seedMock(mock: Mock = notesMock()): Promise<void> {
  await applyMcpMutation(buildAddMockBatch(mock, mintMcpContext(wsId, CTX)), CTX);
}

let door: MockDoor;
let plane: WsPeerRpcHooks;
let peer: WsPeerRpcContext;
let wireUp: boolean;
let placeRunsMocks: boolean;
let maxFrameBytes: number;
let frames: string[];
let named: string[];

function wayOut(backendId: string) {
  named.push(backendId);
  return createDelegatingMockDoor({
    connected: () => wireUp,
    runsMocks: async () => placeRunsMocks,
    maxFrameBytes: () => maxFrameBytes,
    call: async (type, serialized) => {
      frames.push(type);
      const frame: Record<string, unknown> = JSON.parse(serialized);
      const answer: unknown = JSON.parse(JSON.stringify(await plane.dispatch(frame, peer)));
      return answer;
    },
  });
}

function rpc(type: string, message: Record<string, unknown> = {}): Promise<unknown> {
  const call = { workspaceId: wsId, mockUid: MOCK, executionPlace: { backendId: PLACE }, ...message };
  return handleMockRpc(type, call, null, wayOut);
}

/** Start at the place on a port the system picks; the port it answered. */
async function start(message: Record<string, unknown> = {}): Promise<number> {
  const answer = (await rpc('startMock', { port: 0, ...message })) as { success: boolean; port?: number };
  if (!answer.success || answer.port === undefined) throw new Error(`not started: ${JSON.stringify(answer)}`);
  return answer.port;
}

async function task(port: number): Promise<Record<string, string>> {
  return JSON.parse((await send(port, 'GET /tasks/7')).body);
}

beforeEach(async () => {
  setHostLogger({ debug: () => {}, info: () => {}, warn: () => {}, error: () => {} });
  setHostStorage(createHostStorageFake());
  CTX = await anAgentOfTheOperator();
  clearIdentitySnapshot();
  const identity = await ensureSyntheticIdentity({ hostKind: 'desktop', now: '2026-11-30T00:00:00.000Z' });
  await refreshIdentitySnapshotFromHostStorage();
  __initSyncServiceForTests(wsId);
  door = createMockDoor({ policy: desktopMockPolicy, onChanged: () => {}, onCalls: () => {}, tickMs: 5 });
  plane = createDelegatedMocksRpc({ door });
  // A paired peer of the desktop app acts as its operator.
  peer = { userId: identity.user.id, isLoopback: true };
  wireUp = true;
  placeRunsMocks = true;
  maxFrameBytes = 8 * 1024 * 1024;
  frames = [];
  named = [];
});

afterEach(async () => {
  await door.dispose();
  disposeSyncService();
});

// ── The way out ─────────────────────────────────────────────────────

describe('the mock route toward a named place', () => {
  it('Start hands the engine’s own copy with its values to the place the call names, which runs it', async () => {
    await seedMock();
    await setVariable('host', 'openheaders.io');

    const answer = (await rpc('startMock', { port: 0, environmentId: null })) as {
      success: boolean;
      port: number;
      addresses: string[];
    };

    expect(answer.success).toBe(true);
    expect(answer.addresses[0]).toBe('127.0.0.1');
    expect(named).toEqual([PLACE]);
    expect(frames).toEqual(['delegateMockStart']);
    expect(await task(answer.port)).toEqual({ host: 'openheaders.io', id: '7', kept: '{{nothing}}' });
    expect(await rpc('listRunningMocks')).toEqual({
      mocks: [
        {
          workspaceId: wsId,
          mockUid: MOCK,
          name: 'Notes',
          port: answer.port,
          addresses: answer.addresses,
          otherDevices: false,
          startedAt: expect.any(Number),
        },
      ],
    });
  });

  it('Start answers what the engine does not hold and what the place’s door refuses, as facts', async () => {
    expect(await rpc('startMock', { port: 0 })).toEqual({ success: false, reason: 'no-mock' });
    expect(frames).toEqual([]);
    await seedMock();
    await seedMock(notesMock({ uid: 'mock0002', path: 'mocks/tasks-mock0002', name: 'Tasks', key: 'tasks' }));

    const port = await start();
    expect(await rpc('startMock', { mockUid: 'mock0002', port })).toEqual({
      success: false,
      reason: 'bind-refused',
      refusal: {
        reason: 'port-in-use',
        port,
        heldBy: { workspaceId: wsId, mockUid: MOCK, name: 'Notes' },
        code: null,
      },
    });
  });

  it('Update, Refresh and Compare ask the place what runs before anything is handed over', async () => {
    await seedMock();
    for (const type of ['updateMock', 'refreshMockValues', 'compareMock']) {
      frames = [];
      expect(await rpc(type)).toEqual({ success: false, reason: 'not-running' });
      expect(frames).toEqual(['delegateMockList']);
    }
    expect(await rpc('clearMockState')).toEqual({ success: false, reason: 'not-running' });
    expect(await rpc('stopMock')).toEqual({ success: false, reason: 'not-running' });
  });

  it('Compare tells the mock and the values apart across the wire; Refresh and Update bring the place level', async () => {
    await seedMock();
    await setVariable('host', 'openheaders.io');
    const port = await start({ environmentId: null });
    expect(await rpc('compareMock', { environmentId: null })).toEqual({ success: true, mock: 'same', values: 'same' });

    await setVariable('host', 'staging.openheaders.io');
    expect(await rpc('compareMock', { environmentId: null })).toEqual({
      success: true,
      mock: 'same',
      values: 'different',
    });
    expect(await rpc('refreshMockValues', { environmentId: null })).toEqual({ success: true });
    expect((await task(port)).host).toBe('staging.openheaders.io');

    await applyMcpMutation(buildUpdateMockBatch(MOCK, { name: 'Notes v2' }, mintMcpContext(wsId, CTX)), CTX);
    expect(await rpc('compareMock', { environmentId: null })).toEqual({
      success: true,
      mock: 'different',
      values: 'same',
    });
    expect(await rpc('updateMock', { environmentId: null })).toEqual({ success: true });
    expect(await rpc('listRunningMocks')).toMatchObject({ mocks: [{ name: 'Notes v2', port }] });
  });

  it('reads the calls, a call opened and the state from the place, then clears and stops there', async () => {
    await seedMock();
    const port = await start();
    await send(port, 'POST /notes', { headers: { Authorization: 'Bearer abc123' }, body: '{"title":"Call John Doe"}' });
    await send(port, 'GET /tasks/7');

    const all = (await rpc('getMockCalls')) as {
      startedAt: number;
      calls: Array<{ seq: number; status: number; headerNames: string[] }>;
    };
    expect(all.calls.map((row) => [row.seq, row.status])).toEqual([
      [1, 201],
      [2, 200],
    ]);
    // The names of each call's headers cross the wire on its row.
    expect(all.calls.map((row) => row.headerNames.includes('authorization'))).toEqual([true, false]);
    expect(await rpc('getMockCalls', { afterSeq: 1 })).toMatchObject({
      startedAt: all.startedAt,
      calls: [{ seq: 2, method: 'GET', path: '/tasks/7', status: 200 }],
    });
    expect(await rpc('getMockCallDetail', { seq: 1, view: 'raw' })).toMatchObject({
      detail: { bodies: { call: '{"title":"Call John Doe"}', reply: '{"id":"2","title":"Call John Doe"}' } },
    });
    expect(await rpc('getMockCallDetail', { seq: 1 })).toMatchObject({ detail: { row: { seq: 1 }, bodies: null } });
    expect(await rpc('getMockState')).toEqual({
      lists: [
        {
          routeUid: 'list0001',
          rows: [
            { id: '1', title: 'Buy milk' },
            { id: '2', title: 'Call John Doe' },
          ],
        },
      ],
    });

    expect(await rpc('clearMockState')).toEqual({ success: true });
    expect(await rpc('getMockState')).toEqual({
      lists: [{ routeUid: 'list0001', rows: [{ id: '1', title: 'Buy milk' }] }],
    });
    expect(await rpc('stopMock')).toEqual({ success: true });
    await expect(send(port, 'GET /tasks/7')).rejects.toMatchObject({ code: 'ECONNREFUSED' });
    expect(await rpc('listRunningMocks')).toEqual({ mocks: [] });
  });

  it('reads the log’s rows that are no call from the place, whole: started on its port, updated, stopped', async () => {
    await seedMock();
    const port = await start({ environmentId: null });
    await send(port, 'GET /tasks/7');
    expect(await rpc('updateMock', { environmentId: null })).toEqual({ success: true });
    expect(await rpc('stopMock')).toEqual({ success: true });

    expect(await rpc('getMockCalls', { afterSeq: 1 })).toMatchObject({
      calls: [],
      events: [
        { kind: 'started', port, afterSeq: 0 },
        { kind: 'updated', afterSeq: 1 },
        { kind: 'stopped', afterSeq: 1 },
      ],
    });
  });
});

// ── A place that did not take the call ──────────────────────────────

describe('a named place that did not take a call', () => {
  it.each([
    ['a wire that is down', () => (wireUp = false), { reason: 'place-unreachable' }],
    ['a place that did not say it runs mocks', () => (placeRunsMocks = false), { reason: 'no-place' }],
  ])('%s: every write says why, every read answers empty with why beside it', async (_name, arrange, why) => {
    await seedMock();
    arrange();
    for (const type of WRITES) expect(await rpc(type, { port: 0 })).toEqual({ success: false, ...why });
    for (const [type, message, empty] of EMPTY_READS) {
      expect(await rpc(type, message)).toEqual({ ...empty, refused: why });
    }
    expect(frames).toEqual([]);
  });

  it('a host that handed no way out answers a named place as one that runs no mocks', async () => {
    await seedMock();
    const call = { workspaceId: wsId, mockUid: MOCK, executionPlace: { backendId: PLACE } };
    expect(await handleMockRpc('startMock', call, door)).toEqual({ success: false, reason: 'no-place' });
    expect(await handleMockRpc('listRunningMocks', call, door)).toEqual({ mocks: [], refused: { reason: 'no-place' } });
    expect(door.list(wsId)).toEqual([]);
  });

  it('a mock over what the place takes is refused before it leaves, with both sizes', async () => {
    await seedMock();
    maxFrameBytes = 512;

    const answer = (await rpc('startMock', { port: 0 })) as { bytes: number };

    expect(answer).toEqual({ success: false, reason: 'too-large', bytes: expect.any(Number), maxBytes: 512 });
    expect(answer.bytes).toBeGreaterThan(512);
    expect(frames).toEqual([]);
    expect(door.list(wsId)).toEqual([]);
  });

  it('the place’s gate refuses in its own words: a peer who may not, and the device’s switch off', async () => {
    await seedMock();
    const port = await start();
    const operator = peer;

    peer = { userId: 'user-unknown', isLoopback: true };
    expect(await rpc('stopMock')).toEqual({
      success: false,
      reason: 'place-refused',
      error: `permission denied: workspace.write on ${wsId} (no-current-user)`,
    });
    expect(await rpc('getMockState')).toEqual({
      lists: null,
      refused: {
        reason: 'place-refused',
        error: `permission denied: workspace.read on ${wsId} (no-current-user)`,
      },
    });

    peer = operator;
    await hostStorage.set(OH.settingsUser, { 'backend.allowLocalPeerExecute': false });
    expect(await rpc('stopMock')).toEqual({
      success: false,
      reason: 'place-refused',
      error: LOCAL_PEER_EXECUTE_DISABLED_MESSAGE,
    });
    // A read passes no switch.
    expect(await rpc('listRunningMocks')).toMatchObject({ mocks: [{ mockUid: MOCK, port }] });
    expect((await task(port)).id).toBe('7');
  });
});
