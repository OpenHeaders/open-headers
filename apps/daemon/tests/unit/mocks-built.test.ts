/**
 * A server's door for mocks on the BUILT server (`dist/main.js`): what
 * only a real start and a socket hold.
 *
 * A server on this computer alone needs no address stated: it says at
 * its start and to whoever connects where its mocks answer, a mock
 * handed over the wire answers at its own path there and nowhere on the
 * app's own port, every answer says its page is no site's, and the same
 * mock answers at the same address after a restart.
 *
 * A server others reach with no address stated takes no mock: it says
 * so at its start and to whoever connects, and no door listens.
 *
 * Skips when the server has not been built
 * (`pnpm --filter @openheaders/daemon build`).
 */

import { existsSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import {
  DELEGATE_MOCK_LIST_CHANNEL,
  DELEGATE_MOCK_START_CHANNEL,
  DELEGATE_MOCK_STOP_CHANNEL,
  HANDSHAKE_ROLES,
  type SyncWelcomeMocks,
} from '@openheaders/core/protocol';
import type { Mock } from '@openheaders/core/types';
import { createConnectionHandshake } from '@openheaders/oracle/sync/client/connection-handshake';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { START_TIMEOUT_MS, startLine, TEST_TIMEOUT_MS, workspaceOf } from '../built-server/egress-legs';
import { BUILT_SERVER, type BuiltServer, startBuiltServer } from '../built-server/start';
import type { Wire } from '../built-server/wire';

const ISOLATION = 'sandbox allow-scripts allow-forms allow-modals allow-popups allow-downloads';
const NOTES = '[{"id":"1","title":"Buy milk"}]';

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

interface Started {
  success: boolean;
  port?: number;
  addresses?: string[];
  address?: string;
}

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

/** Whether anything accepts a connection on this computer at `port`. */
function listens(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host: '127.0.0.1', port });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}

interface JoinerRead {
  runsMocks: boolean | null;
  said: SyncWelcomeMocks | null | undefined;
}

/** What a joiner's own handshake reads of mocks off a welcome as it came. */
async function joinerReads(welcome: Wire['welcome']): Promise<JoinerRead> {
  const read: JoinerRead = { runsMocks: null, said: undefined };
  const handshake = createConnectionHandshake({
    send: () => true,
    role: HANDSHAKE_ROLES.EXTENSION,
    getActiveWorkspaceId: () => 'workspace',
    getNodeId: () => 'node',
    getAgent: () => 'a joiner',
    onConnected: () => {},
    onRunsMocks: (runs) => {
      read.runsMocks = runs;
    },
    onMocksAddress: (said) => {
      read.said = said;
    },
  });
  await handshake.start();
  await handshake.handle(welcome);
  return read;
}

function start(wire: Wire, workspaceId: string): Promise<Started> {
  return wire.call<Started>({ type: DELEGATE_MOCK_START_CHANNEL, workspaceId, mock: MOCK, values: {} });
}

describe.skipIf(!existsSync(BUILT_SERVER))("a built server's door for mocks, on this computer alone", () => {
  let server: BuiltServer;
  let workspaceId: string;
  let wire: Wire;
  let doorPort: number;
  let origin: string;
  let address: string;

  beforeAll(async () => {
    doorPort = await freePort();
    origin = `http://127.0.0.1:${doorPort}`;
    server = await startBuiltServer({ env: { OH_DAEMON_MOCKS_PORT: String(doorPort) } });
    workspaceId = await workspaceOf(server);
    wire = await server.openWire();
  }, START_TIMEOUT_MS);

  afterAll(async () => {
    wire.close();
    await server.stop();
  });

  it('says at its start where its mocks answer, and its door listens there', async () => {
    expect(startLine(server)).toContain(`, mocks at ${origin}, `);
    expect(await listens(doorPort)).toBe(true);
  });

  it('says its address for mocks to whoever connects, and not that it runs mocks at a port', () => {
    expect(wire.welcome.mocks).toEqual({ address: origin });
    expect('runsMocks' in wire.welcome).toBe(false);
  });

  it('is read by a joiner as that address, and as no place that runs a mock at a port', async () => {
    expect(await joinerReads(wire.welcome)).toEqual({ runsMocks: false, said: { address: origin } });
  });

  it(
    'starts a mock handed over the wire and answers its whole address',
    async () => {
      const started = await start(wire, workspaceId);
      expect(started).toMatchObject({ success: true, port: doorPort, addresses: ['127.0.0.1'] });
      expect(started.address).toMatch(new RegExp(`^${origin}/notes-[a-z0-9]{8}$`));
      address = started.address ?? '';
      const listed = await wire.call<{ mocks: Array<{ mockUid: string; address?: string }> }>({
        type: DELEGATE_MOCK_LIST_CHANNEL,
        workspaceId,
      });
      expect(listed.mocks).toMatchObject([{ mockUid: MOCK.uid, address }]);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'says to the one whose Start it was that the mock answers with their values',
    async () => {
      const listed = await wire.call<{ mocks: Array<{ mockUid: string; valuesBy?: { you: boolean } }> }>({
        type: DELEGATE_MOCK_LIST_CHANNEL,
        workspaceId,
      });
      expect(listed.mocks.map((each) => [each.mockUid, each.valuesBy])).toEqual([[MOCK.uid, { you: true }]]);
    },
    TEST_TIMEOUT_MS,
  );

  it('answers the mock at its path, its routes written from the root, as no site’s page', async () => {
    const reply = await fetch(`${address}/notes`);
    expect([reply.status, await reply.text()]).toEqual([200, NOTES]);
    expect(reply.headers.get('content-security-policy')).toBe(ISOLATION);
  });

  it('answers a path that names no mock as a wrong address, and nothing of a mock on the app’s own port', async () => {
    const wrong = await fetch(`${origin}/notes-00000000/notes`);
    expect([wrong.status, await wrong.json()]).toEqual([404, { error: 'No mock runs at this address' }]);
    expect(wrong.headers.get('content-security-policy')).toBe(ISOLATION);
    const onTheApp = await fetch(`http://127.0.0.1:${server.port}${new URL(address).pathname}/notes`);
    expect(onTheApp.status).not.toBe(200);
    expect(await onTheApp.text()).not.toBe(NOTES);
  });

  it(
    'stops the mock: its address is then a wrong one',
    async () => {
      const stopped = await wire.call<{ success: boolean }>({
        type: DELEGATE_MOCK_STOP_CHANNEL,
        workspaceId,
        mockUid: MOCK.uid,
      });
      expect(stopped).toEqual({ success: true });
      expect((await fetch(`${address}/notes`)).status).toBe(404);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'answers the same mock at the same address after a restart',
    async () => {
      wire.close();
      server = await server.restart();
      wire = await server.openWire();
      expect((await fetch(`${address}/notes`)).status).toBe(404);
      expect((await start(wire, workspaceId)).address).toBe(address);
      expect((await fetch(`${address}/notes`)).status).toBe(200);
    },
    START_TIMEOUT_MS,
  );
});

describe.skipIf(!existsSync(BUILT_SERVER))('a built server others reach, with no address stated for mocks', () => {
  let server: BuiltServer;
  let wire: Wire;
  let doorPort: number;

  beforeAll(async () => {
    doorPort = await freePort();
    server = await startBuiltServer({ everyAddress: true, env: { OH_DAEMON_MOCKS_PORT: String(doorPort) } });
    wire = await server.openWire();
  }, START_TIMEOUT_MS);

  afterAll(async () => {
    wire.close();
    await server.stop();
  });

  it('says at its start that it takes no mock, and why', () => {
    expect(startLine(server)).toContain(
      ', mocks at no address (mocksAddress is not set) — this server takes no mock, ',
    );
  });

  it('says to whoever connects that it runs mocks and has no address for them', () => {
    expect(wire.welcome.mocks).toEqual({ address: null });
    expect('runsMocks' in wire.welcome).toBe(false);
  });

  it('is read by a joiner as a server with no address for its mocks', async () => {
    expect(await joinerReads(wire.welcome)).toEqual({ runsMocks: false, said: { address: null } });
  });

  it('opens no door', async () => {
    expect(await listens(doorPort)).toBe(false);
  });
});
