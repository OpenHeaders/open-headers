/**
 * A mock through the tools' door and the command line of the BUILT
 * server (`dist/main.js`): what only a real start, a socket and a built
 * `oh` hold.
 *
 * A server on this computer alone holds a mock a joined device saved,
 * starts it from its own copy at its one address for mocks, says whose
 * word started it, lists the calls it took and opens one masked — and as
 * it came only once the server's own switch for it is on. The built
 * command line starts, lists, reads and stops the same mock.
 *
 * A server others reach with no address stated starts none and says why,
 * to a tool and to the command line; with traffic observation off it
 * reads no call.
 *
 * Skips when the server has not been built
 * (`pnpm --filter @openheaders/daemon build`); the command line's legs
 * skip when it has not (`pnpm --filter @openheaders/cli build`).
 */

import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { DELEGATE_MOCK_LIST_CHANNEL, SYNC_APPLY_TYPE } from '@openheaders/core/protocol';
import { buildAddMockBatch } from '@openheaders/core/sync-builders/mutations/mock-mutations';
import type { Mock } from '@openheaders/core/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BUILT_OH, type BuiltOh, builtOh } from '../built-server/built-oh';
import { START_TIMEOUT_MS, TEST_TIMEOUT_MS, workspaceOf } from '../built-server/egress-legs';
import { BUILT_SERVER, type BuiltServer, type StoredValues, startBuiltServer } from '../built-server/start';
import type { Wire } from '../built-server/wire';

const NOTES = '[{"id":"1","title":"Buy milk"}]';
const A_SECRET = 'Bearer abcdef0123456789abcdef0123456789';
const WRITER = 'built-suite-wire';

const NO_ADDRESS =
  "this server has no address for mocks, so it runs none — its administrator states one in the server's config";
const UNMASKED_IS_OFF = 'unmasked reads of mock calls are off on this host';

const MOCK: Mock = {
  schemaVersion: 5,
  uid: 'mock0001',
  path: 'mocks/notes-mock0001',
  name: 'Notes',
  key: 'notes',
  port: 8141,
  allowedOrigins: [],
  routes: [{ uid: 'list0001', kind: 'list', path: '/notes', seedRows: NOTES }],
};

/** A port nothing holds, for the door of this start. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      probe.close(() => {
        if (address !== null && typeof address === 'object') resolve(address.port);
        else reject(new Error('no port was handed out'));
      });
    });
  });
}

/**
 * The mock saved in the server's own copy of the workspace, as a page
 * the server serves saves one: the server stamps the write's Org itself.
 */
async function saveMock(wire: Wire, workspaceId: string): Promise<void> {
  const { batch } = buildAddMockBatch(MOCK, {
    workspaceId,
    hlc: { physicalMs: Date.now(), logical: 0, nodeId: WRITER },
    surfaceId: 'sw',
    deviceId: WRITER,
  });
  const reply = await wire.call<{ ok: boolean }>({ type: SYNC_APPLY_TYPE, batch });
  if (reply.ok !== true) throw new Error(`the mock was not saved: ${JSON.stringify(reply)}`);
}

/** The server's switch for a call read as it came, turned on in what it keeps. */
function withUnmaskedCalls(values: StoredValues): void {
  const settings = values['oh.settings.user'];
  values['oh.settings.user'] = {
    ...(typeof settings === 'object' && settings !== null ? settings : {}),
    'mcp.mockCallsUnmasked': true,
  };
}

interface Started {
  started: boolean;
  restarted?: boolean;
  address?: string;
  reason?: string;
  message?: string;
}

interface Listed {
  runsMocksHere: boolean;
  whyNot?: string;
  mocks: Array<{ uid: string; name: string; saved: boolean; running: { address?: string } | null }>;
}

interface Calls {
  running: boolean;
  callsSinceStart: number;
  rows: Array<{ seq: number; method: string; path: string; status: number; route?: string }>;
}

interface Opened {
  projection: string;
  callHeaders: Array<{ key: string; value: string }>;
  bodies?: { call: { content: string }; reply: { content: string } };
  bodiesUnavailable?: string;
}

describe.skipIf(!existsSync(BUILT_SERVER))('a mock through the tools’ door of a built server', () => {
  let server: BuiltServer;
  let oh: BuiltOh;
  let workspaceId: string;
  let wire: Wire;
  let origin: string;
  let address: string;

  const ohRuns = (...command: string[]) => oh.run(`http://127.0.0.1:${server.port}`, server.token, ...command);

  beforeAll(async () => {
    const doorPort = await freePort();
    origin = `http://127.0.0.1:${doorPort}`;
    server = await startBuiltServer({
      env: { OH_DAEMON_MOCKS_PORT: String(doorPort) },
      settings: { 'mcp.allowObserve': true },
    });
    oh = builtOh();
    workspaceId = await workspaceOf(server);
    wire = await server.openWire();
    await saveMock(wire, workspaceId);
  }, START_TIMEOUT_MS);

  afterAll(async () => {
    wire.close();
    oh.remove();
    await server.stop();
  });

  it('lists the mock its own copy holds, as one that does not run', async () => {
    const listed = await server.callTool<Listed>('mocks_list', {});

    expect(listed.runsMocksHere).toBe(true);
    expect(listed.mocks).toMatchObject([{ uid: MOCK.uid, name: 'Notes', saved: true, running: null }]);
  });

  it(
    'starts it from its own copy, at the server’s one address for mocks',
    async () => {
      const started = await server.callTool<Started>('mocks_start', { uid: MOCK.uid });

      expect(started).toMatchObject({ started: true, restarted: false });
      expect(started.address).toMatch(new RegExp(`^${origin}/notes-[a-z0-9]{8}$`));
      address = started.address ?? '';
      const reply = await fetch(`${address}/notes`);
      expect([reply.status, await reply.text()]).toEqual([200, NOTES]);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'says to the one whose token started it that the mock answers with their values',
    async () => {
      const listed = await wire.call<{ mocks: Array<{ mockUid: string; valuesBy?: { you: boolean } }> }>({
        type: DELEGATE_MOCK_LIST_CHANNEL,
        workspaceId,
      });

      expect(listed.mocks.map((each) => [each.mockUid, each.valuesBy])).toEqual([[MOCK.uid, { you: true }]]);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'lists the calls it took, and opens one with its secret as a marker and no body',
    async () => {
      await fetch(`${address}/notes`, { headers: { authorization: A_SECRET } });

      const calls = await server.callTool<Calls>('mocks_calls', { uid: MOCK.uid });
      const opened = await server.callTool<Opened>('mocks_call_get', { uid: MOCK.uid, seq: 2 });

      expect(calls).toMatchObject({ running: true, callsSinceStart: 2 });
      expect(calls.rows).toMatchObject([
        { seq: 1, method: 'GET', path: '/notes', status: 200, route: 'list /notes' },
        { seq: 2, method: 'GET', path: '/notes', status: 200, route: 'list /notes' },
      ]);
      expect(opened.projection).toBe('masked');
      expect(opened.bodiesUnavailable).toBe('a masked read carries no bodies');
      expect(opened.callHeaders.find((header) => header.key.toLowerCase() === 'authorization')?.value).toContain(
        '[redacted:',
      );
      expect(JSON.stringify([calls, opened])).not.toContain('abcdef0123456789');
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'refuses a call as it came while the server’s switch for it is off',
    async () => {
      const asked = await server
        .door(server.token)
        .askTool('mocks_call_get', { uid: MOCK.uid, seq: 2, unmasked: true });

      expect('refusal' in asked && asked.refusal).toContain(UNMASKED_IS_OFF);
    },
    TEST_TIMEOUT_MS,
  );

  it.skipIf(!existsSync(BUILT_OH))(
    'the built command line lists it, reads its calls, and is refused a call as it came',
    async () => {
      const listed = await ohRuns('mock', 'list');
      const calls = await ohRuns('mock', 'calls', 'Notes', '--after', '1');
      const refused = await ohRuns('mock', 'call', 'Notes', '2', '--unmasked');

      expect(listed).toEqual({
        exit: 0,
        lines: [
          `on   ${MOCK.uid}  Notes  ${address}  2 call(s) since it started`,
          `1 running on the daemon host · 0 not running · workspace ${workspaceId}`,
        ],
      });
      expect(calls.exit).toBe(0);
      expect(calls.lines).toHaveLength(2);
      expect(calls.lines[0]).toMatch(/^#2 .* GET {5}\/notes {2}200 {2}list \/notes$/);
      expect(calls.lines[1]).toBe(
        `1 shown · 1 pass the filters · 2 kept of 2 call(s) since it started · mock Notes (${MOCK.uid}) runs on the daemon host · workspace ${workspaceId}`,
      );
      expect(refused.exit).toBe(1);
      expect(refused.lines.join(' ')).toContain(UNMASKED_IS_OFF);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'stops it: its address is then a wrong one, and its log still reads',
    async () => {
      const stopped = await server.callTool<{ stopped: boolean }>('mocks_stop', { uid: MOCK.uid });
      const calls = await server.callTool<Calls>('mocks_calls', { uid: MOCK.uid });

      expect(stopped.stopped).toBe(true);
      expect((await fetch(`${address}/notes`)).status).toBe(404);
      expect(calls).toMatchObject({ running: false, callsSinceStart: 2 });
    },
    TEST_TIMEOUT_MS,
  );

  it.skipIf(!existsSync(BUILT_OH))(
    'the built command line starts it by name at the same address, and stops it',
    async () => {
      const started = await ohRuns('mock', 'start', 'Notes');
      const answered = (await fetch(`${address}/notes`)).status;
      const stopped = await ohRuns('mock', 'stop', 'Notes');
      const again = await ohRuns('mock', 'stop', 'Notes');

      expect(started).toEqual({
        exit: 0,
        lines: [`mock Notes (${MOCK.uid}) → started at ${address} · workspace ${workspaceId}`],
      });
      expect(answered).toBe(200);
      expect(stopped).toEqual({ exit: 0, lines: [`mock Notes (${MOCK.uid}) → stopped · workspace ${workspaceId}`] });
      expect((await fetch(`${address}/notes`)).status).toBe(404);
      expect(again).toEqual({
        exit: 0,
        lines: [`mock Notes (${MOCK.uid}) does not run on the daemon host · workspace ${workspaceId}`],
      });
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'opens a call as it came once the server’s switch is on, bodies included',
    async () => {
      wire.close();
      server = await server.restart(withUnmaskedCalls);
      wire = await server.openWire();
      const started = await server.callTool<Started>('mocks_start', { uid: MOCK.uid });
      expect(started.address).toBe(address);
      await fetch(`${address}/notes`, {
        method: 'POST',
        headers: { authorization: A_SECRET, 'content-type': 'application/json' },
        body: '{"title":"Call John Doe"}',
      });

      const opened = await server.callTool<Opened>('mocks_call_get', { uid: MOCK.uid, seq: 1, unmasked: true });
      const masked = await server.callTool<Opened>('mocks_call_get', { uid: MOCK.uid, seq: 1 });

      expect(opened.projection).toBe('unmasked');
      expect(opened.callHeaders.find((header) => header.key.toLowerCase() === 'authorization')?.value).toBe(A_SECRET);
      expect(opened.bodies?.call.content).toBe('{"title":"Call John Doe"}');
      expect(opened.bodies?.reply.content).toContain('Call John Doe');
      expect(masked.projection).toBe('masked');
      expect(JSON.stringify(masked)).not.toContain('Call John Doe');
    },
    START_TIMEOUT_MS,
  );
});

describe.skipIf(!existsSync(BUILT_SERVER))(
  'a mock through the tools’ door of a built server others reach, with no address for mocks',
  () => {
    let server: BuiltServer;
    let oh: BuiltOh;
    let wire: Wire;

    beforeAll(async () => {
      server = await startBuiltServer({ everyAddress: true });
      oh = builtOh();
      wire = await server.openWire();
      await saveMock(wire, await workspaceOf(server));
    }, START_TIMEOUT_MS);

    afterAll(async () => {
      wire.close();
      oh.remove();
      await server.stop();
    });

    it('lists the mock, and says that it runs none and why', async () => {
      const listed = await server.callTool<Listed>('mocks_list', {});

      expect(listed).toMatchObject({ runsMocksHere: false, whyNot: NO_ADDRESS });
      expect(listed.mocks).toMatchObject([{ uid: MOCK.uid, saved: true, running: null }]);
    });

    it('starts none, and says why', async () => {
      const started = await server.callTool<Started>('mocks_start', { uid: MOCK.uid });

      expect(started).toMatchObject({ started: false, reason: 'no-place', message: NO_ADDRESS });
    });

    it('reads no call while traffic observation is off', async () => {
      const asked = await server.door(server.token).askTool('mocks_calls', { uid: MOCK.uid });

      expect(asked).toEqual({
        refusal: 'Traffic observation tools are disabled on this host. Enable them in Open Headers → Settings → MCP.',
      });
    });

    it.skipIf(!existsSync(BUILT_OH))(
      'the built command line is told why nothing started, and ends as a failed operation',
      async () => {
        const started = await oh.run(`http://127.0.0.1:${server.port}`, server.token, 'mock', 'start', 'Notes');

        expect(started).toEqual({ exit: 1, lines: [`oh: not started — ${NO_ADDRESS}`] });
      },
      TEST_TIMEOUT_MS,
    );
  },
);
