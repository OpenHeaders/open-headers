/**
 * The desktop app's door (the mocks plan — rulings 5 and 6): a port a
 * mock, on this computer — and, where a Start asks for it, at each of
 * this computer's network addresses too.
 *
 * Both loopbacks are bound, `127.0.0.1` and `::1`, at one port:
 * `localhost` dials the IPv6 one first on most systems. A machine with
 * no IPv6 loopback runs on the IPv4 one alone, and the row says which
 * addresses answer.
 *
 * For other devices each network address the machine has at Start is
 * bound by itself, beside the loopbacks — never every address at once.
 * On Windows a bind of every address and a bind of one address share a
 * port without a word (Winsock's default: neither reuse option is set),
 * so only an address bound by itself tells a port another program
 * holds. An address the machine got later answers after the next Start;
 * one it lost leaves the row at once.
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
import { MOCK_MAX_CONNECTIONS } from './caps';
import { boundCallTimes, closeServer, codeOf, listenOn, pairsOf, readCallBody, writeReply } from './http-call';
import { networkAddresses } from './network-addresses';
import type { HandedMock, MockRunner } from './runner';

const SCOPE = 'MockListener';

const LOOPBACK_V4 = '127.0.0.1';
const LOOPBACK_V6 = '::1';
const LOOPBACKS: ReadonlySet<string> = new Set([LOOPBACK_V4, LOOPBACK_V6]);

/** How often a port the system picked is tried again when another of its addresses is held. */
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

/**
 * A started mock's port and the addresses that answer, or why it could
 * not bind. `address` is the mock's whole address where its door gives
 * it one — a server's; a port's root has none.
 */
export type MockStartResult =
  | { ok: true; port: number; addresses: string[]; address?: string }
  | { ok: false; refusal: MockBindRefusal };

/** A mock that answers at a door — the running list's row. */
export interface ListeningMock {
  workspaceId: string;
  mockUid: string;
  name: string;
  port: number;
  /** The addresses that answer. */
  addresses: string[];
  /** The mock's whole address, where its door gives it one. */
  address?: string;
  /** Set where the mock as it runs asks its callers a key. */
  requiresKey?: boolean;
  /** Whether its Start asked for the devices on the network too — said by a door a Start can ask it of. */
  otherDevices?: boolean;
  /** ms since epoch. */
  startedAt: number;
}

/** What a running row says of the key: the word where the mock asks one, nothing where it asks none. */
export function keyWordOf(running: { requiresKey?: boolean }): Pick<ListeningMock, 'requiresKey'> {
  return running.requiresKey === true ? { requiresKey: true } : {};
}

export interface MockListenerOptions {
  runner: MockRunner;
  /** The connections one mock keeps open at once. */
  maxConnections?: number;
  /** This computer's network addresses as they stand when asked — tests only. */
  networkAddresses?: () => string[];
}

export interface MockListener {
  /**
   * Start a mock on its port, or on `port` this once; with
   * `otherDevices`, at this computer's network addresses too. A mock
   * already running there starts again behind the same sockets, taking
   * or giving up the network's; on another port it moves once the new
   * one is bound.
   */
  start(handed: HandedMock, port?: number, otherDevices?: boolean): Promise<MockStartResult>;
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

/** One address a door is bound at. */
interface Listening {
  address: string;
  server: Server;
}

interface Door {
  workspaceId: string;
  mockUid: string;
  name: string;
  /** The port Start asked for — 0 where the system picked. */
  asked: number;
  port: number;
  /** Whether Start asked for the devices on the network too. */
  otherDevices: boolean;
  /** What is bound: the loopbacks first, then the network's. */
  listening: Listening[];
  sockets: Set<Socket>;
}

type Bound = { ok: true; listening: Listening[] } | { ok: false; code: string | null };

/** The fact a refused bind is told as, from the system's code. */
export function bindRefusalReason(code: string | null): MockBindRefusalReason {
  if (code === 'EADDRINUSE') return 'port-in-use';
  if (code === 'EACCES') return 'port-not-allowed';
  return 'bind-failed';
}

/** Whether a refused bind says this machine has no such address: a loopback it lacks, a network address it lost. */
export function isMissingAddress(code: string | null): boolean {
  return code === 'EADDRNOTAVAIL' || code === 'EAFNOSUPPORT';
}

function keyOf(workspaceId: string, mockUid: string): string {
  return `${workspaceId} ${mockUid}`;
}

/** Close one address of a door, hanging up the calls it holds. */
function closeListening({ server }: Listening): Promise<void> {
  const closing = closeServer(server);
  server.closeAllConnections();
  return closing;
}

export function createMockListener(options: MockListenerOptions): MockListener {
  const { runner } = options;
  const maxConnections = options.maxConnections ?? MOCK_MAX_CONNECTIONS;
  const machineAddresses = options.networkAddresses ?? networkAddresses;
  const doors = new Map<string, Door>();
  // One Start or Stop at a time: two mocks asking for one port never race a bind.
  let turn: Promise<unknown> = Promise.resolve();

  function inTurn<T>(work: () => Promise<T>): Promise<T> {
    const next = turn.then(work, work);
    turn = next.catch(() => undefined);
    return next;
  }

  async function serve(door: Door, req: IncomingMessage, res: ServerResponse): Promise<void> {
    const reply = await runner.handle(door.workspaceId, door.mockUid, {
      method: req.method ?? 'GET',
      target: req.url ?? '/',
      headers: pairsOf(req.rawHeaders),
      body: await readCallBody(req),
    });
    if (reply === null) {
      req.socket.destroy();
      return;
    }
    writeReply(res, reply);
  }

  function newServer(door: Door): Server {
    const server = createServer((req, res) => {
      serve(door, req, res).catch((err: unknown) => {
        // A caller that hung up mid-call is no fault of the mock's.
        if (!req.destroyed) logger.warn(SCOPE, 'a call could not be answered', err);
        req.socket.destroy();
      });
    });
    boundCallTimes(server);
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
    const closing = door.listening.map(({ server }) => closeServer(server));
    for (const socket of door.sockets) socket.destroy();
    await Promise.all(closing);
  }

  /**
   * Bind each address at one port, passing by one this machine does not
   * have, or say the system's code for why not. Nothing of these stays
   * bound on a refusal.
   */
  async function bindEach(door: Door, addresses: readonly string[], port: number): Promise<Bound> {
    const listening: Listening[] = [];
    for (const address of addresses) {
      const server = newServer(door);
      try {
        await listenOn(server, address, port);
        listening.push({ address, server });
      } catch (err) {
        const code = codeOf(err);
        if (isMissingAddress(code)) continue;
        await Promise.all(listening.map(closeListening));
        return { ok: false, code };
      }
    }
    return { ok: true, listening };
  }

  /** Bind a door's addresses at one port, or say the system's code for why not. Nothing stays bound on a refusal. */
  async function open(door: Door): Promise<{ ok: true } | { ok: false; code: string | null }> {
    const attempts = door.asked === 0 ? PICKED_PORT_ATTEMPTS : 1;
    const beyond = [LOOPBACK_V6, ...(door.otherDevices ? machineAddresses() : [])];
    let code: string | null = null;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const v4 = newServer(door);
      try {
        door.port = await listenOn(v4, LOOPBACK_V4, door.asked);
      } catch (err) {
        return { ok: false, code: codeOf(err) };
      }
      const rest = await bindEach(door, beyond, door.port);
      if (rest.ok) {
        door.listening = [{ address: LOOPBACK_V4, server: v4 }, ...rest.listening];
        return { ok: true };
      }
      await closeServer(v4);
      code = rest.code;
      if (code !== 'EADDRINUSE') break;
    }
    return { ok: false, code };
  }

  /**
   * Bring a running door to the network addresses a Start asks for: the
   * ones this machine has now, or none. The new ones are bound before one
   * it no longer asks for is closed; a refused bind leaves the door as it
   * was.
   */
  async function reach(door: Door, otherDevices: boolean): Promise<{ ok: true } | { ok: false; code: string | null }> {
    const wanted = otherDevices ? machineAddresses() : [];
    const held = door.listening.filter(({ address }) => !LOOPBACKS.has(address));
    const added = await bindEach(
      door,
      wanted.filter((address) => !held.some((each) => each.address === address)),
      door.port,
    );
    if (!added.ok) return added;
    const left = held.filter(({ address }) => !wanted.includes(address));
    door.listening = [...door.listening.filter((each) => !left.includes(each)), ...added.listening];
    door.otherDevices = otherDevices;
    await Promise.all(left.map(closeListening));
    return { ok: true };
  }

  function refused(port: number, code: string | null): MockStartResult {
    return { ok: false, refusal: { reason: bindRefusalReason(code), port, heldBy: null, code } };
  }

  function addressesOf(door: Door): string[] {
    return door.listening.map(({ address }) => address);
  }

  async function start(handed: HandedMock, port: number, otherDevices: boolean): Promise<MockStartResult> {
    const { workspaceId, mock } = handed;
    const key = keyOf(workspaceId, mock.uid);
    const current = doors.get(key);
    if (current !== undefined && (current.asked === port || current.port === port)) {
      const reached = await reach(current, otherDevices);
      if (!reached.ok) return refused(current.port, reached.code);
      current.name = mock.name;
      runner.start(handed, current.port);
      return { ok: true, port: current.port, addresses: addressesOf(current) };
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
      otherDevices,
      listening: [],
      sockets: new Set(),
    };
    const opened = await open(door);
    if (!opened.ok) return refused(port, opened.code);
    runner.start(handed, door.port);
    doors.set(key, door);
    if (current !== undefined) await closeDoor(current);
    return { ok: true, port: door.port, addresses: addressesOf(door) };
  }

  async function stop(key: string, door: Door): Promise<void> {
    doors.delete(key);
    runner.stop(door.workspaceId, door.mockUid);
    await closeDoor(door);
  }

  return {
    start(handed, port = handed.mock.port, otherDevices = false) {
      return inTurn(() => start(handed, port, otherDevices));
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
      // A network address the machine lost answers nobody: it leaves the row, read once a list.
      let present: ReadonlySet<string> | null = null;
      const answers = (address: string): boolean => {
        if (LOOPBACKS.has(address)) return true;
        present ??= new Set(machineAddresses());
        return present.has(address);
      };
      const rows: ListeningMock[] = [];
      for (const door of doors.values()) {
        const row = running.find((each) => each.workspaceId === door.workspaceId && each.mockUid === door.mockUid);
        if (row === undefined) continue;
        const { workspaceId, mockUid, name, port, otherDevices } = door;
        rows.push({
          workspaceId,
          mockUid,
          name,
          port,
          addresses: addressesOf(door).filter(answers),
          ...keyWordOf(row),
          otherDevices,
          startedAt: row.startedAt,
        });
      }
      return rows;
    },
  };
}
