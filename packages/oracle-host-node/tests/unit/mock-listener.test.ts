/**
 * The desktop app's door, on real sockets: a port a mock on both
 * loopbacks, the call read and the reply written, a refused bind told
 * as a fact that names our own mock, and Stop closing the port — and,
 * where a Start asks for other devices, each network address bound by
 * itself beside the loopbacks. Every port here is one the system picked.
 */

import { connect, createServer, type Server } from 'node:net';
import { networkInterfaces } from 'node:os';
import { setHostLogger } from '@openheaders/core/logger';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bindRefusalReason,
  createMockListener,
  createMockRunner,
  desktopMockPolicy,
  isMissingAddress,
  MOCK_CALL_BODY_CAP_BYTES,
  type MockListener,
  type MockRunner,
  networkAddressesOf,
} from '../../src/mock';
import { hand, makeAnswer, makeListRoute, makeMock, makeRoute, send, WORKSPACE } from './_mock-fixtures';

setHostLogger({ debug: () => {}, info: () => {}, warn: () => {}, error: () => {} });

const MOCK = 'mock0001';

/** An IPv4 address of this machine a device on its network calls; absent on a machine with no network. */
const NETWORK: string | undefined = networkAddressesOf(networkInterfaces()).find((address) => !address.includes(':'));

/** An address no machine has: the range kept for examples. */
const NOWHERE = '192.0.2.1';

interface Rig {
  runner: MockRunner;
  listener: MockListener;
}

let rigs: Rig[] = [];
let held: Server[] = [];

function rig(maxConnections?: number, networkAddresses?: () => string[]): Rig {
  const runner = createMockRunner({ policy: desktopMockPolicy });
  const made = { runner, listener: createMockListener({ runner, maxConnections, networkAddresses }) };
  rigs.push(made);
  return made;
}

async function started(listener: MockListener, handed = hand(), port = 0): Promise<number> {
  const result = await listener.start(handed, port);
  if (!result.ok) throw new Error(`refused: ${result.refusal.reason}`);
  return result.port;
}

/** Another program holding a port on one loopback; `null` where this machine has no such address. */
function hold(address: string, port = 0): Promise<number | null> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', (err) => {
      if ('code' in err && typeof err.code === 'string' && isMissingAddress(err.code)) resolve(null);
      else reject(err);
    });
    server.listen({ host: address, port }, () => {
      held.push(server);
      const bound = server.address();
      resolve(typeof bound === 'object' && bound !== null ? bound.port : null);
    });
  });
}

afterEach(async () => {
  await Promise.all(rigs.map(({ listener }) => listener.stopAll()));
  await Promise.all(held.map((server) => new Promise((resolve) => server.close(resolve))));
  rigs = [];
  held = [];
});

describe('a started mock', () => {
  it('answers on every loopback it says it bound, at one port', async () => {
    const { listener } = rig();
    const port = await started(listener);
    const [row] = listener.list();
    expect(row).toMatchObject({ workspaceId: WORKSPACE, mockUid: MOCK, name: 'Notes', port });
    expect(row.addresses[0]).toBe('127.0.0.1');
    expect(row.startedAt).toBeGreaterThan(0);
    for (const address of row.addresses) {
      const reply = await send(port, 'GET /notes', { address });
      expect([reply.status, reply.body]).toEqual([200, '[{"id":"1","title":"Buy milk"}]']);
    }
  });

  it('says on its row that it holds callers to a key where the mock asks one, and holds them to it', async () => {
    const { listener } = rig();
    const keyed = hand(makeMock({ callerKey: '{{vault.mockKey}}' }), { 'vault.mockKey': 'open-sesame' });
    const port = await started(listener, keyed);
    expect(listener.list()[0].requiresKey).toBe(true);
    expect((await send(port, 'GET /notes')).status).toBe(401);
    expect((await send(port, 'GET /notes', { headers: { 'X-Api-Key': 'open-sesame' } })).status).toBe(200);
    listener.update(hand());
    expect(listener.list()[0]).not.toHaveProperty('requiresKey');
  });

  it('reads the call off the socket and writes the reply with its length', async () => {
    const { listener, runner } = rig();
    const port = await started(listener);
    const reply = await send(port, 'POST /notes?tag=home', {
      headers: { 'Content-Type': 'application/json', 'X-Plan': 'pro' },
      body: '{"title":"Café with John Doe"}',
    });
    expect(reply.status).toBe(201);
    expect(reply.headers['content-type']).toBe('application/json');
    expect(reply.body).toBe('{"id":"2","title":"Café with John Doe"}');
    expect(reply.headers['content-length']).toBe(String(Buffer.byteLength(reply.body)));
    const logged = runner.callDetail(WORKSPACE, MOCK, 1, 'raw');
    expect(logged?.query).toEqual([{ key: 'tag', value: 'home' }]);
    expect(logged?.callHeaders).toContainEqual({ key: 'X-Plan', value: 'pro' });
  });

  it('writes a header as often as the answer holds it, and keeps the length its own', async () => {
    const { listener } = rig();
    const answer = makeAnswer({
      headers: [
        { uid: 'header01', key: 'Set-Cookie', value: 'a=1' },
        { uid: 'header02', key: 'Set-Cookie', value: 'b=2' },
        { uid: 'header03', key: 'Content-Length', value: '999' },
        { uid: 'header04', key: 'Transfer-Encoding', value: 'chunked' },
      ],
      body: 'hello',
    });
    const port = await started(listener, hand(makeMock({ routes: [makeRoute({ answers: [answer] })] })));
    const reply = await send(port, 'GET /tasks/1');
    expect(reply.headers['set-cookie']).toEqual(['a=1', 'b=2']);
    expect(reply.headers['content-length']).toBe('5');
    expect(reply.headers['transfer-encoding']).toBeUndefined();
    expect(reply.body).toBe('hello');
  });

  it('writes an answer with no body', async () => {
    const { listener } = rig();
    const port = await started(listener);
    const reply = await send(port, 'DELETE /notes/1');
    expect([reply.status, reply.body]).toEqual([204, '']);
  });

  it('refuses a Host that is a DNS name, on the socket', async () => {
    const { listener } = rig();
    const port = await started(listener);
    const reply = await send(port, 'GET /notes', { host: 'notes.openheaders.io' });
    expect(reply.status).toBe(403);
    expect(JSON.parse(reply.body)).toEqual({ error: 'Host not allowed', host: 'notes.openheaders.io' });
  });

  it('answers a body past the cap with a 413, the body read to its end', async () => {
    const { listener } = rig();
    const port = await started(listener);
    const reply = await send(port, 'POST /notes', { body: Buffer.alloc(MOCK_CALL_BODY_CAP_BYTES + 1, 'a') });
    expect(reply.status).toBe(413);
    expect(JSON.parse(reply.body)).toEqual({ error: 'Body too large', limitBytes: MOCK_CALL_BODY_CAP_BYTES });
  });

  it('takes a body right at the cap', async () => {
    const { listener } = rig();
    const port = await started(listener);
    const reply = await send(port, 'POST /notes', { body: Buffer.alloc(MOCK_CALL_BODY_CAP_BYTES, 'a') });
    expect(reply.status).toBe(400);
  });
});

describe('a port in use', () => {
  it('is refused naming our own mock that holds it, another workspace’s too', async () => {
    const { listener } = rig();
    const port = await started(listener);
    const other = { ...hand(makeMock({ uid: 'mock0002', name: 'Tasks' })), workspaceId: 'workspace-2' };
    expect(await listener.start(other, port)).toEqual({
      ok: false,
      refusal: {
        reason: 'port-in-use',
        port,
        heldBy: { workspaceId: WORKSPACE, mockUid: MOCK, name: 'Notes' },
        code: null,
      },
    });
    expect(listener.list()).toHaveLength(1);
  });

  it('is refused as held by something else when another program has it', async () => {
    const { listener } = rig();
    const port = await hold('127.0.0.1');
    if (port === null) throw new Error('no IPv4 loopback');
    expect(await listener.start(hand(), port)).toEqual({
      ok: false,
      refusal: { reason: 'port-in-use', port, heldBy: null, code: 'EADDRINUSE' },
    });
    expect(listener.list()).toEqual([]);
  });

  it('is refused when only its IPv6 side is held, and leaves the IPv4 side free', async (ctx) => {
    const { listener, runner } = rig();
    const port = await hold('::1');
    if (port === null) return ctx.skip();
    const result = await listener.start(hand(), port);
    expect(result).toMatchObject({ ok: false, refusal: { reason: 'port-in-use', heldBy: null } });
    expect(runner.list()).toEqual([]);
    expect(await hold('127.0.0.1', port)).toBe(port);
  });

  it('leaves a running mock as it was when its move is refused', async () => {
    const { listener } = rig();
    const port = await started(listener);
    const taken = await hold('127.0.0.1');
    if (taken === null) throw new Error('no IPv4 loopback');
    await send(port, 'POST /notes', { body: '{"title":"kept"}' });
    expect((await listener.start(hand(), taken)).ok).toBe(false);
    expect(JSON.parse((await send(port, 'GET /notes')).body)).toHaveLength(2);
    expect(listener.list()[0].port).toBe(port);
  });

  it('tells a refused bind by the system’s code, the same on every system', () => {
    expect(bindRefusalReason('EADDRINUSE')).toBe('port-in-use');
    // A privileged port, and on Windows a port inside an excluded range.
    expect(bindRefusalReason('EACCES')).toBe('port-not-allowed');
    expect(bindRefusalReason('EADDRNOTAVAIL')).toBe('bind-failed');
    expect(bindRefusalReason('EINVAL')).toBe('bind-failed');
    expect(bindRefusalReason(null)).toBe('bind-failed');
  });

  it('reads an address this machine does not have from the two codes that say so', () => {
    expect(isMissingAddress('EADDRNOTAVAIL')).toBe(true);
    expect(isMissingAddress('EAFNOSUPPORT')).toBe(true);
    expect(isMissingAddress('EADDRINUSE')).toBe(false);
    expect(isMissingAddress('EACCES')).toBe(false);
    expect(isMissingAddress(null)).toBe(false);
  });
});

describe('Start again', () => {
  it('on its own port keeps the port, and starts the store and the log over', async () => {
    const { listener, runner } = rig();
    const port = await started(listener);
    await send(port, 'POST /notes', { body: '{"title":"gone"}' });
    const { addresses } = listener.list()[0];
    expect(await listener.start(hand(makeMock({ name: 'Notes v2' })), port)).toEqual({ ok: true, port, addresses });
    expect(await listener.start(hand(makeMock({ name: 'Notes v2' })), 0)).toEqual({ ok: true, port, addresses });
    expect(JSON.parse((await send(port, 'GET /notes')).body)).toHaveLength(1);
    expect(runner.calls(WORKSPACE, MOCK)).toHaveLength(1);
    expect(listener.list()).toMatchObject([{ name: 'Notes v2', port }]);
    expect(runner.logEvents(WORKSPACE, MOCK)).toMatchObject([{ kind: 'started', port, afterSeq: 0 }]);
  });

  it('on another port moves there and closes the old one', async () => {
    const { listener, runner } = rig();
    const first = await started(listener);
    const free = await hold('127.0.0.1');
    if (free === null) throw new Error('no IPv4 loopback');
    await new Promise((resolve) => held[0].close(resolve));
    held = [];
    const moved = await listener.start(hand(), free);
    expect(moved).toEqual({ ok: true, port: free, addresses: listener.list()[0].addresses });
    expect((await send(free, 'GET /notes')).status).toBe(200);
    await expect(send(first, 'GET /notes')).rejects.toMatchObject({ code: 'ECONNREFUSED' });
    expect(listener.list()).toHaveLength(1);
    expect(runner.logEvents(WORKSPACE, MOCK)).toMatchObject([{ kind: 'started', port: free }]);
  });
});

describe('Update', () => {
  it('gives the row the mock’s title, the callers the new routes, and keeps the port, the store and the log', async () => {
    const { listener, runner } = rig();
    const port = await started(listener);
    await send(port, 'POST /notes', { body: '{"title":"kept"}' });
    const next = makeMock({
      name: 'Notes v2',
      port: 8199,
      routes: [makeListRoute(), makeRoute({ path: '/jobs/:id' })],
    });

    expect(listener.update(hand(next))).toBe(true);

    expect(listener.list()).toMatchObject([{ name: 'Notes v2', port }]);
    expect((await send(port, 'GET /jobs/7')).body).toBe('{"id":"7"}');
    expect(JSON.parse((await send(port, 'GET /notes')).body)).toHaveLength(2);
    expect(runner.calls(WORKSPACE, MOCK)).toHaveLength(3);
    expect(runner.logEvents(WORKSPACE, MOCK)).toMatchObject([
      { kind: 'started', port, afterSeq: 0 },
      { kind: 'updated', afterSeq: 1 },
    ]);
  });

  it('starts nothing', () => {
    const { listener } = rig();
    expect(listener.update(hand())).toBe(false);
    expect(listener.list()).toEqual([]);
  });
});

describe('two mocks', () => {
  it('each answer on a port of their own, by workspace and id', async () => {
    const { listener } = rig();
    const notes = await started(listener);
    const tasks = await started(listener, {
      ...hand(makeMock({ routes: [makeListRoute({ path: '/tasks', seedRows: '[]' })] })),
      workspaceId: 'workspace-2',
    });
    expect(tasks).not.toBe(notes);
    expect((await send(notes, 'GET /notes')).status).toBe(200);
    expect((await send(tasks, 'GET /notes')).status).toBe(404);
    expect((await send(tasks, 'GET /tasks')).body).toBe('[]');
    expect(listener.list().map((row) => [row.workspaceId, row.port])).toEqual([
      [WORKSPACE, notes],
      ['workspace-2', tasks],
    ]);
  });
});

describe('Stop', () => {
  it('closes the port and stops the mock', async () => {
    const { listener, runner } = rig();
    const port = await started(listener);
    expect(await listener.stop(WORKSPACE, MOCK)).toBe(true);
    expect(await listener.stop(WORKSPACE, MOCK)).toBe(false);
    await expect(send(port, 'GET /notes')).rejects.toMatchObject({ code: 'ECONNREFUSED' });
    expect(listener.list()).toEqual([]);
    expect(runner.list()).toEqual([]);
    expect(runner.logEvents(WORKSPACE, MOCK).map((event) => event.kind)).toEqual(['started', 'stopped']);
    expect(await hold('127.0.0.1', port)).toBe(port);
  });

  it('hangs up on a caller whose answer was held back', async () => {
    const { listener, runner } = rig();
    const slow = makeAnswer({ delayMs: 60_000 });
    const port = await started(listener, hand(makeMock({ routes: [makeRoute({ answers: [slow] })] })));
    const pending = send(port, 'GET /tasks/1');
    pending.catch(() => {});
    await vi.waitFor(() => expect(runner.calls(WORKSPACE, MOCK)).toHaveLength(1));
    expect(await listener.stop(WORKSPACE, MOCK)).toBe(true);
    await expect(pending).rejects.toMatchObject({ code: 'ECONNRESET' });
  });
});

describe('for other devices', () => {
  const HAS_NETWORK = NETWORK !== undefined;
  const network = NETWORK ?? NOWHERE;

  async function startedForOthers(listener: MockListener, port = 0): Promise<number> {
    const result = await listener.start(hand(), port, true);
    if (!result.ok) throw new Error(`refused: ${result.refusal.reason}`);
    return result.port;
  }

  it('says on its row that it answers this computer alone where its Start asked no more', async () => {
    const { listener } = rig(undefined, () => [network]);
    await started(listener);
    const [row] = listener.list();
    expect(row.otherDevices).toBe(false);
    expect(row.addresses.every((address) => address === '127.0.0.1' || address === '::1')).toBe(true);
  });

  it('passes by an address this machine does not have, and lists none for it', async () => {
    const { listener } = rig(undefined, () => [NOWHERE]);
    const port = await startedForOthers(listener);
    const [row] = listener.list();
    expect(row.otherDevices).toBe(true);
    expect(row.addresses[0]).toBe('127.0.0.1');
    expect(row.addresses).not.toContain(NOWHERE);
    expect((await send(port, 'GET /notes')).status).toBe(200);
  });

  it.runIf(HAS_NETWORK)('answers at each network address too, listed after the loopbacks', async () => {
    const { listener } = rig(undefined, () => [network, NOWHERE]);
    const port = await startedForOthers(listener);
    const [row] = listener.list();
    expect(row.otherDevices).toBe(true);
    expect(row.addresses[0]).toBe('127.0.0.1');
    expect(row.addresses.at(-1)).toBe(network);
    const reply = await send(port, 'GET /notes', { address: network, host: `${network}:${port}` });
    expect(reply.status).toBe(200);
    expect(await listener.stop(WORKSPACE, MOCK)).toBe(true);
    expect(await hold(network, port)).toBe(port);
  });

  it.runIf(HAS_NETWORK)('is refused whole where another program holds the port at a network address', async () => {
    const { listener } = rig(undefined, () => [network]);
    const port = await hold(network);
    if (port === null) throw new Error('no network address');
    expect(await listener.start(hand(), port, true)).toEqual({
      ok: false,
      refusal: { reason: 'port-in-use', port, heldBy: null, code: 'EADDRINUSE' },
    });
    expect(listener.list()).toEqual([]);
    expect(await hold('127.0.0.1', port)).toBe(port);
  });

  it.runIf(HAS_NETWORK)('takes the network at a Start again and gives it up at the next, behind one port', async () => {
    const { listener } = rig(undefined, () => [network]);
    const port = await started(listener);
    await expect(send(port, 'GET /notes', { address: network })).rejects.toMatchObject({ code: 'ECONNREFUSED' });

    expect(await startedForOthers(listener, port)).toBe(port);
    expect(listener.list()[0]).toMatchObject({ port, otherDevices: true });
    expect((await send(port, 'GET /notes', { address: network })).status).toBe(200);

    expect(await started(listener, hand(), port)).toBe(port);
    expect(listener.list()[0]).toMatchObject({ port, otherDevices: false });
    expect(listener.list()[0].addresses).not.toContain(network);
    await expect(send(port, 'GET /notes', { address: network })).rejects.toMatchObject({ code: 'ECONNREFUSED' });
    expect((await send(port, 'GET /notes')).status).toBe(200);
  });

  it.runIf(HAS_NETWORK)('leaves a running mock as it was when the port is held at a network address', async () => {
    const { listener } = rig(undefined, () => [network]);
    const port = await started(listener);
    await send(port, 'POST /notes', { body: '{"title":"kept"}' });
    expect(await hold(network, port)).toBe(port);
    expect(await listener.start(hand(), port, true)).toEqual({
      ok: false,
      refusal: { reason: 'port-in-use', port, heldBy: null, code: 'EADDRINUSE' },
    });
    expect(JSON.parse((await send(port, 'GET /notes')).body)).toHaveLength(2);
    expect(listener.list()[0]).toMatchObject({ port, otherDevices: false });
  });

  it.runIf(HAS_NETWORK)('drops an address the machine lost from its row, and closes it at the next Start', async () => {
    let machine = [network];
    const { listener } = rig(undefined, () => machine);
    const port = await startedForOthers(listener);
    expect(listener.list()[0].addresses).toContain(network);

    machine = [];
    expect(listener.list()[0]).toMatchObject({ otherDevices: true });
    expect(listener.list()[0].addresses).not.toContain(network);

    expect(await startedForOthers(listener, port)).toBe(port);
    await expect(send(port, 'GET /notes', { address: network })).rejects.toMatchObject({ code: 'ECONNREFUSED' });
  });
});

describe('the connections cap', () => {
  it('hangs up on a connection past it', async () => {
    const { listener } = rig(1);
    const port = await started(listener);
    const first = connect(port, '127.0.0.1');
    await new Promise((resolve) => first.once('connect', resolve));
    try {
      await vi.waitFor(async () => {
        await expect(send(port, 'GET /notes')).rejects.toMatchObject({ code: 'ECONNRESET' });
      });
    } finally {
      first.destroy();
    }
  });
});
