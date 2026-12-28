/**
 * The mock route over this host's door, on real sockets at ports the
 * system picks (the mocks plan — one runner, two ways in): a mock read
 * from the engine's own copy of its workspace, its references resolved
 * by the send's resolver in the environment the call names, handed to
 * the door and answered as a fact; the riders, the reads, and what the
 * host's surfaces are told.
 */

import type { MockCallsChangedWire } from '@openheaders/core/bridge';
import { setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import { buildAddMockBatch, buildUpdateMockBatch } from '@openheaders/core/sync-builders/mutations/mock-mutations';
import { buildSetVaultSecretBatch } from '@openheaders/core/sync-builders/mutations/vault-mutations';
import type { Mock } from '@openheaders/core/types';
import { handleMockRpc, isMockRpc } from '@openheaders/oracle/live/mock-route/route';
import { hostStorage, wsKeys } from '@openheaders/oracle/storage';
import { __initSyncServiceForTests, dispose as disposeSyncService } from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { McpToolDefinition } from '../../src/mcp/registry';
import { applyMcpMutation, mintMcpContext } from '../../src/mcp/tools/common';
import { createWriteToolDefinitions } from '../../src/mcp/tools/write-tools';
import { createMockDoor, desktopMockPolicy, type MockDoor } from '../../src/mock';
import { createHostStorageFake } from './_host-storage-fake';
import { makeAnswer, makeListRoute, makeMock, makeRoute, send } from './_mock-fixtures';
import { type AgentsToken, anAgentOfTheOperator } from './_operators-token';

const wsId = 'ws-mocks';
const MOCK = 'mock0001';
let CTX: AgentsToken;

const BODY = '{"host":"{{host}}","stage":"{{env.stage}}","id":"{{call.path.id}}","kept":"{{nothing}}"}';

// ── Harness ─────────────────────────────────────────────────────────

const tools = new Map<string, McpToolDefinition>(createWriteToolDefinitions().map((t) => [t.name, t]));

function tool(name: string, args: Record<string, unknown>): Promise<unknown> {
  const definition = tools.get(name);
  if (!definition) throw new Error(`missing tool ${name}`);
  return definition.handler({ workspaceId: wsId, ...args }, CTX);
}

function notesMock(overrides: Partial<Mock> = {}): Mock {
  return makeMock({
    port: 8141,
    routes: [makeListRoute(), makeRoute({ answers: [makeAnswer({ body: BODY })] })],
    ...overrides,
  });
}

async function seedMock(mock: Mock = notesMock()): Promise<void> {
  await applyMcpMutation(buildAddMockBatch(mock, mintMcpContext(wsId, CTX)), CTX);
}

async function seedSecret(name: string, value: string): Promise<void> {
  const secret = { uid: 'secret01', kind: 'string' as const, name, value };
  await applyMcpMutation(buildSetVaultSecretBatch({ secret }, mintMcpContext(wsId, CTX)), CTX);
}

async function seedStaging(): Promise<string> {
  const created = (await tool('environments_create', {
    name: 'Staging',
    variables: [{ name: 'stage', value: 'staging' }],
  })) as { environment: { uid: string } };
  return created.environment.uid;
}

let door: MockDoor;
let changed = 0;
let ticks: MockCallsChangedWire[] = [];

function rpc(type: string, message: Record<string, unknown> = {}, over: MockDoor | null = door): Promise<unknown> {
  return handleMockRpc(type, { workspaceId: wsId, mockUid: MOCK, ...message }, over);
}

/** Start on a port the system picks; the port it answered. */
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
  __initSyncServiceForTests(wsId);
  changed = 0;
  ticks = [];
  door = createMockDoor({
    policy: desktopMockPolicy,
    onChanged: () => {
      changed += 1;
    },
    onCalls: (tick) => ticks.push(tick),
    tickMs: 5,
  });
});

afterEach(async () => {
  await door.dispose();
  disposeSyncService();
});

// ── The doors ───────────────────────────────────────────────────────

describe('the mock route over the node host’s door', () => {
  it('owns the ten calls and no other', () => {
    for (const type of [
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
    ]) {
      expect(isMockRpc(type)).toBe(true);
    }
    expect(isMockRpc('refreshLiveWorkflowNow')).toBe(false);
    expect(isMockRpc(undefined)).toBe(false);
  });

  it('Start asks the door for the devices on the network where the call asks it, and for this computer alone where it does not', async () => {
    await seedMock();
    await start({ otherDevices: true });
    expect(await rpc('listRunningMocks')).toMatchObject({ mocks: [{ mockUid: MOCK, otherDevices: true }] });
    await start();
    expect(await rpc('listRunningMocks')).toMatchObject({ mocks: [{ mockUid: MOCK, otherDevices: false }] });
    await start({ otherDevices: 'network' });
    expect(await rpc('listRunningMocks')).toMatchObject({ mocks: [{ mockUid: MOCK, otherDevices: false }] });
  });

  it('Start hands the mock of the engine’s own copy with its values, and answers the port and the addresses', async () => {
    await seedMock();
    await tool('variables_set', { name: 'host', value: 'openheaders.io' });
    const staging = await seedStaging();

    const answer = (await rpc('startMock', { port: 0, environmentId: staging })) as {
      success: boolean;
      port: number;
      addresses: string[];
    };

    expect(answer.success).toBe(true);
    expect(answer.port).toBeGreaterThan(0);
    expect(answer.addresses[0]).toBe('127.0.0.1');
    expect(changed).toBe(1);
    expect(await task(answer.port)).toEqual({
      host: 'openheaders.io',
      stage: 'staging',
      id: '7',
      kept: '{{nothing}}',
    });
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

  it('resolves in the environment the call names: a named one, none, or the workspace’s own', async () => {
    await seedMock();
    const staging = await seedStaging();

    const named = await start({ environmentId: staging });
    expect((await task(named)).stage).toBe('staging');

    const none = await start({ environmentId: null });
    expect((await task(none)).stage).toBe('{{env.stage}}');

    const unset = await start();
    expect((await task(unset)).stage).toBe('{{env.stage}}');
    await hostStorage.set(wsKeys(wsId).activeEnvironmentId, staging);
    const own = await start();
    expect((await task(own)).stage).toBe('staging');
  });

  it('Start answers a fact where nothing is handed over or the door refuses', async () => {
    expect(await rpc('startMock', { port: 0 })).toEqual({ success: false, reason: 'no-mock' });
    await seedMock();
    await seedMock(notesMock({ uid: 'mock0002', path: 'mocks/tasks-mock0002', name: 'Tasks', key: 'tasks' }));
    expect(await rpc('startMock', { port: 0, workspaceId: 'ws-elsewhere' })).toEqual({
      success: false,
      reason: 'no-mock',
    });
    expect(await rpc('startMock', { port: 0 }, null)).toEqual({ success: false, reason: 'no-place' });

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
    expect(changed).toBe(1);
  });

  it('hands over the value of the key a mock asks of its callers, and the door holds them to it', async () => {
    await seedMock(notesMock({ callerKey: '{{vault.mockKey}}' }));
    await seedSecret('mockKey', 'open-sesame');
    const port = await start();
    expect((await send(port, 'GET /notes')).status).toBe(401);
    expect((await send(port, 'GET /notes', { headers: { 'X-Api-Key': 'open-sesame' } })).status).toBe(200);
    expect(await rpc('listRunningMocks')).toMatchObject({ mocks: [{ mockUid: MOCK, requiresKey: true }] });
  });

  it('hands no place a mock whose key has no value here: Start, Update and Refresh say so', async () => {
    await seedMock();
    const port = await start();
    const keyed = buildUpdateMockBatch(MOCK, { callerKey: '{{vault.mockKey}}' }, mintMcpContext(wsId, CTX));
    await applyMcpMutation(keyed, CTX);
    const refused = { success: false, reason: 'no-caller-key' };
    expect(await rpc('updateMock')).toEqual(refused);
    expect(await rpc('refreshMockValues')).toEqual(refused);
    expect((await send(port, 'GET /notes')).status).toBe(200);
    await rpc('stopMock');
    expect(await rpc('startMock', { port: 0 })).toEqual(refused);
    expect(await rpc('listRunningMocks')).toEqual({ mocks: [] });
  });

  it('Compare tells the mock and the values apart; Update takes the saved mock, Refresh the values alone', async () => {
    await seedMock();
    await tool('variables_set', { name: 'host', value: 'openheaders.io' });
    const port = await start({ environmentId: null });
    await send(port, 'POST /notes', { body: '{"title":"kept"}' });
    expect(await rpc('compareMock', { environmentId: null })).toEqual({ success: true, mock: 'same', values: 'same' });

    await tool('variables_set', { name: 'host', value: 'staging.openheaders.io' });
    expect(await rpc('compareMock', { environmentId: null })).toEqual({
      success: true,
      mock: 'same',
      values: 'different',
    });
    expect((await task(port)).host).toBe('openheaders.io');

    expect(await rpc('refreshMockValues', { environmentId: null })).toEqual({ success: true });
    expect((await task(port)).host).toBe('staging.openheaders.io');
    expect(await rpc('compareMock', { environmentId: null })).toEqual({ success: true, mock: 'same', values: 'same' });

    await applyMcpMutation(buildUpdateMockBatch(MOCK, { name: 'Notes v2' }, mintMcpContext(wsId, CTX)), CTX);
    expect(await rpc('compareMock', { environmentId: null })).toEqual({
      success: true,
      mock: 'different',
      values: 'same',
    });

    expect(await rpc('updateMock', { environmentId: null })).toEqual({ success: true });
    expect(await rpc('compareMock', { environmentId: null })).toEqual({ success: true, mock: 'same', values: 'same' });
    expect(await rpc('listRunningMocks')).toMatchObject({ mocks: [{ name: 'Notes v2', port }] });
    // The store and the log outlive both.
    expect(JSON.parse((await send(port, 'GET /notes')).body)).toHaveLength(2);
    expect(changed).toBe(3);
  });

  it('a call about a mock that does not run answers so, and one with no door that nothing runs here', async () => {
    await seedMock();
    for (const type of ['updateMock', 'refreshMockValues', 'compareMock', 'clearMockState', 'stopMock']) {
      expect(await rpc(type)).toEqual({ success: false, reason: 'not-running' });
      expect(await rpc(type, {}, null)).toEqual({ success: false, reason: 'no-place' });
    }
    expect(await rpc('listRunningMocks', {}, null)).toEqual({ mocks: [] });
    expect(await rpc('getMockCalls', {}, null)).toEqual({ startedAt: null, calls: [] });
    expect(await rpc('getMockCallDetail', { seq: 1, view: 'raw' }, null)).toEqual({ detail: null });
    expect(await rpc('getMockState', {}, null)).toEqual({ lists: null });
    expect(changed).toBe(0);
  });

  it('a running mock whose saved mock is gone is updated by nothing', async () => {
    await seedMock();
    await start();
    disposeSyncService();
    __initSyncServiceForTests(wsId);

    expect(await rpc('updateMock')).toEqual({ success: false, reason: 'no-mock' });
    expect(await rpc('refreshMockValues')).toEqual({ success: false, reason: 'no-mock' });
    expect(await rpc('compareMock')).toEqual({ success: false, reason: 'no-mock' });
    expect(await rpc('stopMock')).toEqual({ success: true });
  });

  it('reads the calls after a number from the log the start opened, a call masked or raw, and the state', async () => {
    await seedMock();
    const port = await start();
    await send(port, 'POST /notes?tag=home', {
      headers: { Authorization: 'Bearer abc123' },
      body: '{"title":"Call John Doe"}',
    });
    await send(port, 'GET /tasks/7');
    await send(port, 'GET /nowhere');

    const all = (await rpc('getMockCalls')) as {
      startedAt: number;
      calls: Array<{ seq: number; status: number; headerNames: string[] }>;
    };
    expect(all.calls.map((row) => [row.seq, row.status])).toEqual([
      [1, 201],
      [2, 200],
      [3, 404],
    ]);
    expect(all.calls.map((row) => row.headerNames.includes('authorization'))).toEqual([true, false, false]);
    expect(all.calls[0].headerNames).toContain('host');
    const [running] = ((await rpc('listRunningMocks')) as { mocks: Array<{ startedAt: number }> }).mocks;
    expect(all.startedAt).toBe(running.startedAt);
    expect(await rpc('getMockCalls', { afterSeq: 2 })).toMatchObject({
      startedAt: all.startedAt,
      calls: [{ seq: 3, method: 'GET', path: '/nowhere', status: 404, routeUid: null, answerUid: null }],
    });

    const raw = (await rpc('getMockCallDetail', { seq: 1, view: 'raw' })) as {
      detail: { callHeaders: unknown[]; bodies: unknown };
    };
    expect(raw.detail.callHeaders).toContainEqual({ key: 'Authorization', value: 'Bearer abc123' });
    expect(raw.detail.bodies).toEqual({
      call: '{"title":"Call John Doe"}',
      reply: '{"id":"2","title":"Call John Doe"}',
    });
    const masked = (await rpc('getMockCallDetail', { seq: 1, view: 'masked' })) as {
      detail: { callHeaders: unknown[]; bodies: unknown };
    };
    expect(masked.detail.callHeaders).toContainEqual({
      key: 'Authorization',
      value: expect.stringMatching(/^Bearer \[redacted:/),
    });
    expect(masked.detail.bodies).toBeNull();
    // A read that names no view is a masked one.
    expect(await rpc('getMockCallDetail', { seq: 1 })).toEqual(masked);
    expect(await rpc('getMockCallDetail', { seq: 9, view: 'raw' })).toEqual({ detail: null });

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
  });

  it('tells the host’s surfaces of the calls a mock takes, by its latest number', async () => {
    await seedMock();
    const port = await start();
    for (const id of ['1', '2', '3']) await send(port, `GET /tasks/${id}`);

    await vi.waitFor(() => expect(ticks.at(-1)?.latestSeq).toBe(3));
    const [running] = ((await rpc('listRunningMocks')) as { mocks: Array<{ startedAt: number }> }).mocks;
    expect(ticks[0]).toEqual({ workspaceId: wsId, mockUid: MOCK, startedAt: running.startedAt, latestSeq: 1 });
  });

  it('Stop closes the port and keeps the log; the list is by workspace', async () => {
    await seedMock();
    const port = await start();
    await send(port, 'GET /tasks/7');
    expect(await rpc('listRunningMocks', { workspaceId: 'ws-elsewhere' })).toEqual({ mocks: [] });

    expect(await rpc('stopMock')).toEqual({ success: true });

    expect(changed).toBe(2);
    await expect(send(port, 'GET /tasks/7')).rejects.toMatchObject({ code: 'ECONNREFUSED' });
    expect(await rpc('listRunningMocks')).toEqual({ mocks: [] });
    expect(await rpc('getMockState')).toEqual({ lists: null });
    expect(await rpc('getMockCalls')).toMatchObject({ calls: [{ seq: 1, status: 200 }] });
    expect(await rpc('stopMock')).toEqual({ success: false, reason: 'not-running' });
  });

  it('a disposed door stops every mock', async () => {
    await seedMock();
    const port = await start();

    await door.dispose();

    await expect(send(port, 'GET /tasks/7')).rejects.toMatchObject({ code: 'ECONNREFUSED' });
    expect(await rpc('listRunningMocks')).toEqual({ mocks: [] });
  });
});
