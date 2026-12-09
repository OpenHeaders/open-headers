/**
 * Listeners a suite stands on this machine for a built server to dial,
 * or to be kept from. Each counts the connections it ACCEPTED — the
 * proof a refusal came before the wire — and the requests it answered
 * (a kept connection answers a later request with no new connection).
 */

import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import http from 'node:http';
import http2 from 'node:http2';
import net from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';

export interface Rig {
  /** The port it listens on; 0 for one on a local socket. */
  readonly port: number;
  /** Connections accepted and requests answered since it began to listen. */
  seen(): { connections: number; requests: number };
  close(): Promise<void>;
}

export interface SocketRig extends Rig {
  /** The local socket (a named pipe on Windows) it listens on. */
  readonly socketPath: string;
}

/** What a web rig answers a request that is no hop. */
export const LANDED = 'landed';

/** The fixed text a WebSocket handshake's key is hashed with for its answer (RFC 6455). */
const WEBSOCKET_ACCEPT_TEXT = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

type Where = { host: string } | { socketPath: string };

function listening(server: net.Server, where: Where, requests: () => number): Promise<Rig> {
  let connections = 0;
  const held = new Set<net.Socket>();
  server.on('connection', (socket: net.Socket) => {
    connections += 1;
    held.add(socket);
    socket.on('error', () => {});
    socket.once('close', () => held.delete(socket));
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    const began = () => {
      const address = server.address();
      resolve({
        port: address !== null && typeof address === 'object' ? address.port : 0,
        seen: () => ({ connections, requests: requests() }),
        close: () =>
          new Promise<void>((closed) => {
            for (const socket of held) socket.destroy();
            server.close(() => closed());
          }),
      });
    };
    if ('socketPath' in where) server.listen(where.socketPath, began);
    else server.listen(0, where.host, began);
  });
}

/** Where `/hop?to=<address>` sends its caller on, or `null` for any other path. */
function hopTarget(url: string | undefined): string | null {
  const asked = new URL(url ?? '/', 'http://rig.openheaders.io');
  return asked.pathname === '/hop' ? asked.searchParams.get('to') : null;
}

/**
 * HTTP and WebSocket on one listener: `/hop?to=` answers a request, or
 * a WebSocket handshake, with a 302 to that address; any other request
 * is answered `LANDED`, any other handshake opens a session that stays
 * open until its caller ends it.
 */
function webServer(): { server: http.Server; requests: () => number } {
  let requests = 0;
  const server = http.createServer((request, response) => {
    requests += 1;
    request.resume();
    const to = hopTarget(request.url);
    if (to !== null) {
      response.writeHead(302, { location: to }).end();
      return;
    }
    response.writeHead(200, { 'content-type': 'text/plain' }).end(LANDED);
  });
  server.on('upgrade', (request, socket) => {
    requests += 1;
    const to = hopTarget(request.url);
    if (to !== null) {
      socket.end(`HTTP/1.1 302 Found\r\nLocation: ${to}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`);
      return;
    }
    const accept = createHash('sha1')
      .update(`${request.headers['sec-websocket-key']}${WEBSOCKET_ACCEPT_TEXT}`)
      .digest('base64');
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
  });
  return { server, requests: () => requests };
}

export function webRig(host: string): Promise<Rig> {
  const { server, requests } = webServer();
  return listening(server, { host }, requests);
}

export interface AskedRig extends Rig {
  /** What each request it answered asked for — its path and query as they came on the wire — in order. */
  asked(): string[];
}

/** HTTP alone: every request is answered `LANDED`, and what it asked for is kept. */
export async function askedRig(host: string): Promise<AskedRig> {
  const asked: string[] = [];
  const server = http.createServer((request, response) => {
    asked.push(request.url ?? '');
    request.resume();
    response.writeHead(200, { 'content-type': 'text/plain' }).end(LANDED);
  });
  const rig = await listening(server, { host }, () => asked.length);
  return { ...rig, asked: () => [...asked] };
}

/** A web rig on a local socket in a scratch folder of its own (a named pipe on Windows). */
export async function socketRig(): Promise<SocketRig> {
  const folder = mkdtempSync(path.join(os.tmpdir(), 'oh-rig-'));
  const socketPath =
    process.platform === 'win32'
      ? `\\\\.\\pipe\\oh-rig-${randomBytes(6).toString('hex')}`
      : path.join(folder, 'rig.sock');
  const { server, requests } = webServer();
  const rig = await listening(server, { socketPath }, requests);
  return {
    ...rig,
    socketPath,
    close: async () => {
      await rig.close();
      rmSync(folder, { recursive: true, force: true });
    },
  };
}

/** gRPC over cleartext HTTP/2: every call is answered with no message and an OK status. */
export function grpcRig(host: string): Promise<Rig> {
  let requests = 0;
  const server = http2.createServer();
  server.on('stream', (stream) => {
    requests += 1;
    stream.on('error', () => {});
    stream.resume();
    stream.on('end', () => {
      stream.respond({ ':status': 200, 'content-type': 'application/grpc+proto' }, { waitForTrailers: true });
      stream.on('wantTrailers', () => stream.sendTrailers({ 'grpc-status': '0' }));
      stream.end();
    });
  });
  return listening(server, { host }, () => requests);
}

/** A listener that accepts and says nothing: an MQTT broker, a TLS port or a proxy a dial must not reach. */
export function silentRig(host: string): Promise<Rig> {
  return listening(net.createServer(), { host }, () => 0);
}

const PRIVATE_RANGES: ReadonlyArray<[RegExp, string]> = [
  [/^10\./, '10.0.0.0/8'],
  [/^172\.(1[6-9]|2\d|3[01])\./, '172.16.0.0/12'],
  [/^192\.168\./, '192.168.0.0/16'],
];

/** An address of this machine's own in a private range with that range, or `null` where it has none. */
export function ownPrivateAddress(): { address: string; range: string } | null {
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const { family, internal, address } of addresses ?? []) {
      if (family !== 'IPv4' || internal) continue;
      const range = PRIVATE_RANGES.find(([pattern]) => pattern.test(address))?.[1];
      if (range !== undefined) return { address, range };
    }
  }
  return null;
}
