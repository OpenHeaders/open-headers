/**
 * A server's door, on real sockets: one address for every mock, a path
 * a mock — found by its eight letters, the path taken off before the
 * runner; every answer marked as no site's; a wrong address counted on
 * the door's own count; the server's own cookies kept off the call; a
 * refused bind told as a fact. Every port here is one the system picked.
 */

import { createServer, type Server } from 'node:net';
import { setHostLogger } from '@openheaders/core/logger';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createMockPathLetters,
  createMockRunner,
  createServedMockListener,
  createServerMockPolicy,
  type MockRunner,
  type ServedMockListener,
} from '../../src/mock';
import { hand, makeAnswer, makeMock, makeRoute, type Sent, send, WORKSPACE } from './_mock-fixtures';

setHostLogger({ debug: () => {}, info: () => {}, warn: () => {}, error: () => {} });

const ADDRESS = 'https://mocks.openheaders.io';
const HOST = 'mocks.openheaders.io';
const MOCK = 'mock0001';
const ISOLATION = 'sandbox allow-scripts allow-forms allow-modals allow-popups allow-downloads';
const NOTES = '[{"id":"1","title":"Buy milk"}]';

const lettersOf = createMockPathLetters(Buffer.alloc(32, 7));
const LETTERS = lettersOf(WORKSPACE, MOCK);

interface Rig {
  runner: MockRunner;
  listener: ServedMockListener;
  port: number;
}

interface RigOptions {
  peer?: () => string;
  budget?: number;
  withheldCookies?: string[];
}

let listeners: ServedMockListener[] = [];
let held: Server[] = [];

function door(options: RigOptions, port: number): { runner: MockRunner; listener: ServedMockListener } {
  const runner = createMockRunner({ policy: createServerMockPolicy(ADDRESS) });
  const listener = createServedMockListener({
    runner,
    address: ADDRESS,
    host: '127.0.0.1',
    port,
    lettersOf,
    peerOf: options.peer ?? (() => '203.0.113.7'),
    withheldCookies: options.withheldCookies,
    wrongAddresses: { maxFailures: options.budget ?? 10 },
  });
  listeners.push(listener);
  return { runner, listener };
}

async function rig(options: RigOptions = {}): Promise<Rig> {
  const made = door(options, 0);
  const port = await made.listener.open();
  if (port === null) throw new Error('the door did not bind');
  return { ...made, port };
}

/** One call to the door as the proxy hands it on: the Host is the stated address's. */
function call(port: number, line: string, options: Parameters<typeof send>[2] = {}): Promise<Sent> {
  return send(port, line, { host: HOST, ...options });
}

/** Another program holding a port on this computer. */
function hold(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen({ host: '127.0.0.1', port: 0 }, () => {
      held.push(server);
      const bound = server.address();
      if (typeof bound === 'object' && bound !== null) resolve(bound.port);
      else reject(new Error('no port'));
    });
  });
}

function release(): Promise<unknown> {
  const closing = held.map((server) => new Promise((resolve) => server.close(resolve)));
  held = [];
  return Promise.all(closing);
}

afterEach(async () => {
  await Promise.all(listeners.map((listener) => listener.stopAll()));
  await release();
  listeners = [];
});

describe('a mock started on a server', () => {
  it('answers at its name and eight letters under the one address', async () => {
    const { listener, port } = await rig();
    expect(LETTERS).toMatch(/^[a-z0-9]{8}$/);
    const address = `${ADDRESS}/notes-${LETTERS}`;
    expect(await listener.start(hand())).toEqual({ ok: true, port: 443, addresses: [HOST], address });
    const [row] = listener.list();
    expect(row).toMatchObject({ workspaceId: WORKSPACE, mockUid: MOCK, name: 'Notes', port: 443, address });
    expect(row.addresses).toEqual([HOST]);
    const reply = await call(port, `GET /notes-${LETTERS}/notes`);
    expect([reply.status, reply.body]).toEqual([200, NOTES]);
  });

  it('says on its row that it holds callers to a key where the mock asks one, and marks the refusal too', async () => {
    const { listener, port } = await rig();
    await listener.start(hand(makeMock({ callerKey: '{{vault.mockKey}}' }), { 'vault.mockKey': 'open-sesame' }));
    expect(listener.list()[0].requiresKey).toBe(true);
    const refused = await call(port, `GET /notes-${LETTERS}/notes`);
    expect([refused.status, refused.headers['content-security-policy']]).toEqual([401, ISOLATION]);
    const carried = await call(port, `GET /notes-${LETTERS}/notes`, { headers: { 'X-Api-Key': 'open-sesame' } });
    expect([carried.status, carried.body]).toEqual([200, NOTES]);
    listener.update(hand());
    expect(listener.list()[0]).not.toHaveProperty('requiresKey');
  });

  it('passes by a Start’s ask for the devices on the network: its door is its administrator’s, and its row says nothing of it', async () => {
    const { listener } = await rig();
    const address = `${ADDRESS}/notes-${LETTERS}`;
    expect(await listener.start(hand(), undefined, true)).toEqual({ ok: true, port: 443, addresses: [HOST], address });
    expect(listener.list()[0]).not.toHaveProperty('otherDevices');
    expect(listener.list()[0].addresses).toEqual([HOST]);
  });

  it('takes its path off before the runner: the routes stay written from the root, the query kept', async () => {
    const { listener, runner, port } = await rig();
    await listener.start(hand());
    const reply = await call(port, `GET /notes-${LETTERS}/tasks/42?tag=home`);
    expect([reply.status, reply.body]).toEqual([200, '{"id":"42"}']);
    const logged = runner.callDetail(WORKSPACE, MOCK, 1, 'raw');
    expect(logged?.row.path).toBe('/tasks/42');
    expect(logged?.query).toEqual([{ key: 'tag', value: 'home' }]);
    for (const bare of [`/notes-${LETTERS}`, `/notes-${LETTERS}/`, `/notes-${LETTERS}?tag=home`]) {
      const root = await call(port, `GET ${bare}`);
      expect([root.status, JSON.parse(root.body)]).toEqual([
        404,
        { error: 'No route matched', method: 'GET', path: '/' },
      ]);
    }
  });

  it('is found by its letters alone: under the name it had, under another, and bare', async () => {
    const { listener, port } = await rig();
    await listener.start(hand());
    expect(listener.update(hand(makeMock({ name: 'Orders' })))).toBe(true);
    const [row] = listener.list();
    expect([row.name, row.address]).toEqual(['Orders', `${ADDRESS}/notes-${LETTERS}`]);
    for (const path of [`/notes-${LETTERS}`, `/orders-${LETTERS}`, `/${LETTERS}`]) {
      expect((await call(port, `GET ${path}/notes`)).status).toBe(200);
    }
    const again = await listener.start(hand(makeMock({ name: 'Orders' })));
    expect(again).toMatchObject({ ok: true, address: `${ADDRESS}/orders-${LETTERS}` });
    expect((await call(port, `GET /notes-${LETTERS}/notes`)).status).toBe(200);
  });

  it('gives a mock with no letter or digit in its name the letters alone', async () => {
    const { listener } = await rig();
    const started = await listener.start(hand(makeMock({ name: '…' })));
    expect(started).toMatchObject({ ok: true, address: `${ADDRESS}/${LETTERS}` });
  });

  it('keeps two mocks apart under the one address', async () => {
    const { listener, port } = await rig();
    await listener.start(hand());
    const tasks = makeMock({ uid: 'mock0002', name: 'Tasks', routes: [makeRoute()] });
    await listener.start(hand(tasks));
    const other = lettersOf(WORKSPACE, 'mock0002');
    expect(other).not.toBe(LETTERS);
    expect((await call(port, `GET /notes-${LETTERS}/notes`)).body).toBe(NOTES);
    expect((await call(port, `GET /tasks-${other}/tasks/7`)).body).toBe('{"id":"7"}');
    expect((await call(port, `GET /tasks-${other}/notes`)).status).toBe(404);
  });
});

describe('every answer', () => {
  it('says the page it carries belongs to no site: a mock answer, a refusal and a wrong address alike', async () => {
    const { listener, port } = await rig();
    await listener.start(hand());
    const answered = await call(port, `GET /notes-${LETTERS}/notes`);
    const refused = await call(port, `GET /notes-${LETTERS}/notes`, { host: 'oh.openheaders.io' });
    const wrong = await call(port, 'GET /notes-00000000/notes');
    expect([answered.status, refused.status, wrong.status]).toEqual([200, 403, 404]);
    for (const reply of [answered, refused, wrong]) expect(reply.headers['content-security-policy']).toBe(ISOLATION);
  });

  it("keeps a policy the answer sets itself, beside the door's", async () => {
    const { listener, port } = await rig();
    const policy = { uid: 'header01', key: 'Content-Security-Policy', value: "default-src 'none'" };
    const page = makeRoute({ path: '/page', answers: [makeAnswer({ headers: [policy], body: '<p>hello</p>' })] });
    await listener.start(hand(makeMock({ routes: [page] })));
    const reply = await call(port, `GET /notes-${LETTERS}/page`);
    expect(reply.headers['content-security-policy']).toBe(`default-src 'none', ${ISOLATION}`);
  });
});

describe('who may call', () => {
  it('answers to the stated address alone, with or without its scheme port', async () => {
    const { listener, port } = await rig();
    await listener.start(hand());
    expect((await call(port, `GET /notes-${LETTERS}/notes`, { host: `${HOST}:443` })).status).toBe(200);
    for (const host of ['oh.openheaders.io', `localhost:${port}`, `${HOST}:8443`]) {
      const reply = await call(port, `GET /notes-${LETTERS}/notes`, { host });
      expect([reply.status, JSON.parse(reply.body)]).toEqual([403, { error: 'Host not allowed', host }]);
    }
  });

  it('refuses a page the mock does not name; our extension and a program pass', async () => {
    const { listener, port } = await rig();
    await listener.start(hand());
    const page = 'https://app.openheaders.io';
    const extension = 'moz-extension://2c5b8f1e-0d3a-4b6c-9e7f-1a2b3c4d5e6f';
    const from = (origin: string) => call(port, `GET /notes-${LETTERS}/notes`, { headers: { Origin: origin } });
    const refused = await from(page);
    expect([refused.status, JSON.parse(refused.body)]).toEqual([403, { error: 'Origin not allowed', origin: page }]);
    const ours = await from(extension);
    expect([ours.status, ours.headers['access-control-allow-origin']]).toEqual([200, extension]);
    expect((await call(port, `GET /notes-${LETTERS}/notes`)).status).toBe(200);
    await listener.start(hand(makeMock({ allowedOrigins: [page] })));
    expect((await from(page)).status).toBe(200);
  });
});

describe('a wrong address', () => {
  it('answers that no mock runs there', async () => {
    const { port } = await rig();
    for (const path of ['/', '/notes', `/notes-${LETTERS}/notes`, '/notes-00000000']) {
      const reply = await call(port, `GET ${path}`);
      expect([reply.status, reply.headers['content-type'], JSON.parse(reply.body)]).toEqual([
        404,
        'application/json',
        { error: 'No mock runs at this address' },
      ]);
    }
  });

  it('is counted against its caller: past the budget its wrong addresses wait, a mock that runs still answers', async () => {
    const { listener, port } = await rig({ budget: 3 });
    await listener.start(hand());
    for (let guess = 0; guess < 3; guess += 1)
      expect((await call(port, `GET /guess-0000000${guess}`)).status).toBe(404);
    const held = await call(port, 'GET /guess-00000009');
    expect([held.status, JSON.parse(held.body)]).toEqual([429, { error: 'Too many wrong addresses' }]);
    expect(Number(held.headers['retry-after'])).toBeGreaterThan(0);
    expect((await call(port, `GET /notes-${LETTERS}/notes`)).status).toBe(200);
  });

  it('counts each caller by itself', async () => {
    let peer = '203.0.113.7';
    const { port } = await rig({ budget: 2, peer: () => peer });
    await call(port, 'GET /guess-00000001');
    await call(port, 'GET /guess-00000002');
    expect((await call(port, 'GET /guess-00000003')).status).toBe(429);
    peer = '203.0.113.8';
    expect((await call(port, 'GET /guess-00000003')).status).toBe(404);
  });

  it("is what a stopped mock's address becomes", async () => {
    const { listener, port } = await rig();
    await listener.start(hand());
    expect(await listener.stop(WORKSPACE, MOCK)).toBe(true);
    expect(await listener.stop(WORKSPACE, MOCK)).toBe(false);
    expect(listener.list()).toEqual([]);
    expect((await call(port, `GET /notes-${LETTERS}/notes`)).status).toBe(404);
  });
});

describe("the server's own cookies", () => {
  it("never reach a mock or its log; the caller's others do", async () => {
    const { listener, runner, port } = await rig({ withheldCookies: ['oh-oidc-bind', '__Host-oh-oidc-bind'] });
    await listener.start(hand());
    const cookies = (seq: number) =>
      runner.callDetail(WORKSPACE, MOCK, seq, 'raw')?.callHeaders.filter(({ key }) => key.toLowerCase() === 'cookie');
    await call(port, `GET /notes-${LETTERS}/notes`, {
      headers: { Cookie: 'theme=dark; oh-oidc-bind=nonce-1; lang=ro; __Host-oh-oidc-bind=nonce-2' },
    });
    expect(cookies(1)).toEqual([{ key: 'Cookie', value: 'theme=dark; lang=ro' }]);
    await call(port, `GET /notes-${LETTERS}/notes`, { headers: { Cookie: 'oh-oidc-bind=nonce-1' } });
    expect(cookies(2)).toEqual([]);
  });
});

describe('a door that cannot bind', () => {
  it('refuses Start with the fact and its own port, starts nothing, and binds once the port is free', async () => {
    const taken = await hold();
    const { runner, listener } = door({}, taken);
    expect(await listener.open()).toBeNull();
    expect(await listener.start(hand())).toEqual({
      ok: false,
      refusal: { reason: 'port-in-use', port: taken, heldBy: null, code: 'EADDRINUSE' },
    });
    expect(runner.list()).toEqual([]);
    expect(listener.list()).toEqual([]);
    await release();
    expect(await listener.start(hand())).toMatchObject({ ok: true });
    expect((await call(taken, `GET /notes-${LETTERS}/notes`)).status).toBe(200);
  });
});

describe('the door closed', () => {
  it('stops every mock and answers nothing', async () => {
    const { runner, listener, port } = await rig();
    await listener.start(hand());
    await listener.stopAll();
    expect(runner.list()).toEqual([]);
    await expect(call(port, `GET /notes-${LETTERS}/notes`)).rejects.toThrow();
  });
});
