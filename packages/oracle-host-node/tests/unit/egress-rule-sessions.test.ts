/**
 * Session dials under a host's egress rule — a WebSocket, a gRPC call,
 * an MQTT stream and the certificate probe, over live local rigs. A
 * listener that counts the connections it accepted is the proof a
 * refusal came before the wire. The rule is handed to each transport —
 * the process-wide registry stays empty, but for the cases that are
 * about it.
 */

import * as http from 'node:http';
import * as http2 from 'node:http2';
import * as net from 'node:net';
import * as tls from 'node:tls';
import { readGrpcFrames, writeGrpcFrame } from '@openheaders/core/proto';
import type { GrpcTransportRequest } from '@openheaders/oracle/live/grpc-exec/transport';
import type { MqttTransportRequest } from '@openheaders/oracle/live/mqtt-exec/transport';
import type { WsProxyRoute, WsTransportRequest } from '@openheaders/oracle/live/ws-exec/transport';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocketServer } from 'ws';
import { mintLeafCertificate, mintProxyCa } from '../../src/daemon/proxy/ca-store';
import { EMPTY_PRIVATE_ALLOW_LIST } from '../../src/live/egress-rule/private-allow-list';
import { EgressRefusedError } from '../../src/live/egress-rule/refusal';
import { registerEgressRule } from '../../src/live/egress-rule/registry';
import { createEgressRule, type EgressRefusalKind, type EgressRule } from '../../src/live/egress-rule/rule';
import { createNodeGrpcTransport } from '../../src/live/node-grpc-transport';
import { createNodeMqttTransport } from '../../src/live/node-mqtt-transport';
import { createNodeWsTransport } from '../../src/live/node-ws-transport';
import { probeServerCertificate } from '../../src/live/probe-server-certificate';
import type { SystemProxyResolver } from '../../src/live/system-proxy/types';
import { listenPort, startConnectProxy, startSocks5Proxy } from './request-transport/connect-proxy-rig';

/** The rule of a server whose administrator listed nothing. */
const closedRule = createEgressRule(EMPTY_PRIVATE_ALLOW_LIST);

interface RigRule extends EgressRule {
  /** Every address the rule was asked about, in order. */
  asked: string[];
}

/**
 * The closed rule with this rig's IPv4 loopback let through, as a list
 * lets a private range through — loopback is the one address a rig can
 * listen on everywhere, and the real rule never lets it through.
 */
function loopbackOpenRule(): RigRule {
  const asked: string[] = [];
  return {
    mark: 'rig-loopback-open',
    asked,
    refusalFor: (address) => {
      asked.push(address);
      return address === '127.0.0.1' ? undefined : closedRule.refusalFor(address);
    },
  };
}

const sentenceOf = (kind: EgressRefusalKind, address: string): string => new EgressRefusedError(kind, address).message;

/** The whole of a refusal's sentence for this machine, whichever of its
 *  addresses a name resolved to first — nothing before it, nothing after. */
const OWN_MACHINE = /^This server does not send to its own machine \([0-9a-f:.]+\)\.$/;

/** The operator's own proxy: what the system plane answers. */
const operatorsProxy = (url: string): SystemProxyResolver => ({
  resolve: () => Promise.resolve({ entries: [{ kind: 'proxy', url }], source: 'system' }),
});

interface Listener {
  port: number;
  accepted(): number;
  close(): Promise<void>;
}

function counted(server: net.Server): { accepted: () => number; close: () => Promise<void> } {
  let accepted = 0;
  const sockets = new Set<net.Socket>();
  server.on('connection', (socket: net.Socket) => {
    accepted += 1;
    sockets.add(socket);
    socket.on('error', () => {});
  });
  return {
    accepted: () => accepted,
    close: () =>
      new Promise<void>((resolve) => {
        for (const socket of sockets) socket.destroy();
        server.close(() => resolve());
      }),
  };
}

/** A listener that only counts: where a refused dial would have landed. */
async function startCounter(): Promise<Listener> {
  const server = net.createServer();
  const counter = counted(server);
  return { port: await listenPort(server), ...counter };
}

/** A WebSocket server that says `landed` to whoever opens a session. */
async function startWsLanding(): Promise<Listener> {
  const server = http.createServer((_req, res) => res.writeHead(426).end());
  const counter = counted(server);
  const wss = new WebSocketServer({ server, handleProtocols: (protocols) => protocols.values().next().value ?? false });
  wss.on('connection', (socket) => socket.send('landed'));
  return { port: await listenPort(server), ...counter };
}

/** An HTTP server that answers every handshake with a 302 to `to`. */
async function startWsHop(to: string): Promise<Listener> {
  const server = http.createServer((_req, res) => res.writeHead(302, { location: to }).end());
  const counter = counted(server);
  return { port: await listenPort(server), ...counter };
}

/** A gRPC server over cleartext HTTP/2 that echoes each call's frames. */
async function startGrpcEcho(): Promise<Listener> {
  const server = http2.createServer();
  server.on('stream', (stream) => {
    const parts: Buffer[] = [];
    stream.on('error', () => {});
    stream.on('data', (chunk: Buffer) => parts.push(chunk));
    stream.on('end', () => {
      stream.respond({ ':status': 200, 'content-type': 'application/grpc+proto' }, { waitForTrailers: true });
      stream.on('wantTrailers', () => stream.sendTrailers({ 'grpc-status': '0' }));
      for (const frame of readGrpcFrames(new Uint8Array(Buffer.concat(parts))).frames) {
        stream.write(Buffer.from(writeGrpcFrame(frame.data)));
      }
      stream.end();
    });
  });
  const counter = counted(server);
  return { port: await listenPort(server), ...counter };
}

function keyPem(pkcs8B64: string): string {
  const body = pkcs8B64.match(/.{1,64}/g)?.join('\n') ?? pkcs8B64;
  return `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----\n`;
}

/** A TLS listener with a self-minted leaf: the handshake is all the
 *  probe asks of it. */
async function startTlsListener(): Promise<Listener> {
  const leaf = await mintLeafCertificate(await mintProxyCa(), ['127.0.0.1']);
  const server = tls.createServer({ key: keyPem(leaf.privateKeyPkcs8B64), cert: leaf.certPem });
  const counter = counted(server);
  return { port: await listenPort(server), ...counter };
}

const closers: Array<() => Promise<void>> = [];
async function rig<T extends { close(): Promise<void> }>(starting: Promise<T>): Promise<T> {
  const started = await starting;
  closers.push(() => started.close());
  return started;
}

afterEach(async () => {
  registerEgressRule(null);
  for (const close of closers.splice(0).reverse()) await close();
});

// ── One dial of each kind, settled into what a case reads.

interface WsDial {
  opened: boolean;
  read?: string;
  route?: WsProxyRoute;
  error?: string;
  advice?: string;
}

type WsKnobs = Partial<Omit<WsTransportRequest, 'url' | 'headers' | 'subprotocols'>>;

function wsDial(
  transport: ReturnType<typeof createNodeWsTransport>,
  url: string,
  knobs: WsKnobs = {},
): Promise<WsDial> {
  return new Promise<WsDial>((resolve) => {
    const seen: WsDial = { opened: false };
    const writer = transport.connect(
      { url, headers: [], subprotocols: [], timeoutMs: 5000, ...knobs },
      {
        onOpen: (_protocol, _extensions, route) => {
          seen.opened = true;
          if (route !== undefined) seen.route = route;
        },
        onMessage: ({ data }) => {
          seen.read = new TextDecoder().decode(data);
          writer.close(1000, 'done');
        },
        onClose: () => {},
        onEnd: (error) => {
          if (error !== undefined) seen.error = error.message;
          if (error?.advice !== undefined) seen.advice = error.advice;
          resolve(seen);
        },
      },
    );
  });
}

const ws = (
  rule: EgressRule | null,
  url: string,
  knobs: WsKnobs = {},
  systemProxy: SystemProxyResolver | null = null,
): Promise<WsDial> => wsDial(createNodeWsTransport({ systemProxy, egressRule: rule }), url, knobs);

const grpcCall = (authority: string, overrides: Partial<GrpcTransportRequest> = {}): GrpcTransportRequest => ({
  authority,
  tls: false,
  path: '/library.v1.Library/GetBook',
  metadata: [],
  message: new Uint8Array([0x0a, 0x03, 0x61, 0x62, 0x63]),
  maxBodyBytes: 64 * 1024,
  timeoutMs: 5000,
  ...overrides,
});

/** A unary call's outcome: its HTTP status, or the sentence it failed in. */
function unary(
  rule: EgressRule | null,
  request: GrpcTransportRequest,
  systemProxy: SystemProxyResolver | null = null,
): Promise<number | string> {
  return createNodeGrpcTransport({ systemProxy, egressRule: rule })
    .invoke(request)
    .then(
      (response) => response.httpStatus,
      (err: unknown) => (err instanceof Error ? err.message : String(err)),
    );
}

/** A streaming call's outcome: the head's status, or the sentence it ended in. */
function streamed(rule: EgressRule | null, request: GrpcTransportRequest): Promise<number | string> {
  const transport = createNodeGrpcTransport({ systemProxy: null, egressRule: rule });
  const openStream = transport.openStream;
  if (openStream === undefined) throw new Error('openStream missing');
  const { message, maxBodyBytes: _maxBodyBytes, ...head } = request;
  return new Promise((resolve) => {
    let status = 0;
    const writer = openStream.call(transport, head, {
      onHead: (httpStatus) => {
        status = httpStatus;
      },
      onData: () => {},
      onTrailers: () => {},
      onEnd: (error) => resolve(error !== undefined ? error.message : status),
    });
    writer.sendMessage(message);
    writer.halfClose();
  });
}

interface MqttDial {
  connected: boolean;
  route?: WsProxyRoute;
  error?: string;
}

function mqtt(
  rule: EgressRule | null,
  url: string,
  knobs: Partial<MqttTransportRequest> = {},
  systemProxy: SystemProxyResolver | null = null,
): Promise<MqttDial> {
  return new Promise<MqttDial>((resolve) => {
    const seen: MqttDial = { connected: false };
    const writer = createNodeMqttTransport({ systemProxy, egressRule: rule }).connect(
      { url, timeoutMs: 5000, ...knobs },
      {
        onConnect: (route) => {
          seen.connected = true;
          if (route !== undefined) seen.route = route;
          writer.end();
        },
        onData: () => {},
        onEnd: (error) => {
          if (error !== undefined) seen.error = error.message;
          resolve(seen);
        },
      },
    );
  });
}

/** This machine, as a `ws:` or an `http:` URL canonicalises it. */
const OWN_MACHINE_FORMS = ['2130706433', '0x7f000001', '127.1', '0177.0.0.1', '0', '[::1]', '[::ffff:127.0.0.1]'];

describe('a WebSocket under an egress rule — its target', () => {
  it('refuses a target written as a number before any connection', async () => {
    const landing = await rig(startWsLanding());
    const dial = await ws(closedRule, `ws://127.0.0.1:${landing.port}/session`);
    expect(dial).toEqual({ opened: false, error: sentenceOf('own-machine', '127.0.0.1') });
    expect(landing.accepted()).toBe(0);
  });

  it.each(OWN_MACHINE_FORMS)('refuses this machine written as %s', async (host) => {
    const landing = await rig(startWsLanding());
    const dial = await ws(closedRule, `ws://${host}:${landing.port}/session`);
    expect(dial.error).toMatch(OWN_MACHINE);
    expect(landing.accepted()).toBe(0);
  });

  it('refuses a metadata address and a private one, each in its own sentence', async () => {
    expect((await ws(closedRule, 'ws://169.254.169.254/latest')).error).toBe(sentenceOf('metadata', '169.254.169.254'));
    expect((await ws(closedRule, 'wss://10.9.8.7/internal')).error).toBe(sentenceOf('private', '10.9.8.7'));
  });

  it.each(['ws', 'wss'])(
    'refuses a name that resolves to this machine, at the dial’s own resolution: %s',
    async (scheme) => {
      const landing = await rig(startWsLanding());
      const dial = await ws(closedRule, `${scheme}://localhost:${landing.port}/session`);
      expect(dial.opened).toBe(false);
      expect(dial.error).toMatch(OWN_MACHINE);
      expect(dial.advice).toBeUndefined();
      expect(landing.accepted()).toBe(0);
    },
  );

  it('opens a session to an address the rule lets through', async () => {
    const landing = await rig(startWsLanding());
    const dial = await ws(loopbackOpenRule(), `ws://127.0.0.1:${landing.port}/session`);
    expect(dial).toEqual({ opened: true, read: 'landed' });
    expect(landing.accepted()).toBe(1);
  });

  it('refuses a local socket the request names', async () => {
    const dial = await ws(loopbackOpenRule(), 'ws://ws.openheaders.io/session', {
      unixSocketPath: '/var/run/rig.sock',
    });
    expect(dial).toEqual({ opened: false, error: sentenceOf('own-machine', '/var/run/rig.sock') });
  });

  it('dials a pin the rule lets through, and refuses one it does not when the dial asks', async () => {
    const landing = await rig(startWsLanding());
    const url = `ws://ws.openheaders.io:${landing.port}/session`;
    expect((await ws(loopbackOpenRule(), url, { resolveToAddress: '127.0.0.1' })).read).toBe('landed');
    expect(landing.accepted()).toBe(1);
    expect((await ws(closedRule, url, { resolveToAddress: '127.0.0.1' })).error).toBe(
      sentenceOf('own-machine', '127.0.0.1'),
    );
    expect((await ws(loopbackOpenRule(), url, { resolveToAddress: '10.9.8.7' })).error).toBe(
      sentenceOf('private', '10.9.8.7'),
    );
    expect(landing.accepted()).toBe(1);
  });
});

describe('a WebSocket under an egress rule — a followed redirect', () => {
  it('ends the connect at a hop to a refused number, in the refusal’s sentence, the first hop reached and no other', async () => {
    const hop = await rig(startWsHop('http://169.254.169.254/latest/meta-data/'));
    const dial = await ws(loopbackOpenRule(), `ws://127.0.0.1:${hop.port}/session`, { followRedirects: true });
    expect(dial).toEqual({ opened: false, error: sentenceOf('metadata', '169.254.169.254') });
    expect(hop.accepted()).toBe(1);
  });

  it('ends it at a hop to this machine in another written form', async () => {
    const landing = await rig(startWsLanding());
    const hop = await rig(startWsHop(`http://[::1]:${landing.port}/session`));
    const dial = await ws(loopbackOpenRule(), `ws://127.0.0.1:${hop.port}/session`, { followRedirects: true });
    expect(dial).toEqual({ opened: false, error: sentenceOf('own-machine', '::1') });
    expect(landing.accepted()).toBe(0);
  });

  it('follows a redirect to an address the rule lets through, asked about every hop', async () => {
    const landing = await rig(startWsLanding());
    const hop = await rig(startWsHop(`http://127.0.0.1:${landing.port}/session`));
    const rule = loopbackOpenRule();
    const dial = await ws(rule, `ws://127.0.0.1:${hop.port}/session`, { followRedirects: true });
    expect(dial).toEqual({ opened: true, read: 'landed' });
    // Each hop, at its dispatch.
    expect(rule.asked).toEqual(['127.0.0.1', '127.0.0.1']);
  });

  it('leaves a redirect that is not followed to the handshake’s own words', async () => {
    const hop = await rig(startWsHop('http://169.254.169.254/latest/meta-data/'));
    const dial = await ws(loopbackOpenRule(), `ws://127.0.0.1:${hop.port}/session`);
    expect(dial.error).toContain('answered the WebSocket handshake with a 302 redirect');
  });
});

describe('a WebSocket under an egress rule — a proxy the request names', () => {
  const kinds = [
    ['a CONNECT proxy', 'http'],
    ['a TLS CONNECT proxy', 'https'],
    ['a SOCKS proxy', 'socks5'],
  ] as const;

  it.each(kinds)('refuses the proxy written as a number: %s', async (_label, scheme) => {
    const proxy = await rig(startCounter());
    const dial = await ws(closedRule, 'ws://api.openheaders.io/session', {
      proxyMode: 'url',
      proxyUrl: `${scheme}://127.0.0.1:${proxy.port}`,
    });
    expect(dial).toEqual({ opened: false, error: sentenceOf('own-machine', '127.0.0.1') });
    expect(proxy.accepted()).toBe(0);
  });

  it.each(kinds)('refuses the proxy written as a name, on its own leg: %s', async (_label, scheme) => {
    const proxy = await rig(startCounter());
    const dial = await ws(closedRule, 'ws://api.openheaders.io/session', {
      proxyMode: 'url',
      proxyUrl: `${scheme}://localhost:${proxy.port}`,
    });
    expect(dial.opened).toBe(false);
    expect(dial.error).toMatch(OWN_MACHINE);
    expect(dial.advice).toBeUndefined();
    expect(proxy.accepted()).toBe(0);
  });

  it('tunnels through a proxy the rule lets through, asked about the target and the proxy', async () => {
    const landing = await rig(startWsLanding());
    const proxy = await rig(startConnectProxy());
    const rule = loopbackOpenRule();
    const dial = await ws(rule, `ws://127.0.0.1:${landing.port}/session`, { proxyMode: 'url', proxyUrl: proxy.url });
    expect(dial).toEqual({ opened: true, read: 'landed', route: { plane: 'request', proxyUrl: proxy.url } });
    expect(proxy.tunnels).toEqual([`127.0.0.1:${landing.port}`]);
    // The proxy as written, then the hop at its dispatch.
    expect(rule.asked).toEqual(['127.0.0.1', '127.0.0.1']);
  });

  it('dials a SOCKS proxy the rule lets through', async () => {
    const landing = await rig(startWsLanding());
    const socks = await rig(startSocks5Proxy());
    const dial = await ws(loopbackOpenRule(), `ws://127.0.0.1:${landing.port}/session`, {
      proxyMode: 'url',
      proxyUrl: socks.url,
    });
    expect(dial.read).toBe('landed');
    expect(socks.targets).toEqual([`127.0.0.1:${landing.port}`]);
  });

  it('still refuses a target written as a number behind such a proxy, and a redirect’s behind a SOCKS proxy', async () => {
    const proxy = await rig(startConnectProxy());
    const refused = await ws(loopbackOpenRule(), 'ws://169.254.169.254/latest', {
      proxyMode: 'url',
      proxyUrl: proxy.url,
    });
    expect(refused.error).toBe(sentenceOf('metadata', '169.254.169.254'));
    expect(proxy.tunnels).toEqual([]);

    const hop = await rig(startWsHop('http://10.9.8.7/internal'));
    const socks = await rig(startSocks5Proxy());
    const redirected = await ws(loopbackOpenRule(), `ws://127.0.0.1:${hop.port}/session`, {
      proxyMode: 'url',
      proxyUrl: socks.url,
      followRedirects: true,
    });
    expect(redirected.error).toBe(sentenceOf('private', '10.9.8.7'));
    expect(socks.targets).toEqual([`127.0.0.1:${hop.port}`]);
  });
});

describe('a WebSocket under an egress rule — the operator’s own proxy', () => {
  it('is never asked about: the session tunnels through it, the target alone checked', async () => {
    const landing = await rig(startWsLanding());
    const proxy = await rig(startConnectProxy());
    const rule = loopbackOpenRule();
    const dial = await ws(rule, `ws://127.0.0.1:${landing.port}/session`, {}, operatorsProxy(proxy.url));
    expect(dial).toEqual({
      opened: true,
      read: 'landed',
      route: { plane: 'system', proxyUrl: proxy.url, source: 'system' },
    });
    expect(proxy.tunnels).toEqual([`127.0.0.1:${landing.port}`]);
    // The hop at its dispatch, and nothing of the proxy.
    expect(rule.asked).toEqual(['127.0.0.1']);
  });

  it('is dialed by name with no lookup of the rule’s on its leg', async () => {
    const landing = await rig(startWsLanding());
    const proxy = await rig(startConnectProxy());
    const byName = `http://localhost:${new URL(proxy.url).port}`;
    const dial = await ws(loopbackOpenRule(), `ws://127.0.0.1:${landing.port}/session`, {}, operatorsProxy(byName));
    expect(dial.read).toBe('landed');
    expect(proxy.tunnels).toEqual([`127.0.0.1:${landing.port}`]);
  });

  it('carries no target written as a refused number', async () => {
    const landing = await rig(startWsLanding());
    const proxy = await rig(startConnectProxy());
    const dial = await ws(closedRule, `ws://127.0.0.1:${landing.port}/session`, {}, operatorsProxy(proxy.url));
    expect(dial).toEqual({ opened: false, error: sentenceOf('own-machine', '127.0.0.1') });
    expect(proxy.tunnels).toEqual([]);
    expect(landing.accepted()).toBe(0);
  });
});

describe('a gRPC call under an egress rule', () => {
  it('refuses a target written as a number before any connection, unary and streaming', async () => {
    const echo = await rig(startGrpcEcho());
    const call = grpcCall(`127.0.0.1:${echo.port}`);
    expect(await unary(closedRule, call)).toBe(sentenceOf('own-machine', '127.0.0.1'));
    expect(await streamed(closedRule, call)).toBe(sentenceOf('own-machine', '127.0.0.1'));
    expect(echo.accepted()).toBe(0);
  });

  it.each(OWN_MACHINE_FORMS)('refuses this machine written as %s', async (host) => {
    const echo = await rig(startGrpcEcho());
    expect(await unary(closedRule, grpcCall(`${host}:${echo.port}`))).toMatch(OWN_MACHINE);
    expect(echo.accepted()).toBe(0);
  });

  it.each([
    ['cleartext', false],
    ['TLS', true],
  ] as const)('refuses a name that resolves to this machine, unary and streaming: %s', async (_label, secure) => {
    const echo = await rig(startGrpcEcho());
    const call = grpcCall(`localhost:${echo.port}`, { tls: secure });
    expect(await unary(closedRule, call)).toMatch(OWN_MACHINE);
    expect(await streamed(closedRule, call)).toMatch(OWN_MACHINE);
    expect(await unary(closedRule, grpcCall(`127.0.0.1:${echo.port}`, { tls: secure }))).toBe(
      sentenceOf('own-machine', '127.0.0.1'),
    );
    expect(echo.accepted()).toBe(0);
  });

  it('refuses a metadata address and a private one, each in its own sentence', async () => {
    expect(await unary(closedRule, grpcCall('169.254.169.254:443', { tls: true }))).toBe(
      sentenceOf('metadata', '169.254.169.254'),
    );
    expect(await streamed(closedRule, grpcCall('10.9.8.7:50051'))).toBe(sentenceOf('private', '10.9.8.7'));
  });

  it('calls an address the rule lets through, unary and streaming', async () => {
    const echo = await rig(startGrpcEcho());
    const call = grpcCall(`127.0.0.1:${echo.port}`);
    expect(await unary(loopbackOpenRule(), call)).toBe(200);
    expect(await streamed(loopbackOpenRule(), call)).toBe(200);
    expect(echo.accepted()).toBe(2);
  });

  it('refuses a local socket the request names, unary and streaming', async () => {
    const call = grpcCall('grpc.openheaders.io:50051', { unixSocketPath: '/var/run/rig.sock' });
    expect(await unary(loopbackOpenRule(), call)).toBe(sentenceOf('own-machine', '/var/run/rig.sock'));
    expect(await streamed(loopbackOpenRule(), call)).toBe(sentenceOf('own-machine', '/var/run/rig.sock'));
  });

  it('dials a pin the rule lets through, and refuses one it does not when the dial asks', async () => {
    const echo = await rig(startGrpcEcho());
    const pinned = (resolveToAddress: string) => grpcCall(`grpc.openheaders.io:${echo.port}`, { resolveToAddress });
    expect(await unary(loopbackOpenRule(), pinned('127.0.0.1'))).toBe(200);
    expect(await unary(closedRule, pinned('127.0.0.1'))).toBe(sentenceOf('own-machine', '127.0.0.1'));
    expect(await streamed(loopbackOpenRule(), pinned('10.9.8.7'))).toBe(sentenceOf('private', '10.9.8.7'));
    expect(echo.accepted()).toBe(1);
  });

  it.each(['http', 'https'])(
    'refuses a proxy the request names, as a number and on its own leg as a name: %s',
    async (scheme) => {
      const proxy = await rig(startCounter());
      const through = (host: string) =>
        grpcCall('grpc.openheaders.io:50051', { proxyMode: 'url', proxyUrl: `${scheme}://${host}:${proxy.port}` });
      expect(await unary(closedRule, through('127.0.0.1'))).toBe(sentenceOf('own-machine', '127.0.0.1'));
      expect(await streamed(closedRule, through('127.0.0.1'))).toBe(sentenceOf('own-machine', '127.0.0.1'));
      expect(await unary(closedRule, through('localhost'))).toMatch(OWN_MACHINE);
      expect(await streamed(closedRule, through('localhost'))).toMatch(OWN_MACHINE);
      expect(proxy.accepted()).toBe(0);
    },
  );

  it('tunnels through a proxy the request names when the rule lets it through', async () => {
    const echo = await rig(startGrpcEcho());
    const proxy = await rig(startConnectProxy());
    const rule = loopbackOpenRule();
    const call = grpcCall(`127.0.0.1:${echo.port}`, { proxyMode: 'url', proxyUrl: proxy.url });
    expect(await unary(rule, call)).toBe(200);
    expect(proxy.tunnels).toEqual([`127.0.0.1:${echo.port}`]);
    expect(rule.asked).toEqual(['127.0.0.1', '127.0.0.1']);
  });

  it('never asks about the operator’s own proxy, and carries no refused number through it', async () => {
    const echo = await rig(startGrpcEcho());
    const proxy = await rig(startConnectProxy());
    const rule = loopbackOpenRule();
    const call = grpcCall(`127.0.0.1:${echo.port}`);
    expect(await unary(rule, call, operatorsProxy(proxy.url))).toBe(200);
    expect(rule.asked).toEqual(['127.0.0.1']);
    expect(await unary(closedRule, call, operatorsProxy(proxy.url))).toBe(sentenceOf('own-machine', '127.0.0.1'));
    expect(proxy.tunnels).toEqual([`127.0.0.1:${echo.port}`]);
  });
});

describe('an MQTT stream under an egress rule', () => {
  it.each(['mqtt', 'mqtts'])('refuses a target written as a number before any connection: %s', async (scheme) => {
    const broker = await rig(startCounter());
    const dial = await mqtt(closedRule, `${scheme}://127.0.0.1:${broker.port}`);
    expect(dial).toEqual({ connected: false, error: sentenceOf('own-machine', '127.0.0.1') });
    expect(broker.accepted()).toBe(0);
  });

  it.each(['[::1]', 'localhost'])('refuses this machine written as %s', async (host) => {
    const broker = await rig(startCounter());
    for (const scheme of ['mqtt', 'mqtts']) {
      const dial = await mqtt(closedRule, `${scheme}://${host}:${broker.port}`);
      expect(dial.connected).toBe(false);
      expect(dial.error).toMatch(OWN_MACHINE);
    }
    expect(broker.accepted()).toBe(0);
  });

  // An `mqtt:` URL keeps its host as written, so a short or one-number
  // form is a NAME to the dial: the lookup the rule checks is asked, and
  // what a platform's resolver makes of the form is refused or unknown —
  // never dialed.
  it.each(['2130706433', '0x7f000001', '127.1'])('never dials this machine written as %s', async (host) => {
    const broker = await rig(startCounter());
    for (const scheme of ['mqtt', 'mqtts']) {
      const dial = await mqtt(closedRule, `${scheme}://${host}:${broker.port}`);
      expect(dial.connected).toBe(false);
      expect(dial.error).toMatch(/^This server does not send to its own machine \(|^Could not resolve host /);
    }
    expect(broker.accepted()).toBe(0);
  });

  it('refuses a metadata address and a private one, each in its own sentence', async () => {
    expect((await mqtt(closedRule, 'mqtt://169.254.169.254')).error).toBe(sentenceOf('metadata', '169.254.169.254'));
    expect((await mqtt(closedRule, 'mqtts://10.9.8.7')).error).toBe(sentenceOf('private', '10.9.8.7'));
  });

  it('connects to an address the rule lets through', async () => {
    const broker = await rig(startCounter());
    expect((await mqtt(loopbackOpenRule(), `mqtt://127.0.0.1:${broker.port}`)).connected).toBe(true);
    expect(broker.accepted()).toBe(1);
  });

  it('dials a pin the rule lets through, and refuses one it does not when the dial asks', async () => {
    const broker = await rig(startCounter());
    const url = `mqtt://broker.openheaders.io:${broker.port}`;
    expect((await mqtt(loopbackOpenRule(), url, { resolveToAddress: '127.0.0.1' })).connected).toBe(true);
    expect((await mqtt(closedRule, url, { resolveToAddress: '127.0.0.1' })).error).toBe(
      sentenceOf('own-machine', '127.0.0.1'),
    );
    expect(broker.accepted()).toBe(1);
  });

  it.each(['http', 'https'])(
    'refuses a proxy the request names, as a number and on its own leg as a name: %s',
    async (scheme) => {
      const proxy = await rig(startCounter());
      const through = (host: string) =>
        mqtt(closedRule, 'mqtt://broker.openheaders.io', {
          proxyMode: 'url',
          proxyUrl: `${scheme}://${host}:${proxy.port}`,
        });
      expect((await through('127.0.0.1')).error).toBe(sentenceOf('own-machine', '127.0.0.1'));
      expect((await through('localhost')).error).toMatch(OWN_MACHINE);
      expect(proxy.accepted()).toBe(0);
    },
  );

  it('tunnels through the operator’s own proxy unasked, and through a request’s the rule lets through', async () => {
    const broker = await rig(startCounter());
    const proxy = await rig(startConnectProxy());
    const url = `mqtt://127.0.0.1:${broker.port}`;
    const operators = loopbackOpenRule();
    expect((await mqtt(operators, url, {}, operatorsProxy(proxy.url))).connected).toBe(true);
    expect(operators.asked).toEqual(['127.0.0.1']);
    const named = loopbackOpenRule();
    expect((await mqtt(named, url, { proxyMode: 'url', proxyUrl: proxy.url })).connected).toBe(true);
    expect(named.asked).toEqual(['127.0.0.1', '127.0.0.1']);
    expect(proxy.tunnels).toEqual([`127.0.0.1:${broker.port}`, `127.0.0.1:${broker.port}`]);
  });

  it('holds MQTT over WebSocket by the rule it was handed, not the registry’s', async () => {
    const landing = await rig(startWsLanding());
    const byNumber = await mqtt(closedRule, `ws://127.0.0.1:${landing.port}/mqtt`);
    expect(byNumber).toEqual({ connected: false, error: sentenceOf('own-machine', '127.0.0.1') });
    const byName = await mqtt(closedRule, `wss://localhost:${landing.port}/mqtt`);
    expect(byName.error).toMatch(OWN_MACHINE);
    expect(landing.accepted()).toBe(0);
    expect((await mqtt(loopbackOpenRule(), `ws://127.0.0.1:${landing.port}/mqtt`)).connected).toBe(true);
    registerEgressRule(closedRule);
    expect((await mqtt(null, `ws://127.0.0.1:${landing.port}/mqtt`)).connected).toBe(true);
    expect(landing.accepted()).toBe(2);
  });
});

describe('the certificate probe under an egress rule', () => {
  const probed = (rule: EgressRule | null, host: string, port: number): Promise<unknown> =>
    probeServerCertificate({ host, port }, { egressRule: rule }).then(
      (chain) => chain.length,
      (err: unknown) => err,
    );

  it.each(['127.0.0.1', '::1', '[::1]', '::ffff:127.0.0.1', '0.0.0.0'])(
    'refuses this machine written as %s before any connection',
    async (host) => {
      const listener = await rig(startTlsListener());
      const refusal = await probed(closedRule, host, listener.port);
      expect(refusal).toBeInstanceOf(EgressRefusedError);
      expect(refusal).toMatchObject({ kind: 'own-machine' });
      expect(listener.accepted()).toBe(0);
    },
  );

  it('refuses a name that resolves to this machine, a metadata address and a private one', async () => {
    const listener = await rig(startTlsListener());
    expect(await probed(closedRule, 'localhost', listener.port)).toMatchObject({ kind: 'own-machine' });
    expect(await probed(closedRule, '169.254.169.254', 443)).toMatchObject({ kind: 'metadata' });
    expect(await probed(closedRule, '10.9.8.7', 443)).toMatchObject({ kind: 'private' });
    expect(listener.accepted()).toBe(0);
  });

  it('reads the chain of a host the rule lets through', async () => {
    const listener = await rig(startTlsListener());
    expect(await probed(loopbackOpenRule(), '127.0.0.1', listener.port)).toBe(1);
    expect(listener.accepted()).toBe(1);
  });
});

describe('the registered rule — session dials', () => {
  it('holds a transport of each kind made before it was registered', async () => {
    const landing = await rig(startWsLanding());
    const echo = await rig(startGrpcEcho());
    const broker = await rig(startCounter());
    const listener = await rig(startTlsListener());
    const wsTransport = createNodeWsTransport({ systemProxy: null });
    const grpcTransport = createNodeGrpcTransport({ systemProxy: null });
    const mqttTransport = createNodeMqttTransport({ systemProxy: null });
    const mqttDial = (): Promise<string | undefined> =>
      new Promise((resolve) => {
        const writer = mqttTransport.connect(
          { url: `mqtt://127.0.0.1:${broker.port}`, timeoutMs: 5000 },
          { onConnect: () => writer.end(), onData: () => {}, onEnd: (error) => resolve(error?.message) },
        );
      });
    const grpcDial = (): Promise<number | string> =>
      grpcTransport.invoke(grpcCall(`127.0.0.1:${echo.port}`)).then(
        (response) => response.httpStatus,
        (err: unknown) => (err instanceof Error ? err.message : String(err)),
      );

    expect((await wsDial(wsTransport, `ws://127.0.0.1:${landing.port}/session`)).read).toBe('landed');
    expect(await grpcDial()).toBe(200);
    expect(await mqttDial()).toBeUndefined();
    expect((await probeServerCertificate({ host: '127.0.0.1', port: listener.port })).length).toBe(1);

    registerEgressRule(closedRule);
    const sentence = sentenceOf('own-machine', '127.0.0.1');
    expect((await wsDial(wsTransport, `ws://127.0.0.1:${landing.port}/session`)).error).toBe(sentence);
    expect(await grpcDial()).toBe(sentence);
    expect(await mqttDial()).toBe(sentence);
    await expect(probeServerCertificate({ host: '127.0.0.1', port: listener.port })).rejects.toThrow(sentence);
    expect([landing.accepted(), echo.accepted(), broker.accepted(), listener.accepted()]).toEqual([1, 1, 1, 1]);
  });

  it('does not hold a dial made outside it', async () => {
    const landing = await rig(startWsLanding());
    const echo = await rig(startGrpcEcho());
    const broker = await rig(startCounter());
    const listener = await rig(startTlsListener());
    registerEgressRule(closedRule);
    expect((await ws(null, `ws://127.0.0.1:${landing.port}/session`)).read).toBe('landed');
    expect(await unary(null, grpcCall(`127.0.0.1:${echo.port}`))).toBe(200);
    expect((await mqtt(null, `mqtt://127.0.0.1:${broker.port}`)).connected).toBe(true);
    expect(
      (await probeServerCertificate({ host: '127.0.0.1', port: listener.port }, { egressRule: null })).length,
    ).toBe(1);
  });
});
