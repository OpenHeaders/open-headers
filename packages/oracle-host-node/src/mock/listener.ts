/**
 * The desktop app's door (the mocks plan — ruling 5): a port a mock, on
 * this computer only.
 *
 * Both loopbacks are bound, `127.0.0.1` and `::1`, at one port:
 * `localhost` dials the IPv6 one first on most systems. A machine with
 * no IPv6 loopback runs on the IPv4 one alone, and the row says which
 * addresses answer.
 *
 * A door only reads a call off its socket and writes the reply; the
 * runner answers. The reply's framing — its length — is the door's: an
 * answer's own `Content-Length` or `Transfer-Encoding` is left out.
 *
 * A Start that cannot bind changes nothing and says why as a fact, never
 * a sentence: a port one of our own mocks holds names that mock without
 * a bind being tried; a port another program holds; a port the system
 * will not give. The codes are libuv's, the same on every system — on
 * Windows a port inside an excluded range answers `EACCES`, not
 * `EADDRINUSE` (libuv `src/win/error.c`: `WSAEACCES` → `UV_EACCES`).
 */

import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Socket } from 'node:net';
import { hostLogger as logger } from '@openheaders/core/logger';
import type { MockCallPair } from '@openheaders/core/mock';
import { MOCK_CALL_BODY_CAP_BYTES, MOCK_MAX_CONNECTIONS } from './caps';
import type { HandedMock, MockRunner } from './runner';

const SCOPE = 'MockListener';

const LOOPBACK_V4 = '127.0.0.1';
const LOOPBACK_V6 = '::1';

/** How often a port the system picked is tried again when only its IPv6 side is held. */
const PICKED_PORT_ATTEMPTS = 4;

export type MockBindRefusalReason =
  /** Something holds the port — `heldBy` names our own mock when it is one. */
  | 'port-in-use'
  /** The system does not give this port: a privileged one, or one inside a range it keeps. */
  | 'port-not-allowed'
  | 'bind-failed';

export interface MockBindRefusal {
  reason: MockBindRefusalReason;
  port: number;
  heldBy: { workspaceId: string; mockUid: string; name: string } | null;
  /** The system's own code, where it gave one. */
  code: string | null;
}

/** A started mock's port and the loopback addresses that answer, or why it could not bind. */
export type MockStartResult = { ok: true; port: number; addresses: string[] } | { ok: false; refusal: MockBindRefusal };

/** A mock that answers on this computer — the running list's row. */
export interface ListeningMock {
  workspaceId: string;
  mockUid: string;
  name: string;
  port: number;
  /** The loopback addresses that answer. */
  addresses: string[];
  /** ms since epoch. */
  startedAt: number;
}

export interface MockListenerOptions {
  runner: MockRunner;
  /** The connections one mock keeps open at once. */
  maxConnections?: number;
}

export interface MockListener {
  /**
   * Start a mock on its port, or on `port` this once. A mock already
   * running there starts again behind the same sockets; on another port
   * it moves once the new one is bound.
   */
  start(handed: HandedMock, port?: number): Promise<MockStartResult>;
  /**
   * Hand a running mock the mock and its values again: its row takes the
   * mock's title, its port stays until the next Start. False when it is
   * not running.
   */
  update(handed: HandedMock): boolean;
  /** Stop a mock and close its port. False when it was not running. */
  stop(workspaceId: string, mockUid: string): Promise<boolean>;
  stopAll(): Promise<void>;
  list(): ListeningMock[];
}

interface Door {
  workspaceId: string;
  mockUid: string;
  name: string;
  /** The port Start asked for — 0 where the system picked. */
  asked: number;
  port: number;
  addresses: string[];
  servers: Server[];
  sockets: Set<Socket>;
}

/** The fact a refused bind is told as, from the system's code. */
export function bindRefusalReason(code: string | null): MockBindRefusalReason {
  if (code === 'EADDRINUSE') return 'port-in-use';
  if (code === 'EACCES') return 'port-not-allowed';
  return 'bind-failed';
}

/** Whether a refused bind says this machine has no such loopback. */
export function isMissingLoopback(code: string | null): boolean {
  return code === 'EADDRNOTAVAIL' || code === 'EAFNOSUPPORT';
}

function codeOf(err: unknown): string | null {
  return typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string' ? err.code : null;
}

function keyOf(workspaceId: string, mockUid: string): string {
  return `${workspaceId} ${mockUid}`;
}

function listenOn(server: Server, host: string, port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const onListening = (): void => {
      server.off('error', onError);
      const address = server.address();
      resolve(typeof address === 'object' && address !== null ? address.port : port);
    };
    const onError = (err: Error): void => {
      server.off('listening', onListening);
      reject(err);
    };
    server.once('listening', onListening);
    server.once('error', onError);
    server.listen({ host, port });
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve) => {
    server.close(() => resolve());
  });
}

function pairsOf(rawHeaders: readonly string[]): MockCallPair[] {
  const pairs: MockCallPair[] = [];
  for (let i = 0; i + 1 < rawHeaders.length; i += 2) pairs.push({ key: rawHeaders[i], value: rawHeaders[i + 1] });
  return pairs;
}

function isFraming(header: string): boolean {
  const name = header.toLowerCase();
  return name === 'content-length' || name === 'transfer-encoding';
}

export function createMockListener(options: MockListenerOptions): MockListener {
  const { runner } = options;
  const maxConnections = options.maxConnections ?? MOCK_MAX_CONNECTIONS;
  const doors = new Map<string, Door>();
  // One Start or Stop at a time: two mocks asking for one port never race a bind.
  let turn: Promise<unknown> = Promise.resolve();

  function inTurn<T>(work: () => Promise<T>): Promise<T> {
    const next = turn.then(work, work);
    turn = next.catch(() => undefined);
    return next;
  }

  async function serve(door: Door, req: IncomingMessage, res: ServerResponse): Promise<void> {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      const bytes: Buffer = chunk;
      size += bytes.length;
      // Past the cap the rest is read and dropped, so the caller gets its answer.
      if (size > MOCK_CALL_BODY_CAP_BYTES) chunks.length = 0;
      else chunks.push(bytes);
    }
    const reply = await runner.handle(door.workspaceId, door.mockUid, {
      method: req.method ?? 'GET',
      target: req.url ?? '/',
      headers: pairsOf(req.rawHeaders),
      body: size > MOCK_CALL_BODY_CAP_BYTES ? null : Buffer.concat(chunks),
    });
    if (reply === null) {
      req.socket.destroy();
      return;
    }
    res.statusCode = reply.status;
    for (const { key, value } of reply.headers) {
      if (!isFraming(key)) res.appendHeader(key, value);
    }
    res.end(reply.body);
  }

  function newServer(door: Door): Server {
    const server = createServer((req, res) => {
      serve(door, req, res).catch((err: unknown) => {
        // A caller that hung up mid-call is no fault of the mock's.
        if (!req.destroyed) logger.warn(SCOPE, 'a call could not be answered', err);
        req.socket.destroy();
      });
    });
    // The sync server's posture: a caller that drips its request cannot hold a socket.
    server.headersTimeout = 15_000;
    server.requestTimeout = 60_000;
    server.on('connection', (socket) => {
      if (door.sockets.size >= maxConnections) {
        socket.destroy();
        return;
      }
      door.sockets.add(socket);
      socket.once('close', () => door.sockets.delete(socket));
    });
    return server;
  }

  async function closeDoor(door: Door): Promise<void> {
    const closing = door.servers.map(closeServer);
    for (const socket of door.sockets) socket.destroy();
    await Promise.all(closing);
  }

  /** Bind both loopbacks at one port, or say the system's code for why not. Nothing stays bound on a refusal. */
  async function open(door: Door): Promise<{ ok: true } | { ok: false; code: string | null }> {
    const attempts = door.asked === 0 ? PICKED_PORT_ATTEMPTS : 1;
    let code: string | null = null;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const v4 = newServer(door);
      try {
        door.port = await listenOn(v4, LOOPBACK_V4, door.asked);
      } catch (err) {
        return { ok: false, code: codeOf(err) };
      }
      const v6 = newServer(door);
      try {
        await listenOn(v6, LOOPBACK_V6, door.port);
        door.servers = [v4, v6];
        door.addresses = [LOOPBACK_V4, LOOPBACK_V6];
        return { ok: true };
      } catch (err) {
        code = codeOf(err);
        if (isMissingLoopback(code)) {
          door.servers = [v4];
          door.addresses = [LOOPBACK_V4];
          return { ok: true };
        }
        await closeServer(v4);
        if (code !== 'EADDRINUSE') break;
      }
    }
    return { ok: false, code };
  }

  async function start(handed: HandedMock, port: number): Promise<MockStartResult> {
    const { workspaceId, mock } = handed;
    const key = keyOf(workspaceId, mock.uid);
    const current = doors.get(key);
    if (current !== undefined && (current.asked === port || current.port === port)) {
      current.name = mock.name;
      runner.start(handed, current.port);
      return { ok: true, port: current.port, addresses: [...current.addresses] };
    }
    if (port !== 0) {
      for (const held of doors.values()) {
        if (held.port !== port) continue;
        const heldBy = { workspaceId: held.workspaceId, mockUid: held.mockUid, name: held.name };
        return { ok: false, refusal: { reason: 'port-in-use', port, heldBy, code: null } };
      }
    }
    const door: Door = {
      workspaceId,
      mockUid: mock.uid,
      name: mock.name,
      asked: port,
      port,
      addresses: [],
      servers: [],
      sockets: new Set(),
    };
    const opened = await open(door);
    if (!opened.ok) {
      const { code } = opened;
      return { ok: false, refusal: { reason: bindRefusalReason(code), port, heldBy: null, code } };
    }
    runner.start(handed, door.port);
    doors.set(key, door);
    if (current !== undefined) await closeDoor(current);
    return { ok: true, port: door.port, addresses: [...door.addresses] };
  }

  async function stop(key: string, door: Door): Promise<void> {
    doors.delete(key);
    runner.stop(door.workspaceId, door.mockUid);
    await closeDoor(door);
  }

  return {
    start(handed, port = handed.mock.port) {
      return inTurn(() => start(handed, port));
    },
    update(handed) {
      const door = doors.get(keyOf(handed.workspaceId, handed.mock.uid));
      if (door === undefined || !runner.update(handed)) return false;
      door.name = handed.mock.name;
      return true;
    },
    stop(workspaceId, mockUid) {
      return inTurn(async () => {
        const key = keyOf(workspaceId, mockUid);
        const door = doors.get(key);
        if (door === undefined) return false;
        await stop(key, door);
        return true;
      });
    },
    stopAll() {
      return inTurn(async () => {
        await Promise.all([...doors].map(([key, door]) => stop(key, door)));
      });
    },
    list() {
      const running = runner.list();
      const rows: ListeningMock[] = [];
      for (const door of doors.values()) {
        const row = running.find((each) => each.workspaceId === door.workspaceId && each.mockUid === door.mockUid);
        if (row === undefined) continue;
        const { workspaceId, mockUid, name, port, addresses } = door;
        rows.push({ workspaceId, mockUid, name, port, addresses: [...addresses], startedAt: row.startedAt });
      }
      return rows;
    },
  };
}
