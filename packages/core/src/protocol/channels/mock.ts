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
 */

import type { MockCallPair } from '../../mock/call';
import type { JsonValue } from '../../types';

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

/** A mock that runs at a place — a row of its door's own list. */
export interface RunningMockWire {
  workspaceId: string;
  mockUid: string;
  name: string;
  port: number;
  /** The addresses that answer. */
  addresses: string[];
  /** ms since epoch. */
  startedAt: number;
}

/**
 * Why the engine handed nothing over: its copy of the workspace holds
 * no such mock, or this host runs no mocks.
 */
export type MockRouteRefusal = 'no-mock' | 'no-place';

export type MockStartAnswer =
  | { success: true; port: number; addresses: string[] }
  | { success: false; reason: MockRouteRefusal }
  | { success: false; reason: 'bind-refused'; refusal: MockBindRefusalWire };

/** What a call about a running mock answers: done, or why not. */
export type MockRiderAnswer = { success: true } | { success: false; reason: MockRouteRefusal | 'not-running' };

export type MockSameness = 'same' | 'different';

/**
 * The running mock held against the saved one. Two facts: the mock
 * itself, and the values its references resolve to. Of the values the
 * place says only whether they are the same.
 */
export type MockCompareAnswer =
  | { success: true; mock: MockSameness; values: MockSameness }
  | { success: false; reason: MockRouteRefusal | 'not-running' };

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
}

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

interface MockTarget {
  workspaceId: string;
  mockUid: string;
}

interface MockHandOverTarget extends MockTarget {
  environmentId?: string | null;
}

export interface MockRpc {
  /**
   * Start a mock, or start it again: its store is seeded and its log
   * emptied. `port` starts it on another port this once; absent, the
   * port the mock holds.
   */
  startMock: {
    req: MockHandOverTarget & { port?: number };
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

  /** The mocks of one workspace that run at this engine's place. */
  listRunningMocks: {
    req: { workspaceId: string };
    res: { mocks: RunningMockWire[] };
  };
  /**
   * The calls a mock took after call number `afterSeq` — every call it
   * keeps when absent. `startedAt` says which log answered: a reader
   * that holds rows of another one drops them. `null` = no log.
   */
  getMockCalls: {
    req: MockTarget & { afterSeq?: number };
    res: { startedAt: number | null; calls: MockCallRowWire[] };
  };
  /** One call opened, by its number; `null` when the log no longer keeps it. */
  getMockCallDetail: {
    req: MockTarget & { seq: number; view: MockCallViewWire };
    res: { detail: MockCallDetailWire | null };
  };
  /** A running mock's store; `null` when it does not run. */
  getMockState: {
    req: MockTarget;
    res: { lists: MockListStateWire[] | null };
  };
}
