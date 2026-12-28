/**
 * An agent's mocks: the list and what runs, a Start from the engine's
 * own copy, a Stop, and the calls a mock took — masked, and as they came
 * where the host's switch for it is on. Handlers run against the real
 * sync service (in-memory persistence) and a real door on sockets at
 * ports the system picks; what each tool asks of its caller is held in
 * `mcp-tool-asks`.
 */

import { setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import { buildAddMockBatch, buildDeleteMockBatch } from '@openheaders/core/sync-builders/mutations/mock-mutations';
import type { Mock } from '@openheaders/core/types';
import { __initSyncServiceForTests, dispose as disposeSyncService } from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type McpToolCallContext, type McpToolDefinition, McpToolInputError } from '../../src/mcp/registry';
import { applyMcpMutation, mintMcpContext } from '../../src/mcp/tools/common';
import { createMockToolDefinitions, type McpMockToolDeps } from '../../src/mcp/tools/mock-tools';
import { createWriteToolDefinitions } from '../../src/mcp/tools/write-tools';
import { createMockDoor, desktopMockPolicy, type MockDoor } from '../../src/mock';
import { createHostStorageFake } from './_host-storage-fake';
import { makeAnswer, makeListRoute, makeMock, makeRoute, send } from './_mock-fixtures';
import { anAgentOfTheOperator } from './_operators-token';

const wsId = 'ws-mcp-mocks';
const MOCK = 'mock0001';
const A_SECRET = 'Bearer abcdef0123456789abcdef0123456789';

let JOHN: McpToolCallContext;
let door: MockDoor;
let unmasked = false;

function toolsOver(deps: Partial<McpMockToolDeps> = {}): Map<string, McpToolDefinition> {
  return new Map(
    [
      ...createWriteToolDefinitions(),
      ...createMockToolDefinitions({ door, unmaskedCalls: () => unmasked, ...deps }),
    ].map((tool) => [tool.name, tool]),
  );
}

function call(
  name: string,
  args: Record<string, unknown> = {},
  options: { over?: Partial<McpMockToolDeps>; as?: McpToolCallContext } = {},
): Promise<unknown> {
  const tool = toolsOver(options.over).get(name);
  if (!tool) throw new Error(`missing tool ${name}`);
  return tool.handler({ workspaceId: wsId, ...args }, options.as ?? JOHN);
}

function notesMock(overrides: Partial<Mock> = {}): Mock {
  return makeMock({
    routes: [makeListRoute(), makeRoute({ answers: [makeAnswer({ name: 'A task', body: '{"host":"{{host}}"}' })] })],
    ...overrides,
  });
}

async function seedMock(mock: Mock = notesMock()): Promise<void> {
  await applyMcpMutation(buildAddMockBatch(mock, mintMcpContext(wsId, JOHN)), JOHN);
}

interface Started {
  started: boolean;
  restarted?: boolean;
  port: number;
  addresses: string[];
  reason?: string;
  message?: string;
}

/** Start on a port the system picks. */
async function start(args: Record<string, unknown> = {}): Promise<Started> {
  const answer = (await call('mocks_start', { uid: MOCK, port: 0, ...args })) as Started;
  if (!answer.started) throw new Error(`not started: ${JSON.stringify(answer)}`);
  return answer;
}

interface Listed {
  runsMocksHere: boolean;
  whyNot?: string;
  mocks: Array<{ uid: string; name: string; saved: boolean; running: Record<string, unknown> | null }>;
}

interface Calls {
  running: boolean;
  startedAt: number | null;
  callsSinceStart: number;
  kept: number;
  matched: number;
  hasMore: boolean;
  rows: Array<Record<string, unknown>>;
  events: Array<{ kind: string }>;
}

beforeEach(async () => {
  setHostLogger({ debug: () => {}, info: () => {}, warn: () => {}, error: () => {} });
  setHostStorage(createHostStorageFake());
  JOHN = await anAgentOfTheOperator();
  __initSyncServiceForTests(wsId);
  unmasked = false;
  door = createMockDoor({ policy: desktopMockPolicy, onChanged: () => {}, onCalls: () => {} });
});

afterEach(async () => {
  await door.dispose();
  disposeSyncService();
});

describe('mocks_list', () => {
  it('lists a saved mock that does not run, then where it runs and the calls it took since it started', async () => {
    await seedMock();
    expect(await call('mocks_list')).toEqual({
      workspaceId: wsId,
      runsMocksHere: true,
      mocks: [
        { uid: MOCK, name: 'Notes', saved: true, port: 8141, routeCount: 2, asksCallerKey: false, running: null },
      ],
    });

    const { port, addresses } = await start();
    await send(port, 'GET /notes');
    await send(port, 'GET /notes');

    const listed = (await call('mocks_list')) as Listed;
    expect(listed.mocks[0].running).toEqual({
      addresses,
      port,
      startedAt: expect.any(Number),
      callsSinceStart: 2,
    });
  });

  it('lists a mock that runs here and is no longer saved, so it can still be stopped', async () => {
    await seedMock();
    const { port } = await start();
    await applyMcpMutation(buildDeleteMockBatch(MOCK, mintMcpContext(wsId, JOHN)), JOHN);

    const listed = (await call('mocks_list')) as Listed;

    expect(listed.mocks).toEqual([
      { uid: MOCK, name: 'Notes', saved: false, running: expect.objectContaining({ port }) },
    ]);
    expect(await call('mocks_stop', { uid: MOCK })).toEqual({
      workspaceId: wsId,
      mock: { uid: MOCK, name: 'Notes' },
      stopped: true,
    });
  });

  it('a host with no door says it runs no mocks, and a server with no address says why', async () => {
    await seedMock();

    const plain = (await call('mocks_list', {}, { over: { door: null } })) as Listed;
    const server = (await call('mocks_list', {}, { over: { door: null, noAddressStated: true } })) as Listed;

    expect(plain).toMatchObject({ runsMocksHere: false, whyNot: 'this host runs no mocks' });
    expect(plain.mocks[0].running).toBeNull();
    expect(server.whyNot).toBe(
      "this server has no address for mocks, so it runs none — its administrator states one in the server's config",
    );
  });
});

describe('mocks_start', () => {
  it('starts the mock of the engine’s own copy with this host’s values, for this computer alone, in its caller’s name', async () => {
    await seedMock();
    await call('variables_set', { name: 'host', value: 'openheaders.io' });

    const answer = await start();

    expect(answer).toEqual({
      workspaceId: wsId,
      mock: { uid: MOCK, name: 'Notes' },
      environmentId: null,
      started: true,
      restarted: false,
      addresses: answer.addresses,
      port: answer.port,
    });
    expect(answer.port).toBeGreaterThan(0);
    expect(JSON.parse((await send(answer.port, 'GET /tasks/7')).body)).toEqual({ host: 'openheaders.io' });
    expect(door.list(wsId)).toMatchObject([{ mockUid: MOCK, otherDevices: false }]);
    expect(door.handedBy(wsId, MOCK)).toBe(JOHN.userId);
  });

  it('a Start of a running mock starts it again and empties its log', async () => {
    await seedMock();
    const first = await start();
    await send(first.port, 'GET /notes');

    const again = await start();

    expect(again.restarted).toBe(true);
    expect((await call('mocks_calls', { uid: MOCK })) as Calls).toMatchObject({ callsSinceStart: 0, rows: [] });
  });

  it('a port another mock holds is refused in words that name it', async () => {
    await seedMock();
    await seedMock(notesMock({ uid: 'mock0002', name: 'Orders', key: 'orders', path: 'mocks/orders-mock0002' }));
    const { port } = await start();

    const refused = (await call('mocks_start', { uid: 'mock0002', port })) as Started;

    expect(refused).toMatchObject({
      started: false,
      reason: 'bind-refused',
      message: `port ${port} is held by the mock 'Notes' — stop it, or pass port to start on another one this once`,
    });
  });

  it('a caller key with no value here starts nothing, and says so', async () => {
    await seedMock(notesMock({ callerKey: '{{vault.mockKey}}' }));

    expect(await call('mocks_start', { uid: MOCK, port: 0 })).toMatchObject({
      started: false,
      reason: 'no-caller-key',
      message: 'the mock asks its callers a key whose secret has no value on this host — every call would be refused',
    });
    expect(door.list(wsId)).toEqual([]);
  });

  it('a host with no door starts nothing, and a server with no address says why', async () => {
    await seedMock();

    expect(await call('mocks_start', { uid: MOCK }, { over: { door: null } })).toMatchObject({
      started: false,
      reason: 'no-place',
      message: 'this host runs no mocks',
    });
    expect(await call('mocks_start', { uid: MOCK }, { over: { door: null, noAddressStated: true } })).toMatchObject({
      started: false,
      reason: 'no-place',
      message:
        "this server has no address for mocks, so it runs none — its administrator states one in the server's config",
    });
  });

  it('a mock the workspace does not hold, and a port that is none, are the caller’s to correct', async () => {
    await seedMock();

    await expect(call('mocks_start', { uid: 'nobody' })).rejects.toBeInstanceOf(McpToolInputError);
    await expect(call('mocks_start', { uid: MOCK, port: 70_000 })).rejects.toThrow(
      "'port' must be a whole number from 0 to 65535 (0 lets the system pick)",
    );
    await expect(call('mocks_start', { uid: MOCK, port: 80.5 })).rejects.toBeInstanceOf(McpToolInputError);
    expect(door.list(wsId)).toEqual([]);
  });
});

describe('mocks_stop', () => {
  it('stops a running mock, and says a mock that does not run here does not', async () => {
    await seedMock();
    const { port } = await start();

    expect(await call('mocks_stop', { uid: MOCK })).toEqual({
      workspaceId: wsId,
      mock: { uid: MOCK, name: 'Notes' },
      stopped: true,
    });
    await expect(send(port, 'GET /notes')).rejects.toThrow();
    expect(await call('mocks_stop', { uid: MOCK })).toEqual({
      workspaceId: wsId,
      mock: { uid: MOCK, name: 'Notes' },
      stopped: false,
      reason: 'not-running',
      message: 'the mock does not run on this host',
    });
  });

  it('a host with no door stops nothing', async () => {
    await seedMock();

    expect(await call('mocks_stop', { uid: MOCK }, { over: { door: null } })).toMatchObject({
      stopped: false,
      reason: 'no-place',
      message: 'this host runs no mocks',
    });
  });
});

describe('mocks_calls', () => {
  it('lists the calls oldest first with the route and the answer they landed on, and never a header value', async () => {
    await seedMock();
    const { port } = await start();
    await send(port, 'GET /tasks/7?tag=home', { headers: { Authorization: A_SECRET } });
    await send(port, 'GET /nowhere');

    const calls = (await call('mocks_calls', { uid: MOCK })) as Calls;

    expect(calls).toMatchObject({
      workspaceId: wsId,
      mock: { uid: MOCK, name: 'Notes' },
      running: true,
      callsSinceStart: 2,
      kept: 2,
      matched: 2,
      hasMore: false,
      events: [{ kind: 'started' }],
    });
    expect(calls.rows).toEqual([
      {
        seq: 1,
        at: expect.any(Number),
        method: 'GET',
        path: '/tasks/7',
        status: 200,
        routeUid: 'route001',
        answerUid: 'answer01',
        route: 'GET /tasks/:id',
        answer: 'A task',
        headerNames: expect.arrayContaining(['authorization', 'host']),
      },
      {
        seq: 2,
        at: expect.any(Number),
        method: 'GET',
        path: '/nowhere',
        status: 404,
        routeUid: null,
        answerUid: null,
        headerNames: expect.any(Array),
      },
    ]);
    expect(JSON.stringify(calls)).not.toContain('abcdef0123456789');
  });

  it('filters and pages on the host, and counts what it leaves', async () => {
    await seedMock();
    const { port } = await start();
    await send(port, 'GET /notes');
    await send(port, 'POST /notes', {
      headers: { 'Content-Type': 'application/json' },
      body: '{"title":"Call John Doe"}',
    });
    await send(port, 'GET /nowhere');
    await send(port, 'GET /tasks/7');

    const seqs = async (args: Record<string, unknown>): Promise<unknown[]> =>
      ((await call('mocks_calls', { uid: MOCK, ...args })) as Calls).rows.map((row) => row.seq);

    expect(await seqs({ method: 'post' })).toEqual([2]);
    expect(await seqs({ statusClass: '4xx' })).toEqual([3]);
    expect(await seqs({ pathContains: '/notes' })).toEqual([1, 2]);
    expect(await seqs({ afterSeq: 2 })).toEqual([3, 4]);
    expect((await call('mocks_calls', { uid: MOCK, limit: 1, offset: 1 })) as Calls).toMatchObject({
      callsSinceStart: 4,
      kept: 4,
      matched: 4,
      hasMore: true,
      rows: [{ seq: 2 }],
    });
    await expect(call('mocks_calls', { uid: MOCK, statusClass: 'error' })).rejects.toBeInstanceOf(McpToolInputError);
  });

  it('reads the log of a stopped mock, with the row that says it stopped', async () => {
    await seedMock();
    const { port } = await start();
    await send(port, 'GET /notes');
    await call('mocks_stop', { uid: MOCK });

    const calls = (await call('mocks_calls', { uid: MOCK })) as Calls;

    expect(calls.running).toBe(false);
    expect(calls.rows).toHaveLength(1);
    expect(calls.events.map((event) => event.kind)).toEqual(['started', 'stopped']);
  });

  it('a mock that never ran, and a host with no door, answer an empty log', async () => {
    await seedMock();
    const empty = { running: false, startedAt: null, callsSinceStart: 0, kept: 0, matched: 0, rows: [], events: [] };

    expect(await call('mocks_calls', { uid: MOCK })).toMatchObject(empty);
    expect(await call('mocks_calls', { uid: MOCK }, { over: { door: null } })).toMatchObject(empty);
  });
});

describe('mocks_call_get', () => {
  let rawReads = 0;
  let watched: McpToolCallContext;

  beforeEach(async () => {
    rawReads = 0;
    watched = {
      ...JOHN,
      markRawRead: () => {
        rawReads += 1;
      },
    };
    await seedMock();
    const { port } = await start();
    await send(port, 'POST /notes?tag=home', {
      headers: { Authorization: A_SECRET, 'Content-Type': 'application/json' },
      body: '{"title":"Call John Doe"}',
    });
  });

  it('opens a call masked: its secrets as markers, no bodies, and no raw read reported', async () => {
    const opened = (await call('mocks_call_get', { uid: MOCK, seq: 1 }, { as: watched })) as {
      projection: string;
      call: Record<string, unknown>;
      query: Array<{ key: string; value: string }>;
      callHeaders: Array<{ key: string; value: string }>;
      bodiesUnavailable?: string;
    };

    expect(opened.projection).toBe('masked');
    expect(opened.call).toMatchObject({ seq: 1, method: 'POST', path: '/notes', route: 'list /notes' });
    expect(opened.query).toEqual([{ key: 'tag', value: 'home' }]);
    expect(opened.callHeaders.find((header) => header.key.toLowerCase() === 'authorization')?.value).toContain(
      '[redacted:',
    );
    expect(opened.bodiesUnavailable).toBe('a masked read carries no bodies');
    expect(opened).not.toHaveProperty('bodies');
    expect(JSON.stringify(opened)).not.toContain('abcdef0123456789');
    expect(JSON.stringify(opened)).not.toContain('Call John Doe');
    expect(rawReads).toBe(0);
  });

  it('refuses an unmasked read while the host’s switch is off, naming the switch', async () => {
    await expect(call('mocks_call_get', { uid: MOCK, seq: 1, unmasked: true }, { as: watched })).rejects.toThrow(
      'unmasked reads of mock calls are off on this host',
    );
    expect(rawReads).toBe(0);
  });

  it('opens a call as it came where the switch is on, and reports the raw read', async () => {
    unmasked = true;

    const opened = (await call('mocks_call_get', { uid: MOCK, seq: 1, unmasked: true }, { as: watched })) as {
      projection: string;
      callHeaders: Array<{ key: string; value: string }>;
      bodies: { call: { content: string; truncated: boolean }; reply: { content: string; truncated: boolean } };
    };

    expect(opened.projection).toBe('unmasked');
    expect(opened.callHeaders.find((header) => header.key.toLowerCase() === 'authorization')?.value).toBe(A_SECRET);
    expect(opened.bodies.call).toEqual({ content: '{"title":"Call John Doe"}', truncated: false });
    expect(opened.bodies.reply.content).toContain('Call John Doe');
    expect(rawReads).toBe(1);
  });

  it('the switch alone unmasks nothing: a call that does not ask reads masked', async () => {
    unmasked = true;

    const opened = (await call('mocks_call_get', { uid: MOCK, seq: 1 }, { as: watched })) as { projection: string };

    expect(opened.projection).toBe('masked');
    expect(rawReads).toBe(0);
  });

  it('a number the log does not hold, and a number that is none, are the caller’s to correct', async () => {
    await expect(call('mocks_call_get', { uid: MOCK, seq: 9 })).rejects.toThrow(
      `no call number 9 in the log of mock '${MOCK}'`,
    );
    await expect(call('mocks_call_get', { uid: MOCK, seq: 0 })).rejects.toBeInstanceOf(McpToolInputError);
    await expect(call('mocks_call_get', { uid: MOCK })).rejects.toBeInstanceOf(McpToolInputError);
  });
});

describe('the families the mock tools stand in', () => {
  it('the list is read, a Start and a Stop are executed, the calls are observed', () => {
    const families = new Map(
      createMockToolDefinitions({ door: null, unmaskedCalls: () => false }).map((tool) => [tool.name, tool.tier]),
    );

    expect([...families]).toEqual([
      ['mocks_list', 'read'],
      ['mocks_start', 'execute'],
      ['mocks_stop', 'execute'],
      ['mocks_calls', 'observe'],
      ['mocks_call_get', 'observe'],
    ]);
  });
});
