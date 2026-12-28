/**
 * Running a mock (the mocks plan — handed over at Start): what a
 * surface asks the engine it speaks to, and what that engine answers.
 *
 * Every call names the workspace and the mock — a running mock is kept
 * by both, never by the active workspace. The engine reads the mock
 * from its own copy of that workspace and hands it, with the values its
 * references resolve to, to the place that runs it. The answers are
 * facts, never sentences: a surface words them.
 *
 * `environmentId` is the environment as a send names it — a string
 * names one, `null` means none, absent means the workspace's own
 * pointer.
 *
 * `executionPlace` names the place that runs the mock by an explicit
 * backend id, as a send names its place; absent, the answering engine's
 * own door. A named place that did not take the call is said as a fact
 * too — never as a mock that does not run.
 */

import type { MockCallPair } from '../../mock/call';
import type { JsonValue } from '../../types';
import type { ExecutionPlaceTarget } from './requests';

/** Why a door could not bind a port. */
export type MockBindRefusalReasonWire =
  /** Something holds the port — `heldBy` names our own mock when it is one. */
  | 'port-in-use'
  /** The system does not give this port: a privileged one, or one inside a range it keeps. */
  | 'port-not-allowed'
  | 'bind-failed';

export interface MockBindRefusalWire {
  reason: MockBindRefusalReasonWire;
  port: number;
  heldBy: { workspaceId: string; mockUid: string; name: string } | null;
  /** The system's own code, where it gave one. */
  code: string | null;
}

/**
 * Whose values a running mock answers with: the last person to start
 * it, hand it the saved mock or refresh its values — as its place tells
 * the one who reads. `you` is that reader; `name` is the person's, where
 * it is someone else the place can name.
 */
export interface MockValuesByWire {
  you: boolean;
  name?: string;
}

/** A mock that runs at a place — a row of its door's own list. */
export interface RunningMockWire {
  workspaceId: string;
  mockUid: string;
  name: string;
  port: number;
  /** The addresses that answer. */
  addresses: string[];
  /**
   * The address a caller writes, whole — scheme, host and the mock's
   * path — where the place gives a mock one (a server's one address for
   * its mocks). Absent from a place that answers a mock at a port's root.
   */
  address?: string;
  /**
   * Set where the place holds each caller to the key the running mock
   * asks. Absent where the mock asks none — and from a place that reads
   * no key, whatever the mock asks.
   */
  requiresKey?: boolean;
  /**
   * Whether the mock was started for the devices on its place's network
   * too — said by a place that answers a mock at a port of this
   * computer. Absent from a place that reads no such ask, and from one
   * whose door is its administrator's.
   */
  otherDevices?: boolean;
  /**
   * Whose values the mock answers with — said by a place that judges
   * the person, to each reader in their own terms. Absent from a place
   * with one person, and where no person was named.
   */
  valuesBy?: MockValuesByWire;
  /** ms since epoch. */
  startedAt: number;
}

/**
 * A mock that runs on a server, as the server's administrator reads it
 * — a row of the list of everything that runs there, whichever
 * workspace it belongs to.
 */
export interface ServerRunningMockWire {
  workspaceId: string;
  mockUid: string;
  name: string;
  /**
   * The address a caller writes, whole. Said to a reader who may read
   * the mock's workspace and to no one else: whoever holds it may call
   * the mock.
   */
  address?: string;
  /**
   * The user whose values the mock answers with, and whether that is
   * the reader. Absent where no person was named.
   */
  valuesBy?: { userId: string; you: boolean };
  /** ms since epoch. */
  startedAt: number;
  /** The calls it took since it started, as of this answer. */
  calls: number;
}

/** What a server says of its mocks to its administrator. */
export interface ServerMocksWire {
  /** The address its mocks answer under; `null` where it has none and takes no mock. */
  address: string | null;
  /**
   * Whether that address is the one its config states. False where
   * none is stated — a server that answers this computer alone answers
   * its mocks at this computer's address, worked out.
   */
  stated: boolean;
  mocks: ServerRunningMockWire[];
}

/**
 * Why the engine handed nothing over: its copy of the workspace holds
 * no such mock, this host runs no mocks, or the mock asks its callers a
 * key whose secret has no value here — no caller could pass.
 */
export type MockRouteRefusal = 'no-mock' | 'no-place' | 'no-caller-key';

/** Why a place a call names did not take it. */
export type MockPlaceFailureWire =
  /** The frame is larger than the place takes — both sizes, in bytes. Nothing left this engine. */
  | { reason: 'too-large'; bytes: number; maxBytes: number }
  /** The wire to the place is down, or the place did not answer in time. */
  | { reason: 'place-unreachable' }
  /** The place refused the call — in its own words. */
  | { reason: 'place-refused'; error: string };

/** Why a read could not ask the place it names — beside the read's empty answer. */
export type MockReadRefusalWire = MockPlaceFailureWire | { reason: 'no-place' };

export type MockStartAnswer =
  | { success: true; port: number; addresses: string[]; address?: string }
  | { success: false; reason: MockRouteRefusal }
  | { success: false; reason: 'bind-refused'; refusal: MockBindRefusalWire }
  | ({ success: false } & MockPlaceFailureWire);

/** What a call about a running mock answers: done, or why not. */
export type MockRiderAnswer =
  | { success: true }
  | { success: false; reason: MockRouteRefusal | 'not-running' }
  | ({ success: false } & MockPlaceFailureWire);

export type MockSameness = 'same' | 'different';

/**
 * The running mock held against the saved one. Two facts: the mock
 * itself, and the values its references resolve to. Of the values the
 * place says only whether they are the same.
 */
export type MockCompareAnswer =
  | { success: true; mock: MockSameness; values: MockSameness }
  | { success: false; reason: MockRouteRefusal | 'not-running' }
  | ({ success: false } & MockPlaceFailureWire);

/** One call a mock took — the bounded fact a surface lists. */
export interface MockCallRowWire {
  /** The call's place in its mock's log since the mock started, from 1. */
  seq: number;
  /** ms since epoch. */
  at: number;
  method: string;
  /** The path as called, without the query. */
  path: string;
  status: number;
  /** The route the call landed on; null when none took it or it was refused. */
  routeUid: string | null;
  /** The answer given; null for a list route and where no answer held. */
  answerUid: string | null;
  /** The names of the headers the call carried, lower-cased, each once; absent from a place that sends none. */
  headerNames?: string[];
}

interface MockLogEventPlace {
  /** ms since epoch. */
  at: number;
  /** The number of the call before it — 0 where no call came first: where the row sits among the calls. */
  afterSeq: number;
}

/**
 * A row of a mock's log that is no call: the mock started — a log's
 * first row, with the port the mock answers on — was handed the saved
 * mock again, or stopped. It holds no number and opens nothing.
 */
export type MockLogEventWire =
  | ({ kind: 'started'; port: number } & MockLogEventPlace)
  | ({ kind: 'updated' | 'stopped' } & MockLogEventPlace);

export interface MockCallBodiesWire {
  call: string;
  callEncoding?: 'base64';
  reply: string;
}

/** One call opened. Masked, its secrets read as markers and it carries no body. */
export interface MockCallDetailWire {
  row: MockCallRowWire;
  query: MockCallPair[];
  callHeaders: MockCallPair[];
  replyHeaders: MockCallPair[];
  /** Null on a masked read, and once the place gave the bodies up. */
  bodies: MockCallBodiesWire | null;
}

export type MockCallViewWire = 'masked' | 'raw';

/** A running mock's store: one list a list route. */
export interface MockListStateWire {
  routeUid: string;
  rows: JsonValue[];
}

/** A mock took calls: the latest call's number, in the log that opened at `startedAt`. */
export interface MockCallsChangedWire {
  workspaceId: string;
  mockUid: string;
  /** When the log opened — a mock's numbers begin at 1 again each time it starts. */
  startedAt: number;
  latestSeq: number;
}

interface MockPlace {
  /** The place that runs the mock; absent, the answering engine's own door. */
  executionPlace?: ExecutionPlaceTarget;
}

interface MockTarget extends MockPlace {
  workspaceId: string;
  mockUid: string;
}

/** Set when the read could not ask the place it names; the answer beside it is empty. */
interface MockReadAnswer {
  refused?: MockReadRefusalWire;
}

interface MockHandOverTarget extends MockTarget {
  environmentId?: string | null;
}

export interface MockRpc {
  /**
   * Start a mock, or start it again: its store is seeded and its log
   * emptied. `port` starts it on another port this once; absent, the
   * port the mock holds. `otherDevices` asks the place to answer the
   * devices on its network too; absent, this computer alone.
   */
  startMock: {
    req: MockHandOverTarget & { port?: number; otherDevices?: boolean };
    res: MockStartAnswer;
  };
  /** Hand a running mock the saved mock and its values, whole. Its store and its log are kept. */
  updateMock: {
    req: MockHandOverTarget;
    res: MockRiderAnswer;
  };
  /** Hand a running mock the values alone — those of the references the saved mock names. */
  refreshMockValues: {
    req: MockHandOverTarget;
    res: MockRiderAnswer;
  };
  /** Hold the running mock against the saved one and its values as they resolve now. */
  compareMock: {
    req: MockHandOverTarget;
    res: MockCompareAnswer;
  };
  /** Put a running mock's store back to its seed rows. */
  clearMockState: {
    req: MockTarget;
    res: MockRiderAnswer;
  };
  /** Stop a mock. Its log stays until it starts again. */
  stopMock: {
    req: MockTarget;
    res: MockRiderAnswer;
  };

  /** The mocks of one workspace that run at the place. */
  listRunningMocks: {
    req: MockPlace & { workspaceId: string };
    res: MockReadAnswer & { mocks: RunningMockWire[] };
  };
  /**
   * The calls a mock took after call number `afterSeq` — every call it
   * keeps when absent. `startedAt` says which log answered: a reader
   * that holds rows of another one drops them. `null` = no log.
   * `events` are the log's rows that are no call, whole at every read
   * and the oldest first; absent from a place that writes none.
   */
  getMockCalls: {
    req: MockTarget & { afterSeq?: number };
    res: MockReadAnswer & { startedAt: number | null; calls: MockCallRowWire[]; events?: MockLogEventWire[] };
  };
  /** One call opened, by its number; `null` when the log no longer keeps it. */
  getMockCallDetail: {
    req: MockTarget & { seq: number; view: MockCallViewWire };
    res: MockReadAnswer & { detail: MockCallDetailWire | null };
  };
  /** A running mock's store; `null` when it does not run. */
  getMockState: {
    req: MockTarget;
    res: MockReadAnswer & { lists: MockListStateWire[] | null };
  };
}
