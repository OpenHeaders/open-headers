/**
 * A server's egress rule on the BUILT server (`dist/main.js`) with a
 * default config: no list, no switch. Rigs on this machine count what
 * reached them, so a refusal is seen to come before the wire.
 *
 * The start says no private address is allowed. Every written form of
 * the server's own machine, the metadata address and a private address
 * are refused in the rule's sentence with no connection accepted
 * anywhere — as a person's send, as a script's send (the sentence is
 * its call's failure) and as a WebSocket, an MQTT stream, a gRPC stream
 * and a gRPC call. Each refused dial is one line of the log.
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
  invokeGrpc,
  LOOPBACK_BY_NAME,
  METADATA_ADDRESS,
  metadata,
  mqtt,
  notAllowed,
  OWN,
  ownMachine,
  refusal,
  refusedDials,
  runScript,
  type SessionKind,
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
import { BUILT_SERVER, type BuiltServer, startBuiltServer } from '../built-server/start';
import type { Wire } from '../built-server/wire';

describe.skipIf(!existsSync(BUILT_SERVER))("a built server's egress rule, with a default config", () => {
  let stand: Stand;
  let server: BuiltServer;
  let workspaceId: string;
  let wire: Wire;

  beforeAll(async () => {
    stand = await standRigs();
    server = await startBuiltServer();
    workspaceId = await workspaceOf(server);
    wire = await server.openWire();
  }, START_TIMEOUT_MS);

  afterAll(async () => {
    wire.close();
    await server.stop();
    await closeRigs(stand);
  });

  it('says at its start that no private address is allowed, and warns of no switch', () => {
    expect(startLine(server)).toMatch(/, private addresses allowed: none$/);
    expect(server.logLines().join('\n')).not.toContain('egress.allowOwnMachine');
  });

  const loopback = [ownMachine('127.0.0.1')];
  const sends: Array<[form: string, fields: () => Fields, says: () => string[]]> = [
    ['loopback by number', () => ({ url: `http://127.0.0.1:${stand.web.port}/` }), () => loopback],
    ['localhost by name', () => ({ url: `http://localhost:${stand.web.port}/` }), () => LOOPBACK_BY_NAME],
    ['loopback as one decimal number', () => ({ url: `http://2130706433:${stand.web.port}/` }), () => loopback],
    ['loopback in hex', () => ({ url: `http://0x7f000001:${stand.web.port}/` }), () => loopback],
    ['loopback in octal', () => ({ url: `http://0177.0.0.1:${stand.web.port}/` }), () => loopback],
    ['loopback in its short form', () => ({ url: `http://127.1:${stand.web.port}/` }), () => loopback],
    ['the unspecified address', () => ({ url: `http://0.0.0.0:${stand.web.port}/` }), () => [ownMachine('0.0.0.0')]],
    ['IPv6 loopback', () => ({ url: `http://[::1]:${stand.web6.port}/` }), () => [ownMachine('::1')]],
    ['the IPv6 unspecified address', () => ({ url: `http://[::]:${stand.web6.port}/` }), () => [ownMachine('::')]],
    [
      'loopback mapped into IPv6',
      () => ({ url: `http://[::ffff:127.0.0.1]:${stand.web.port}/` }),
      () => [ownMachine('::ffff:7f00:1')],
    ],
    [
      'an outside name the request pins to loopback',
      () => ({ url: `http://outside.openheaders.io:${stand.web.port}/`, resolveToAddress: '127.0.0.1' }),
      () => loopback,
    ],
    ['loopback over TLS by name', () => ({ url: `https://localhost:${stand.silent.port}/` }), () => LOOPBACK_BY_NAME],
    [
      'loopback over HTTP/2 with prior knowledge',
      () => ({ url: `http://127.0.0.1:${stand.grpc.port}/`, httpVersion: '2-prior-knowledge' }),
      () => loopback,
    ],
    ['its own port', () => ({ url: `http://127.0.0.1:${server.port}/healthz` }), () => loopback],
    [
      'a local socket the request names',
      () => ({ url: 'http://outside.openheaders.io/', unixSocketPath: stand.socket.socketPath }),
      () => [ownMachine(stand.socket.socketPath)],
    ],
    [
      'an outside name through a proxy the request names on loopback by number',
      () => ({ url: 'http://outside.openheaders.io/', ...throughProxy(`http://127.0.0.1:${stand.silent.port}`) }),
      () => loopback,
    ],
    [
      'an outside name through a proxy the request names on loopback by name',
      () => ({ url: 'http://outside.openheaders.io/', ...throughProxy(`http://localhost:${stand.silent.port}`) }),
      () => LOOPBACK_BY_NAME,
    ],
    [
      'an outside name through a SOCKS proxy the request names on loopback',
      () => ({ url: 'http://outside.openheaders.io/', ...throughProxy(`socks5://localhost:${stand.silent.port}`) }),
      () => LOOPBACK_BY_NAME,
    ],
    [
      'the metadata address',
      () => ({ url: `http://${METADATA_ADDRESS}/latest/meta-data/` }),
      () => [metadata(METADATA_ADDRESS)],
    ],
    [
      'the metadata address in hex',
      () => ({ url: 'http://0xa9fea9fe/latest/meta-data/' }),
      () => [metadata(METADATA_ADDRESS)],
    ],
    ['a private address', () => ({ url: `http://${UNLISTED}:9/` }), () => [notAllowed(UNLISTED)]],
  ];

  for (const [form, fields, says] of sends) {
    it(
      `refuses a send to ${form}, before any connection`,
      async () => {
        const before = seen(stand);
        const answer = await send(server, fields());
        expect(answer.sent).toBe(false);
        expect(says()).toContain(answer.error);
        expect(seen(stand)).toEqual(before);
      },
      TEST_TIMEOUT_MS,
    );
  }

  it.skipIf(OWN === null)(
    "refuses a send to this machine's private address, before any connection",
    async () => {
      const before = seen(stand);
      const answer = await send(server, { url: `http://${OWN?.address}:${stand.own?.port}/` });
      expect(answer).toMatchObject({ sent: false, error: ownMachine(OWN?.address ?? '') });
      expect(seen(stand)).toEqual(before);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    "tells a script the rule's sentence as its send's failure, and fails the script that did not catch it",
    async () => {
      const before = seen(stand);
      const { run } = await runScript(server, `http://${UNLISTED}:9/scripted`, [
        'const tried = async (url) => {',
        "  try { const answer = await oh.sendRequest({ method: 'GET', url }); console.log('answered ' + answer.status); }",
        '  catch (err) { console.log(err.message); }',
        '};',
        `await tried('http://127.0.0.1:${stand.web.port}/from-script');`,
        `await tried('http://127.0.0.1:${server.port}/healthz');`,
        `await tried('http://${METADATA_ADDRESS}/latest/meta-data/');`,
        `await tried('http://${UNLISTED}:9/');`,
        `await oh.sendRequest({ method: 'GET', url: 'http://[::1]:${stand.web6.port}/uncaught' });`,
      ]);
      expect(said(run)).toEqual([
        `oh.sendRequest failed: ${ownMachine('127.0.0.1')}`,
        `oh.sendRequest failed: ${ownMachine('127.0.0.1')}`,
        `oh.sendRequest failed: ${metadata(METADATA_ADDRESS)}`,
        `oh.sendRequest failed: ${notAllowed(UNLISTED)}`,
      ]);
      expect(run?.succeeded).toBe(false);
      expect(run?.error?.message).toBe(`oh.sendRequest failed: ${ownMachine('::1')}`);
      expect(seen(stand)).toEqual(before);
    },
    TEST_TIMEOUT_MS,
  );

  const sessions: Array<[form: string, kind: SessionKind, request: () => Fields, says: () => string[]]> = [
    [
      'a WebSocket to loopback by number',
      'delegateWsOpen',
      () => webSocket(`ws://127.0.0.1:${stand.web.port}/session`),
      () => loopback,
    ],
    [
      'a WebSocket to localhost by name',
      'delegateWsOpen',
      () => webSocket(`ws://localhost:${stand.web.port}/session`),
      () => LOOPBACK_BY_NAME,
    ],
    [
      'a WebSocket over TLS to loopback',
      'delegateWsOpen',
      () => webSocket(`wss://127.0.0.1:${stand.silent.port}/session`),
      () => loopback,
    ],
    [
      'a WebSocket to a local socket the request names',
      'delegateWsOpen',
      () => webSocket('ws://outside.openheaders.io/session', { unixSocketPath: stand.socket.socketPath }),
      () => [ownMachine(stand.socket.socketPath)],
    ],
    [
      'a WebSocket through a proxy the request names on loopback',
      'delegateWsOpen',
      () => webSocket('ws://outside.openheaders.io/session', throughProxy(`http://127.0.0.1:${stand.silent.port}`)),
      () => loopback,
    ],
    [
      'a WebSocket to the metadata address',
      'delegateWsOpen',
      () => webSocket(`ws://${METADATA_ADDRESS}/latest`),
      () => [metadata(METADATA_ADDRESS)],
    ],
    [
      'an MQTT stream to loopback by number',
      'delegateMqttOpen',
      () => mqtt(`mqtt://127.0.0.1:${stand.silent.port}`),
      () => loopback,
    ],
    [
      'an MQTT stream over TLS to localhost by name',
      'delegateMqttOpen',
      () => mqtt(`mqtts://localhost:${stand.silent.port}`),
      () => LOOPBACK_BY_NAME,
    ],
    [
      'an MQTT stream over WebSocket to loopback',
      'delegateMqttOpen',
      () => mqtt(`ws://127.0.0.1:${stand.web.port}/mqtt`),
      () => loopback,
    ],
    [
      'an MQTT stream to a private address',
      'delegateMqttOpen',
      () => mqtt(`mqtt://${UNLISTED}:1883`),
      () => [notAllowed(UNLISTED)],
    ],
    [
      'a gRPC stream to loopback by number',
      'delegateGrpcOpen',
      () => grpc(`127.0.0.1:${stand.grpc.port}`),
      () => loopback,
    ],
    [
      'a gRPC stream to localhost by name',
      'delegateGrpcOpen',
      () => grpc(`localhost:${stand.grpc.port}`),
      () => LOOPBACK_BY_NAME,
    ],
    [
      'a gRPC stream to a local socket the request names',
      'delegateGrpcOpen',
      () => grpc('outside.openheaders.io:50051', { unixSocketPath: stand.socket.socketPath }),
      () => [ownMachine(stand.socket.socketPath)],
    ],
    [
      'a gRPC stream to the metadata address',
      'delegateGrpcOpen',
      () => grpc(`${METADATA_ADDRESS}:50051`),
      () => [metadata(METADATA_ADDRESS)],
    ],
  ];

  for (const [form, kind, request, says] of sessions) {
    it(
      `refuses ${form}, before any connection`,
      async () => {
        const before = seen(stand);
        expect(says()).toContain(await refusal(wire, await dial(wire, workspaceId, kind, request())));
        expect(seen(stand)).toEqual(before);
      },
      TEST_TIMEOUT_MS,
    );
  }

  const calls: Array<[form: string, request: () => Fields, says: string]> = [
    ['loopback by number', () => grpc(`127.0.0.1:${stand.grpc.port}`), ownMachine('127.0.0.1')],
    [
      'an outside name the request pins to loopback',
      () => grpc(`outside.openheaders.io:${stand.grpc.port}`, { resolveToAddress: '127.0.0.1' }),
      ownMachine('127.0.0.1'),
    ],
    ['a private address', () => grpc(`${UNLISTED}:50051`), notAllowed(UNLISTED)],
  ];

  for (const [form, request, says] of calls) {
    it(
      `refuses a gRPC call to ${form}, before any connection`,
      async () => {
        const before = seen(stand);
        expect(await invokeGrpc(wire, workspaceId, request())).toMatchObject({ success: false, error: says });
        expect(seen(stand)).toEqual(before);
      },
      TEST_TIMEOUT_MS,
    );
  }

  it(
    'writes one line of its log for each refused dial: the address and why, a socket by its quoted path',
    async () => {
      // Addresses no other leg dials, so the lines are these four sends' own.
      await send(server, { url: 'http://127.0.0.9:9/' });
      await send(server, { url: 'http://169.254.10.10/' });
      await send(server, { url: 'http://10.9.8.7:9/' });
      await send(server, { url: 'http://outside.openheaders.io/', unixSocketPath: '/var/run/oh-built-suite.sock' });
      const marks = ['127.0.0.9', '169.254.10.10', '10.9.8.7', 'oh-built-suite.sock'];
      await expect
        .poll(() => refusedDials(server).filter((line) => marks.some((mark) => line.includes(mark))))
        .toEqual([
          "WARN  [egress] refused a dial to 127.0.0.9 — this server's own machine",
          'WARN  [egress] refused a dial to 169.254.10.10 — a link-local or cloud metadata address',
          'WARN  [egress] refused a dial to 10.9.8.7 — a private address egress.allowPrivate does not list',
          'WARN  [egress] refused a dial to "/var/run/oh-built-suite.sock" — this server\'s own machine',
        ]);
    },
    TEST_TIMEOUT_MS,
  );
});
