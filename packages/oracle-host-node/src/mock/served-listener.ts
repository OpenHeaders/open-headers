/**
 * A server's door (the mocks plan — rulings 26 and 27): one address for
 * every mock the server runs, a path a mock. The address is the one its
 * administrator states; the door listens on a port of its own, never on
 * the app's socket, and what stands in front of it — a proxy's host
 * name, a published port — is the administrator's.
 *
 * A mock's path is its name as it stood at Start and eight letters
 * (`./path-letters.ts`). The door finds a mock by the letters alone, so
 * a renamed mock still answers the address its callers hold. The path
 * is taken off before the runner sees the call: a mock's routes stay
 * written from the root.
 *
 * Every mock here shares one browser origin, so every answer says the
 * page it may carry belongs to no site: a page one mock answers cannot
 * reach another mock, nor anything a browser keeps for the address.
 *
 * A path that names no running mock is a wrong address. The door counts
 * them a caller, on a count of its own — the app's sign-in is never
 * held back by it — and past the budget answers a caller's wrong
 * addresses "too many" for a while. A mock that runs always answers.
 *
 * Cookies the server set for its own pages reach this port too where
 * the address is plain http on the app's own host; the ones the host
 * names are taken off the call, so no mock reads them and no log keeps
 * them.
 */

import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Socket } from 'node:net';
import { hostLogger as logger } from '@openheaders/core/logger';
import type { MockCallPair } from '@openheaders/core/mock';
import { extractUid, toFolderName } from '@openheaders/core/utils';
import { createPeerRateLimiter, type RateLimiterOptions } from '../daemon/rate-limiter';
import { MOCK_MAX_CONNECTIONS } from './caps';
import { boundCallTimes, closeServer, codeOf, listenOn, pairsOf, readCallBody, writeReply } from './http-call';
import { bindRefusalReason, keyWordOf, type ListeningMock, type MockListener } from './listener';
import type { MockPathLetters } from './path-letters';
import type { MockReply, MockRunner } from './runner';

const SCOPE = 'MockServedListener';

/** A page an answer carries runs as its author wrote it, on no site's behalf. */
const ISOLATION: MockCallPair = {
  key: 'Content-Security-Policy',
  value: 'sandbox allow-scripts allow-forms allow-modals allow-popups allow-downloads',
};

const JSON_TYPE: MockCallPair = { key: 'Content-Type', value: 'application/json' };

const NO_MOCK: MockReply = {
  status: 404,
  headers: [JSON_TYPE],
  body: JSON.stringify({ error: 'No mock runs at this address' }),
};

export interface ServedMockListenerOptions {
  runner: MockRunner;
  /** The address callers write: scheme and host, a port where it has one, no path. */
  address: string;
  /** Where the door listens. */
  host: string;
  port: number;
  /** The eight letters a mock's path ends in. */
  lettersOf: MockPathLetters;
  /** Who a call came from — the caller a wrong address is counted against. */
  peerOf: (req: IncomingMessage) => string;
  /** The server's own cookies, by name, that no mock sees. */
  withheldCookies?: readonly string[];
  /** The connections the door keeps open at once. */
  maxConnections?: number;
  /** The budget of wrong addresses a caller — tests only. */
  wrongAddresses?: RateLimiterOptions;
}

export interface ServedMockListener extends MockListener {
  /** Bind the door now; the port that answers, or `null` when it could not bind — a Start tries again. */
  open(): Promise<number | null>;
}

type Bound = { ok: true } | { ok: false; code: string | null };

const BOUND: Bound = { ok: true };

interface Served {
  workspaceId: string;
  mockUid: string;
  name: string;
  /** The path as its Start shaped it: the name then, and the letters. */
  path: string;
}

/** The first part of a call's target, and the target without it. */
function splitMockPath(target: string): { part: string; rest: string } | null {
  if (!target.startsWith('/')) return null;
  const end = target.slice(1).search(/[/?]/);
  const part = end === -1 ? target.slice(1) : target.slice(1, end + 1);
  if (part === '') return null;
  const tail = end === -1 ? '' : target.slice(end + 1);
  return { part, rest: tail.startsWith('/') ? tail : `/${tail}` };
}

function withoutCookies(headers: MockCallPair[], names: ReadonlySet<string>): MockCallPair[] {
  if (names.size === 0) return headers;
  const kept: MockCallPair[] = [];
  for (const header of headers) {
    if (header.key.toLowerCase() !== 'cookie') {
      kept.push(header);
      continue;
    }
    const value = header.value
      .split(';')
      .filter((cookie) => !names.has(cookie.split('=', 1)[0].trim()))
      .join(';')
      .trim();
    if (value !== '') kept.push({ key: header.key, value });
  }
  return kept;
}

function isolated(reply: MockReply): MockReply {
  return { ...reply, headers: [...reply.headers, ISOLATION] };
}

function tooMany(retryAfterMs: number): MockReply {
  return {
    status: 429,
    headers: [JSON_TYPE, { key: 'Retry-After', value: String(Math.max(1, Math.ceil(retryAfterMs / 1000))) }],
    body: JSON.stringify({ error: 'Too many wrong addresses' }),
  };
}

export function createServedMockListener(options: ServedMockListenerOptions): ServedMockListener {
  const { runner, lettersOf, peerOf } = options;
  const address = options.address.replace(/\/$/, '');
  const stated = new URL(address);
  const statedHost = stated.hostname.replace(/^\[|\]$/g, '');
  const statedPort = stated.port !== '' ? Number(stated.port) : stated.protocol === 'https:' ? 443 : 80;
  const maxConnections = options.maxConnections ?? MOCK_MAX_CONNECTIONS;
  const withheld: ReadonlySet<string> = new Set(options.withheldCookies ?? []);
  const wrongAddresses = createPeerRateLimiter(options.wrongAddresses);
  const served = new Map<string, Served>();
  const sockets = new Set<Socket>();
  let server: Server | null = null;
  let opening: Promise<Bound> | null = null;
  let boundPort: number | null = null;

  function refuse(req: IncomingMessage, res: ServerResponse): void {
    const peer = peerOf(req);
    if (wrongAddresses.isBlocked(peer)) {
      writeReply(res, isolated(tooMany(wrongAddresses.blockedRemainingMs(peer))));
      return;
    }
    if (wrongAddresses.recordFailure(peer)) {
      logger.warn(
        SCOPE,
        `caller held back: ${wrongAddresses.maxFailures} wrong mock addresses in ${Math.round(wrongAddresses.windowMs / 1000)}s, for ${Math.round(wrongAddresses.blockMs / 1000)}s (peer=${peer})`,
      );
    }
    writeReply(res, isolated(NO_MOCK));
  }

  async function serve(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const split = splitMockPath(req.url ?? '/');
    const mock = split === null ? undefined : served.get(extractUid(split.part));
    if (split === null || mock === undefined) {
      refuse(req, res);
      return;
    }
    const reply = await runner.handle(mock.workspaceId, mock.mockUid, {
      method: req.method ?? 'GET',
      target: split.rest,
      headers: withoutCookies(pairsOf(req.rawHeaders), withheld),
      body: await readCallBody(req),
    });
    if (reply === null) {
      req.socket.destroy();
      return;
    }
    writeReply(res, isolated(reply));
  }

  function newServer(): Server {
    const next = createServer((req, res) => {
      serve(req, res).catch((err: unknown) => {
        // A caller that hung up mid-call is no fault of the mock's.
        if (!req.destroyed) logger.warn(SCOPE, 'a call could not be answered', err);
        req.socket.destroy();
      });
    });
    boundCallTimes(next);
    next.on('connection', (socket) => {
      if (sockets.size >= maxConnections) {
        socket.destroy();
        return;
      }
      sockets.add(socket);
      socket.once('close', () => sockets.delete(socket));
    });
    return next;
  }

  /** Bind the door unless it is bound, or say the system's code for why not. */
  function listen(): Promise<Bound> {
    if (server !== null) return Promise.resolve(BOUND);
    opening ??= (async (): Promise<Bound> => {
      const next = newServer();
      try {
        boundPort = await listenOn(next, options.host, options.port);
        server = next;
        return BOUND;
      } catch (err) {
        return { ok: false, code: codeOf(err) };
      } finally {
        opening = null;
      }
    })();
    return opening;
  }

  function addressOf(mock: Served): string {
    return `${address}/${mock.path}`;
  }

  return {
    async open() {
      const bound = await listen();
      if (bound.ok) return boundPort;
      logger.error(
        SCOPE,
        `the door for mocks could not bind ${options.host}:${options.port} (${bound.code ?? 'no code'})`,
      );
      return null;
    },
    async start(handed) {
      const bound = await listen();
      if (!bound.ok) {
        const { code } = bound;
        return { ok: false, refusal: { reason: bindRefusalReason(code), port: options.port, heldBy: null, code } };
      }
      const { workspaceId, mock } = handed;
      const letters = lettersOf(workspaceId, mock.uid);
      const row: Served = { workspaceId, mockUid: mock.uid, name: mock.name, path: toFolderName(mock.name, letters) };
      runner.start(handed, statedPort);
      served.set(letters, row);
      return { ok: true, port: statedPort, addresses: [statedHost], address: addressOf(row) };
    },
    update(handed) {
      const row = served.get(lettersOf(handed.workspaceId, handed.mock.uid));
      if (row === undefined || !runner.update(handed)) return false;
      row.name = handed.mock.name;
      return true;
    },
    async stop(workspaceId, mockUid) {
      if (!served.delete(lettersOf(workspaceId, mockUid))) return false;
      runner.stop(workspaceId, mockUid);
      return true;
    },
    async stopAll() {
      served.clear();
      runner.stopAll();
      await opening;
      const open = server;
      server = null;
      boundPort = null;
      if (open === null) return;
      const closing = closeServer(open);
      for (const socket of sockets) socket.destroy();
      await closing;
    },
    list() {
      const running = runner.list();
      const rows: ListeningMock[] = [];
      for (const mock of served.values()) {
        const row = running.find((each) => each.workspaceId === mock.workspaceId && each.mockUid === mock.mockUid);
        if (row === undefined) continue;
        const { workspaceId, mockUid, name } = mock;
        rows.push({
          workspaceId,
          mockUid,
          name,
          port: statedPort,
          addresses: [statedHost],
          address: addressOf(mock),
          ...keyWordOf(row),
          startedAt: row.startedAt,
        });
      }
      return rows;
    },
  };
}
