/**
 * A server's egress rule on the BUILT server (`dist/main.js`) with the
 * own-machine switch on (`--egress-allow-own-machine`), as every rig of
 * this repo that starts a built server has it.
 *
 * The start warns. This machine is reached — by a send to loopback, to
 * its private address and to a local socket, by a script's send, by a
 * WebSocket, an MQTT stream and a gRPC call. Nothing else is lifted:
 * the metadata address and a private address are refused as before, at
 * a redirect's second hop too, and under a local socket the address
 * and the proxy a request writes are still held. A dial that went
 * leaves no line in the log.
 *
 * Skips when the server has not been built
 * (`pnpm --filter @openheaders/daemon build`).
 */

import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  closeRigs,
  dial,
  type Fields,
  grpc,
  hop,
  invokeGrpc,
  METADATA_ADDRESS,
  metadata,
  mqtt,
  notAllowed,
  OWN,
  reached,
  refusal,
  refusedDials,
  runScript,
  START_TIMEOUT_MS,
  type Stand,
  said,
  seen,
  send,
  standRigs,
  startLine,
  TEST_TIMEOUT_MS,
  throughProxy,
  UNLISTED,
  webSocket,
  workspaceOf,
} from '../built-server/egress-legs';
import { LANDED, type Rig } from '../built-server/rigs';
import { BUILT_SERVER, type BuiltServer, startBuiltServer } from '../built-server/start';
import type { Wire } from '../built-server/wire';

const WARNING =
  'sends may reach this machine itself (egress.allowOwnMachine) — whoever can make this server send can reach ' +
  'what listens here; for a test rig or a server on your own machine, never one that others sign in to';

describe.skipIf(!existsSync(BUILT_SERVER))("a built server's egress rule, with the own-machine switch on", () => {
  let stand: Stand;
  let server: BuiltServer;
  let workspaceId: string;
  let wire: Wire;

  beforeAll(async () => {
    stand = await standRigs();
    server = await startBuiltServer({ args: ['--egress-allow-own-machine'] });
    workspaceId = await workspaceOf(server);
    wire = await server.openWire();
  }, START_TIMEOUT_MS);

  afterAll(async () => {
    wire.close();
    await server.stop();
    await closeRigs(stand);
  });

  it('warns at its start that sends may reach this machine, and still lists no private address', () => {
    expect(startLine(server)).toMatch(/, private addresses allowed: none$/);
    const warned = server.logLines().filter((line) => line.includes('egress.allowOwnMachine'));
    expect(warned).toHaveLength(1);
    expect(warned[0]?.slice(warned[0].indexOf(' ') + 1)).toBe(`WARN  [oh-daemon] ${WARNING}`);
  });

  const reaches: Array<[form: string, rig: () => Rig | null, fields: () => Fields]> = [
    ['loopback by number', () => stand.web, () => ({ url: `http://127.0.0.1:${stand.web.port}/` })],
    ['localhost by name', () => stand.web, () => ({ url: `http://localhost:${stand.web.port}/` })],
    ['IPv6 loopback', () => stand.web6, () => ({ url: `http://[::1]:${stand.web6.port}/` })],
    [
      'a local socket the request names',
      () => stand.socket,
      () => ({ url: 'http://outside.openheaders.io/', unixSocketPath: stand.socket.socketPath }),
    ],
  ];

  for (const [form, rig, fields] of reaches) {
    it(
      `reaches ${form}`,
      async () => {
        const before = rig()?.seen().requests ?? 0;
        const answer = await send(server, fields());
        expect(answer).toMatchObject({ sent: true, response: { status: 200, body: LANDED } });
        expect(rig()?.seen().requests).toBe(before + 1);
      },
      TEST_TIMEOUT_MS,
    );
  }

  it.skipIf(OWN === null)(
    "reaches this machine's private address",
    async () => {
      const before = stand.own?.seen().requests ?? 0;
      const answer = await send(server, { url: `http://${OWN?.address}:${stand.own?.port}/` });
      expect(answer).toMatchObject({ sent: true, response: { status: 200, body: LANDED } });
      expect(stand.own?.seen().requests).toBe(before + 1);
    },
    TEST_TIMEOUT_MS,
  );

  const refused: Array<[form: string, fields: () => Fields, says: string]> = [
    [
      'the metadata address',
      () => ({ url: `http://${METADATA_ADDRESS}/latest/meta-data/` }),
      metadata(METADATA_ADDRESS),
    ],
    ['a private address', () => ({ url: `http://${UNLISTED}:9/` }), notAllowed(UNLISTED)],
    [
      'a local socket under an address that is the metadata address',
      () => ({ url: `http://${METADATA_ADDRESS}/`, unixSocketPath: stand.socket.socketPath }),
      metadata(METADATA_ADDRESS),
    ],
    [
      'this machine through a proxy the request names at the metadata address',
      () => ({ url: `http://127.0.0.1:${stand.web.port}/`, ...throughProxy(`http://${METADATA_ADDRESS}:3128`) }),
      metadata(METADATA_ADDRESS),
    ],
  ];

  for (const [form, fields, says] of refused) {
    it(
      `still refuses a send to ${form}, before any connection`,
      async () => {
        const before = seen(stand);
        expect(await send(server, fields())).toMatchObject({ sent: false, error: says });
        expect(seen(stand)).toEqual(before);
      },
      TEST_TIMEOUT_MS,
    );
  }

  it(
    'follows a redirect that lands on this machine',
    async () => {
      const before = stand.web.seen().requests;
      const to = `http://127.0.0.1:${stand.web.port}/landed`;
      const answer = await send(server, { url: `http://${hop(stand.web.port, to)}`, followRedirects: true });
      expect(answer).toMatchObject({ sent: true, response: { status: 200, body: LANDED } });
      expect(stand.web.seen().requests).toBe(before + 2);
    },
    TEST_TIMEOUT_MS,
  );

  const hops: Array<[form: string, to: string, says: string]> = [
    ['the metadata address', `http://${METADATA_ADDRESS}/latest/`, metadata(METADATA_ADDRESS)],
    ['a private address', `http://${UNLISTED}:9/`, notAllowed(UNLISTED)],
  ];

  for (const [form, to, says] of hops) {
    it(
      `refuses a redirect's hop to ${form}: the first hop's one request, then the sentence`,
      async () => {
        const before = stand.web.seen().requests;
        const answer = await send(server, { url: `http://${hop(stand.web.port, to)}`, followRedirects: true });
        expect(answer).toMatchObject({ sent: false, error: says });
        expect(stand.web.seen().requests).toBe(before + 1);
      },
      TEST_TIMEOUT_MS,
    );
  }

  it(
    "answers a script's send to this machine, and tells it the sentence of one to the metadata address",
    async () => {
      const { run, status } = await runScript(server, `http://127.0.0.1:${stand.web.port}/scripted`, [
        `const own = await oh.sendRequest({ method: 'GET', url: 'http://127.0.0.1:${stand.web.port}/from-script' });`,
        "console.log('answered ' + own.status);",
        `try { await oh.sendRequest({ method: 'GET', url: 'http://${METADATA_ADDRESS}/' }); console.log('SENT'); }`,
        'catch (err) { console.log(err.message); }',
      ]);
      expect(said(run)).toEqual(['answered 200', `oh.sendRequest failed: ${metadata(METADATA_ADDRESS)}`]);
      expect(run?.succeeded).toBe(true);
      expect(status).toBe(200);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'opens a WebSocket to this machine',
    async () => {
      const before = stand.web.seen().connections;
      const request = webSocket(`ws://127.0.0.1:${stand.web.port}/session`);
      const first = await reached(wire, await dial(wire, workspaceId, 'delegateWsOpen', request), 'open');
      expect(first?.kind).toBe('open');
      expect(stand.web.seen().connections).toBe(before + 1);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    "refuses a WebSocket's redirect to the metadata address: the first hop's one connection, then the sentence",
    async () => {
      const before = stand.web.seen().connections;
      const to = `http://${METADATA_ADDRESS}/latest`;
      const request = webSocket(`ws://${hop(stand.web.port, to)}`, { followRedirects: true });
      expect(await refusal(wire, await dial(wire, workspaceId, 'delegateWsOpen', request))).toBe(
        metadata(METADATA_ADDRESS),
      );
      expect(stand.web.seen().connections).toBe(before + 1);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    "lets an MQTT stream's dial reach this machine, and refuses one to the metadata address",
    async () => {
      const before = stand.silent.seen().connections;
      const request = mqtt(`mqtt://127.0.0.1:${stand.silent.port}`);
      const first = await reached(wire, await dial(wire, workspaceId, 'delegateMqttOpen', request), 'connect');
      expect(first?.kind).toBe('connect');
      expect(stand.silent.seen().connections).toBe(before + 1);
      const refusedDial = await dial(wire, workspaceId, 'delegateMqttOpen', mqtt(`mqtt://${METADATA_ADDRESS}:1883`));
      expect(await refusal(wire, refusedDial)).toBe(metadata(METADATA_ADDRESS));
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'answers a gRPC call to this machine, and refuses one to the metadata address',
    async () => {
      const before = stand.grpc.seen().requests;
      expect(await invokeGrpc(wire, workspaceId, grpc(`127.0.0.1:${stand.grpc.port}`))).toMatchObject({
        success: true,
        response: { httpStatus: 200 },
      });
      expect(stand.grpc.seen().requests).toBe(before + 1);
      expect(await invokeGrpc(wire, workspaceId, grpc(`${METADATA_ADDRESS}:50051`))).toMatchObject({
        success: false,
        error: metadata(METADATA_ADDRESS),
      });
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'writes no line of its log for a dial that went, and one for the refused dial after it',
    async () => {
      await send(server, { url: `http://127.0.0.1:${stand.web.port}/quiet` });
      await send(server, { url: 'http://169.254.20.20/' });
      // The refused dial's line came after every line of a dial before it.
      await expect
        .poll(() => refusedDials(server).filter((line) => line.includes('169.254.20.20')))
        .toEqual(['WARN  [egress] refused a dial to 169.254.20.20 — a link-local or cloud metadata address']);
      expect(refusedDials(server).filter((line) => line.includes('own machine'))).toEqual([]);
    },
    TEST_TIMEOUT_MS,
  );
});
