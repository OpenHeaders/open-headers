/**
 * The DELEGATED mock plane's laws, over this host's real door at ports
 * the system picks: a frame that starts, changes or stops a mock passes
 * the egress opt-in, a read does not; every frame names its workspace;
 * `workspace.write` to write and to open a call raw, `workspace.read`
 * to read, each decision audited; a handed mock that fails the schema
 * reaches no door; the ten frames answer the door's facts; a mock has
 * no owner; and what the place tells its peers.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  settings: {} as Record<string, unknown>,
  denied: new Set<string>(),
  resolveSnapshot: vi.fn(async (userId: string) => ({ userId })),
  hasCapability: vi.fn((snapshot: { userId: string }, _capability: string, _ctx?: unknown) =>
    h.denied.has(snapshot.userId) ? { allow: false, reason: 'no-workspace-role-assignment' } : { allow: true },
  ),
  hasAct: vi.fn((snapshot: { userId: string }, _act: string, _ctx?: unknown) =>
    h.denied.has(snapshot.userId) ? { allow: false, reason: 'no-workspace-role-assignment' } : { allow: true },
  ),
  audits: [] as Record<string, unknown>[],
}));

vi.mock('@openheaders/core/identity', () => ({
  resolveDaemonPeerIdentitySnapshot: (userId: string) => h.resolveSnapshot(userId),
  hasCapability: (snapshot: { userId: string }, capability: string, ctx?: unknown) =>
    h.hasCapability(snapshot, capability, ctx),
  hasAct: (snapshot: { userId: string }, act: string, ctx?: unknown) => h.hasAct(snapshot, act, ctx),
  emitAuditEntry: (entry: Record<string, unknown>) => {
    h.audits.push(entry);
  },
}));
vi.mock('@openheaders/core/storage', () => ({
  hostStorage: { get: async () => h.settings },
  OH: { settingsUser: 'oh.settingsUser' },
}));

import type { MockCallsChangedWire } from '@openheaders/core/bridge';
import { setHostLogger } from '@openheaders/core/logger';
import {
  DELEGATE_MOCK_CALL_DETAIL_CHANNEL,
  DELEGATE_MOCK_CALLS_CHANNEL,
  DELEGATE_MOCK_CLEAR_CHANNEL,
  DELEGATE_MOCK_COMPARE_CHANNEL,
  DELEGATE_MOCK_LIST_CHANNEL,
  DELEGATE_MOCK_REFRESH_CHANNEL,
  DELEGATE_MOCK_START_CHANNEL,
  DELEGATE_MOCK_STATE_CHANNEL,
  DELEGATE_MOCK_STOP_CHANNEL,
  DELEGATE_MOCK_UPDATE_CHANNEL,
  DELEGATED_MOCK_CALLS_CHANGED_FRAME,
  DELEGATED_MOCK_WORKSPACE_REQUIRED_MESSAGE,
  DELEGATED_MOCKS_CHANGED_FRAME,
  LOCAL_PEER_EXECUTE_DISABLED_MESSAGE,
  REMOTE_PEER_EXECUTE_DISABLED_MESSAGE,
} from '@openheaders/core/protocol';
import type { Mock } from '@openheaders/core/types';
import { createDelegatedMocksRpc, createMockPeerTeller } from '../../../src/daemon/delegated-mocks-rpc';
import type {
  OracleWsServer,
  PeerSummary,
  WsPeerRpcContext,
  WsPeerRpcHooks,
} from '../../../src/host-runtime/ws-server';
import {
  createMockDoor,
  createMockPathLetters,
  createServedMockListener,
  createServerMockPolicy,
  type MockDoor,
} from '../../../src/mock';
import { localPolicy, makeAnswer, makeListRoute, makeMock, makeRoute, send, WORKSPACE } from '../_mock-fixtures';

const PEER: WsPeerRpcContext = { userId: 'user-1' };
const LOOPBACK_PEER: WsPeerRpcContext = { userId: 'user-1', isLoopback: true };
const OTHER_PEER: WsPeerRpcContext = { userId: 'user-2', isLoopback: true };

const MOCK = 'mock0001';
const BODY = '{"host":"{{host}}","id":"{{call.path.id}}"}';
const VALUES = { host: 'api.openheaders.io' };

function notesMock(overrides: Partial<Mock> = {}): Mock {
  return makeMock({ routes: [makeListRoute(), makeRoute({ answers: [makeAnswer({ body: BODY })] })], ...overrides });
}

const target = { workspaceId: WORKSPACE, mockUid: MOCK };

function handed(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { workspaceId: WORKSPACE, mock: notesMock(), values: VALUES, ...overrides };
}

const WRITES: Array<[string, Record<string, unknown>]> = [
  [DELEGATE_MOCK_START_CHANNEL, { ...handed(), port: 0 }],
  [DELEGATE_MOCK_UPDATE_CHANNEL, handed()],
  [DELEGATE_MOCK_REFRESH_CHANNEL, { ...target, values: VALUES }],
  [DELEGATE_MOCK_COMPARE_CHANNEL, handed()],
  [DELEGATE_MOCK_CLEAR_CHANNEL, target],
  [DELEGATE_MOCK_STOP_CHANNEL, target],
];

const READS: Array<[string, Record<string, unknown>]> = [
  [DELEGATE_MOCK_LIST_CHANNEL, { workspaceId: WORKSPACE }],
  [DELEGATE_MOCK_CALLS_CHANNEL, target],
  [DELEGATE_MOCK_CALL_DETAIL_CHANNEL, { ...target, seq: 1, view: 'masked' }],
  [DELEGATE_MOCK_STATE_CHANNEL, target],
];

let door: MockDoor;
let rpc: WsPeerRpcHooks;

function call(type: string, message: Record<string, unknown>, peer = LOOPBACK_PEER): Promise<unknown> {
  return rpc.dispatch({ type, ...message }, peer);
}

/** Start on a port the system picks; the port it answered. */
async function start(overrides: Record<string, unknown> = {}, peer = LOOPBACK_PEER): Promise<number> {
  const answer = (await call(DELEGATE_MOCK_START_CHANNEL, { ...handed(overrides), port: 0 }, peer)) as {
    success: boolean;
    port?: number;
  };
  if (!answer.success || answer.port === undefined) throw new Error(`not started: ${JSON.stringify(answer)}`);
  return answer.port;
}

async function task(port: number): Promise<Record<string, string>> {
  return JSON.parse((await send(port, 'GET /tasks/7')).body);
}

beforeEach(() => {
  vi.clearAllMocks();
  setHostLogger({ debug: () => {}, info: () => {}, warn: () => {}, error: () => {} });
  h.settings = { 'backend.allowRemotePeerExecute': true };
  h.denied = new Set();
  h.audits = [];
  door = createMockDoor({ policy: localPolicy, onChanged: () => {}, onCalls: () => {}, tickMs: 5 });
  rpc = createDelegatedMocksRpc({ door });
});

afterEach(async () => {
  await door.dispose();
});

describe('createDelegatedMocksRpc — ownership', () => {
  it('owns the ten delegated mock frames and no other', () => {
    for (const [type] of [...WRITES, ...READS]) expect(rpc.owns(type)).toBe(true);
    expect(rpc.owns('startMock')).toBe(false);
    expect(rpc.owns('listRunningMocks')).toBe(false);
    expect(rpc.owns('delegateRequest')).toBe(false);
  });
});

describe('createDelegatedMocksRpc — the gate', () => {
  it.each(WRITES)('%s is refused off the remote opt-in — no identity resolution, no audit', async (type, message) => {
    h.settings = {};
    await expect(call(type, message, PEER)).rejects.toThrow(REMOTE_PEER_EXECUTE_DISABLED_MESSAGE);
    expect(h.resolveSnapshot).not.toHaveBeenCalled();
    expect(h.audits).toHaveLength(0);
    expect(door.list(WORKSPACE)).toEqual([]);
  });

  it('refuses a loopback peer’s Start with the LOCAL message when that opt-in is off', async () => {
    h.settings = { 'backend.allowLocalPeerExecute': false };
    await expect(call(DELEGATE_MOCK_START_CHANNEL, { ...handed(), port: 0 })).rejects.toThrow(
      LOCAL_PEER_EXECUTE_DISABLED_MESSAGE,
    );
    expect(door.list(WORKSPACE)).toEqual([]);
  });

  it.each(READS)('%s rides its capability alone — the opt-in off does not refuse a read', async (type, message) => {
    h.settings = { 'backend.allowLocalPeerExecute': false };
    await expect(call(type, message, PEER)).resolves.toBeDefined();
    await expect(call(type, message)).resolves.toBeDefined();
  });

  it.each([...WRITES, ...READS])('%s must name its workspace', async (type, message) => {
    await expect(call(type, { ...message, workspaceId: undefined })).rejects.toThrow(
      DELEGATED_MOCK_WORKSPACE_REQUIRED_MESSAGE,
    );
    await expect(call(type, { ...message, workspaceId: '' })).rejects.toThrow(
      DELEGATED_MOCK_WORKSPACE_REQUIRED_MESSAGE,
    );
    expect(h.resolveSnapshot).not.toHaveBeenCalled();
    expect(h.audits).toHaveLength(0);
  });

  it.each(WRITES)('%s is gated on workspace.write as the peer, audited', async (type, message) => {
    await call(type, message);
    expect(h.resolveSnapshot).toHaveBeenCalledWith('user-1');
    expect(h.hasAct).toHaveBeenCalledWith({ userId: 'user-1' }, 'mock:run', { workspaceId: WORKSPACE });
    expect(h.audits).toEqual([
      {
        actorUserId: 'user-1',
        capability: 'workspace.write',
        act: 'mock:run',
        workspaceId: WORKSPACE,
        decision: { allow: true },
      },
    ]);
  });

  it.each(READS)('%s is gated on workspace.read as the peer, audited', async (type, message) => {
    await call(type, message);
    expect(h.hasAct).toHaveBeenCalledWith({ userId: 'user-1' }, 'workspace:read', { workspaceId: WORKSPACE });
    expect(h.audits).toEqual([
      {
        actorUserId: 'user-1',
        capability: 'workspace.read',
        act: 'workspace:read',
        workspaceId: WORKSPACE,
        decision: { allow: true },
      },
    ]);
  });

  it('a call opened raw needs the tier that may start the mock', async () => {
    await call(DELEGATE_MOCK_CALL_DETAIL_CHANNEL, { ...target, seq: 1, view: 'raw' });
    expect(h.hasAct).toHaveBeenCalledWith({ userId: 'user-1' }, 'mock:calls', { workspaceId: WORKSPACE });
    expect(h.audits).toEqual([
      {
        actorUserId: 'user-1',
        capability: 'workspace.write',
        act: 'mock:calls',
        workspaceId: WORKSPACE,
        decision: { allow: true },
      },
    ]);
  });

  it('denies without reaching the door, the decision audited', async () => {
    h.denied.add('user-1');
    await expect(call(DELEGATE_MOCK_START_CHANNEL, { ...handed(), port: 0 })).rejects.toThrow(
      `permission denied: workspace.write on ${WORKSPACE} (no-workspace-role-assignment)`,
    );
    await expect(call(DELEGATE_MOCK_LIST_CHANNEL, { workspaceId: WORKSPACE })).rejects.toThrow(
      `permission denied: workspace.read on ${WORKSPACE} (no-workspace-role-assignment)`,
    );
    expect(h.audits).toHaveLength(2);
    expect(door.list(WORKSPACE)).toEqual([]);
  });
});

describe('createDelegatedMocksRpc — the handed mock', () => {
  it('refuses a mock the schema refuses, past the gate, and starts nothing', async () => {
    const mock = { ...notesMock(), port: 80 };
    await expect(call(DELEGATE_MOCK_START_CHANNEL, { ...handed({ mock }), port: 0 })).rejects.toThrow(
      /^Malformed delegated mock frame at mock\.port: /,
    );
    expect(h.audits).toHaveLength(1);
    expect(door.list(WORKSPACE)).toEqual([]);
  });

  it('refuses values that are not text and leaves the running mock as it was', async () => {
    const port = await start();
    await expect(call(DELEGATE_MOCK_REFRESH_CHANNEL, { ...target, values: { host: 8141 } })).rejects.toThrow(
      /^Malformed delegated mock frame at values\.host: /,
    );
    expect(await task(port)).toEqual({ host: 'api.openheaders.io', id: '7' });
  });
});

describe('createDelegatedMocksRpc — over the door', () => {
  it('starts the handed mock and answers a call with the handed values', async () => {
    const answer = (await call(DELEGATE_MOCK_START_CHANNEL, { ...handed(), port: 0 })) as {
      success: boolean;
      port: number;
      addresses: string[];
    };
    expect(answer.success).toBe(true);
    expect(answer.addresses.length).toBeGreaterThan(0);
    expect(await task(answer.port)).toEqual({ host: 'api.openheaders.io', id: '7' });
  });

  it('answers the door’s refusal as it stands when the port is held', async () => {
    const port = await start();
    const second = await call(DELEGATE_MOCK_START_CHANNEL, {
      ...handed({ mock: notesMock({ uid: 'mock0002', name: 'Tasks', key: 'tasks' }) }),
      port,
    });
    expect(second).toMatchObject({
      success: false,
      reason: 'bind-refused',
      refusal: { reason: 'port-in-use', port, heldBy: { workspaceId: WORKSPACE, mockUid: MOCK, name: 'Notes' } },
    });
  });

  it('lists the workspace’s running mocks and none of another workspace', async () => {
    const port = await start();
    expect(await call(DELEGATE_MOCK_LIST_CHANNEL, { workspaceId: WORKSPACE })).toMatchObject({
      mocks: [{ workspaceId: WORKSPACE, mockUid: MOCK, name: 'Notes', port }],
    });
    expect(await call(DELEGATE_MOCK_LIST_CHANNEL, { workspaceId: 'workspace-2' })).toEqual({ mocks: [] });
  });

  it('reads the calls after a number, a call masked or raw, and the store', async () => {
    const port = await start();
    await task(port);
    await send(port, 'GET /tasks/8');

    const all = (await call(DELEGATE_MOCK_CALLS_CHANNEL, target)) as { startedAt: number; calls: { seq: number }[] };
    expect(all.calls.map((row) => row.seq)).toEqual([1, 2]);
    expect(typeof all.startedAt).toBe('number');
    const later = (await call(DELEGATE_MOCK_CALLS_CHANNEL, { ...target, afterSeq: 1 })) as typeof all;
    expect(later.calls.map((row) => row.seq)).toEqual([2]);

    const masked = (await call(DELEGATE_MOCK_CALL_DETAIL_CHANNEL, { ...target, seq: 1, view: 'masked' })) as {
      detail: { row: { path: string }; bodies: unknown };
    };
    expect(masked.detail.row.path).toBe('/tasks/7');
    expect(masked.detail.bodies).toBeNull();
    const raw = (await call(DELEGATE_MOCK_CALL_DETAIL_CHANNEL, { ...target, seq: 1, view: 'raw' })) as {
      detail: { bodies: { reply: string } };
    };
    expect(JSON.parse(raw.detail.bodies.reply)).toEqual({ host: 'api.openheaders.io', id: '7' });

    expect(await call(DELEGATE_MOCK_STATE_CHANNEL, target)).toEqual({
      lists: [{ routeUid: 'list0001', rows: [{ id: '1', title: 'Buy milk' }] }],
    });
  });

  it('refreshes the values alone, updates the mock whole and compares both', async () => {
    const port = await start();
    expect(await call(DELEGATE_MOCK_COMPARE_CHANNEL, handed())).toEqual({
      success: true,
      mock: 'same',
      values: 'same',
    });

    const fresh = { host: 'staging.openheaders.io' };
    expect(await call(DELEGATE_MOCK_COMPARE_CHANNEL, handed({ values: fresh }))).toEqual({
      success: true,
      mock: 'same',
      values: 'different',
    });
    expect(await call(DELEGATE_MOCK_REFRESH_CHANNEL, { ...target, values: fresh })).toEqual({ success: true });
    expect(await task(port)).toEqual({ host: 'staging.openheaders.io', id: '7' });

    const edited = notesMock({
      routes: [makeListRoute(), makeRoute({ answers: [makeAnswer({ body: '{"at":"{{host}}"}' })] })],
    });
    expect(await call(DELEGATE_MOCK_COMPARE_CHANNEL, handed({ mock: edited, values: fresh }))).toEqual({
      success: true,
      mock: 'different',
      values: 'same',
    });
    expect(await call(DELEGATE_MOCK_UPDATE_CHANNEL, handed({ mock: edited, values: fresh }))).toEqual({
      success: true,
    });
    expect(await task(port)).toEqual({ at: 'staging.openheaders.io' });
  });

  it('clears the store to its seed rows and stops the mock', async () => {
    const port = await start();
    await send(port, 'POST /notes', {
      headers: { 'Content-Type': 'application/json' },
      body: '{"title":"Call John Doe"}',
    });
    const grown = (await call(DELEGATE_MOCK_STATE_CHANNEL, target)) as { lists: { rows: unknown[] }[] };
    expect(grown.lists[0].rows).toHaveLength(2);

    expect(await call(DELEGATE_MOCK_CLEAR_CHANNEL, target)).toEqual({ success: true });
    const seeded = (await call(DELEGATE_MOCK_STATE_CHANNEL, target)) as typeof grown;
    expect(seeded.lists[0].rows).toHaveLength(1);

    expect(await call(DELEGATE_MOCK_STOP_CHANNEL, target)).toEqual({ success: true });
    expect(await call(DELEGATE_MOCK_LIST_CHANNEL, { workspaceId: WORKSPACE })).toEqual({ mocks: [] });
    expect(await call(DELEGATE_MOCK_STATE_CHANNEL, target)).toEqual({ lists: null });
  });

  it.each([
    [DELEGATE_MOCK_UPDATE_CHANNEL, handed()],
    [DELEGATE_MOCK_REFRESH_CHANNEL, { ...target, values: VALUES }],
    [DELEGATE_MOCK_COMPARE_CHANNEL, handed()],
    [DELEGATE_MOCK_CLEAR_CHANNEL, target],
    [DELEGATE_MOCK_STOP_CHANNEL, target],
  ])('%s answers not-running for a mock that does not run', async (type, message) => {
    expect(await call(type, message)).toEqual({ success: false, reason: 'not-running' });
  });

  it('a mock has no owner: another peer the gate admits reads it, updates it and stops it', async () => {
    const port = await start();
    expect(await call(DELEGATE_MOCK_LIST_CHANNEL, { workspaceId: WORKSPACE }, OTHER_PEER)).toMatchObject({
      mocks: [{ mockUid: MOCK, port }],
    });
    expect(
      await call(DELEGATE_MOCK_REFRESH_CHANNEL, { ...target, values: { host: 'openheaders.io' } }, OTHER_PEER),
    ).toEqual({
      success: true,
    });
    expect(await task(port)).toEqual({ host: 'openheaders.io', id: '7' });
    expect(await call(DELEGATE_MOCK_STOP_CHANNEL, target, OTHER_PEER)).toEqual({ success: true });
  });

  it('hands the door a Start’s ask for the devices on the network, and the row says how the mock was started', async () => {
    await start();
    expect(await call(DELEGATE_MOCK_LIST_CHANNEL, { workspaceId: WORKSPACE })).toMatchObject({
      mocks: [{ mockUid: MOCK, otherDevices: false }],
    });
    await call(DELEGATE_MOCK_START_CHANNEL, { ...handed(), port: 0, otherDevices: true });
    expect(await call(DELEGATE_MOCK_LIST_CHANNEL, { workspaceId: WORKSPACE })).toMatchObject({
      mocks: [{ mockUid: MOCK, otherDevices: true }],
    });
    await expect(call(DELEGATE_MOCK_START_CHANNEL, { ...handed(), port: 0, otherDevices: 'network' })).rejects.toThrow(
      /^Malformed delegated mock frame at otherDevices: /,
    );
  });

  it('keeps whose values a mock answers with as a fact: the last to start it, update it or refresh them, and no one once it stops', async () => {
    expect(door.handedBy(WORKSPACE, MOCK)).toBeNull();
    await start();
    expect(door.handedBy(WORKSPACE, MOCK)).toBe('user-1');
    await call(DELEGATE_MOCK_UPDATE_CHANNEL, handed(), OTHER_PEER);
    expect(door.handedBy(WORKSPACE, MOCK)).toBe('user-2');
    await call(DELEGATE_MOCK_REFRESH_CHANNEL, { ...target, values: VALUES });
    expect(door.handedBy(WORKSPACE, MOCK)).toBe('user-1');
    await call(DELEGATE_MOCK_START_CHANNEL, { ...handed(), port: 0 }, OTHER_PEER);
    expect(door.handedBy(WORKSPACE, MOCK)).toBe('user-2');
    // What hands the mock nothing leaves it whose it was.
    await call(DELEGATE_MOCK_COMPARE_CHANNEL, handed());
    await call(DELEGATE_MOCK_CLEAR_CHANNEL, target);
    expect(door.handedBy(WORKSPACE, MOCK)).toBe('user-2');
    await call(DELEGATE_MOCK_STOP_CHANNEL, target);
    expect(door.handedBy(WORKSPACE, MOCK)).toBeNull();
  });

  it('says nothing of whose values a mock answers with where the host names no person', async () => {
    await start();
    const listed = (await call(DELEGATE_MOCK_LIST_CHANNEL, { workspaceId: WORKSPACE })) as { mocks: object[] };
    expect(listed.mocks[0]).not.toHaveProperty('valuesBy');
  });

  describe('on a host that names its people', () => {
    const NAMES: Record<string, string> = { 'user-1': 'John Doe', 'user-2': 'Jane Doe' };
    const memberName = vi.fn(async (_workspaceId: string, userId: string) => NAMES[userId] ?? null);
    const valuesByFor = async (peer: WsPeerRpcContext): Promise<unknown> => {
      const listed = (await call(DELEGATE_MOCK_LIST_CHANNEL, { workspaceId: WORKSPACE }, peer)) as {
        mocks: { valuesBy?: unknown }[];
      };
      return listed.mocks[0].valuesBy;
    };

    beforeEach(() => {
      rpc = createDelegatedMocksRpc({ door, memberName });
    });

    it('a running row says whose values the mock answers with: “you” to that person, the name to anyone else', async () => {
      await start();
      expect(await valuesByFor(LOOPBACK_PEER)).toEqual({ you: true });
      expect(await valuesByFor(OTHER_PEER)).toEqual({ you: false, name: 'John Doe' });
      expect(memberName).toHaveBeenCalledWith(WORKSPACE, 'user-1');
    });

    it('follows an Update and a Refresh: the mock is then the other person’s', async () => {
      await start();
      await call(DELEGATE_MOCK_UPDATE_CHANNEL, handed(), OTHER_PEER);
      expect(await valuesByFor(OTHER_PEER)).toEqual({ you: true });
      expect(await valuesByFor(LOOPBACK_PEER)).toEqual({ you: false, name: 'Jane Doe' });

      await call(DELEGATE_MOCK_REFRESH_CHANNEL, { ...target, values: VALUES });
      expect(await valuesByFor(LOOPBACK_PEER)).toEqual({ you: true });
    });

    it('names no one who is no member now: someone else, with no name', async () => {
      await start({}, { userId: 'user-gone', isLoopback: true });
      expect(await valuesByFor(LOOPBACK_PEER)).toEqual({ you: false });
    });

    it('reads one person’s name once for a list of several mocks', async () => {
      await start();
      await call(DELEGATE_MOCK_START_CHANNEL, {
        ...handed({ mock: notesMock({ uid: 'mock0002', name: 'Tasks', key: 'tasks' }) }),
        port: 0,
      });
      memberName.mockClear();
      const listed = (await call(DELEGATE_MOCK_LIST_CHANNEL, { workspaceId: WORKSPACE }, OTHER_PEER)) as {
        mocks: { valuesBy?: unknown }[];
      };
      expect(listed.mocks.map((each) => each.valuesBy)).toEqual([
        { you: false, name: 'John Doe' },
        { you: false, name: 'John Doe' },
      ]);
      expect(memberName).toHaveBeenCalledTimes(1);
    });
  });

  it('answers a mock’s whole address where the door gives it one, on Start and in the list', async () => {
    await door.dispose();
    const address = 'https://mocks.openheaders.io';
    door = createMockDoor({
      policy: createServerMockPolicy(address),
      listen: (runner) =>
        createServedMockListener({
          runner,
          address,
          host: '127.0.0.1',
          port: 0,
          lettersOf: createMockPathLetters(Buffer.alloc(32, 7)),
          peerOf: () => '203.0.113.7',
        }),
      onChanged: () => {},
      onCalls: () => {},
    });
    rpc = createDelegatedMocksRpc({ door });
    const whole = expect.stringMatching(/^https:\/\/mocks\.openheaders\.io\/notes-[a-z0-9]{8}$/);
    expect(await call(DELEGATE_MOCK_START_CHANNEL, handed())).toEqual({
      success: true,
      port: 443,
      addresses: ['mocks.openheaders.io'],
      address: whole,
    });
    expect(await call(DELEGATE_MOCK_LIST_CHANNEL, { workspaceId: WORKSPACE })).toMatchObject({
      mocks: [{ mockUid: MOCK, address: whole }],
    });
  });
});

describe('createMockPeerTeller', () => {
  const TICK: MockCallsChangedWire = {
    workspaceId: WORKSPACE,
    mockUid: MOCK,
    startedAt: 1_780_000_000_000,
    latestSeq: 4,
  };

  function peer(userId: string): PeerSummary {
    return {
      peerId: `peer-${userId}`,
      role: 'extension',
      agent: '@openheaders/extension@test',
      workspaceId: WORKSPACE,
      nodeId: `node-${userId}`,
      installId: null,
      tokenId: `token-${userId}`,
      userId,
      isLoopback: true,
    };
  }

  function fakeServer(peers: PeerSummary[]) {
    const broadcasts: Array<{ type: string; payload: unknown }> = [];
    const frames: Array<{ frame: Record<string, unknown>; to: string[] }> = [];
    const server = {
      broadcast: (type: string, payload: unknown) => {
        broadcasts.push({ type, payload });
      },
      broadcastFrame: (frame: Record<string, unknown>, opts?: { filterPeer?: (p: PeerSummary) => boolean }) => {
        frames.push({ frame, to: peers.filter((p) => opts?.filterPeer?.(p) ?? true).map((p) => p.peerId) });
      },
      listConnectedPeers: () => peers,
    } as unknown as OracleWsServer;
    return { server, broadcasts, frames };
  }

  it('tells every peer that what runs changed, carrying nothing', () => {
    const { server, broadcasts } = fakeServer([peer('user-1')]);
    createMockPeerTeller(() => server).changed();
    expect(broadcasts).toEqual([{ type: DELEGATED_MOCKS_CHANGED_FRAME, payload: {} }]);
  });

  it('tells a mock’s calls only to the peers that may read its workspace', async () => {
    h.denied.add('user-2');
    const { server, frames } = fakeServer([peer('user-1'), peer('user-2')]);
    createMockPeerTeller(() => server).calls(TICK);
    await vi.waitFor(() => expect(frames).toHaveLength(1));
    expect(frames[0]).toEqual({
      frame: { type: DELEGATED_MOCK_CALLS_CHANGED_FRAME, payload: TICK },
      to: ['peer-user-1'],
    });
    expect(h.hasAct).toHaveBeenCalledWith({ userId: 'user-2' }, 'workspace:read', { workspaceId: WORKSPACE });
  });

  it('tells nothing while no server is bound', async () => {
    const teller = createMockPeerTeller(() => null);
    teller.changed();
    teller.calls(TICK);
    await Promise.resolve();
  });
});
