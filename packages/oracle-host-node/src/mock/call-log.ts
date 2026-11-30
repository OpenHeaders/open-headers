/**
 * What a call leaves (the mocks plan — the log): a ring a mock, in
 * memory at the place, split as the workflow run feed splits a run —
 * the ROW is the bounded fact a surface lists, the rest is read when a
 * row is opened.
 *
 * The place keeps real values. A masked read gives the headers and the
 * query with their secrets as markers (the traffic log's masker) and no
 * body; a raw read gives everything as it came. Who may read raw is the
 * wire's to say.
 *
 * Bodies are bounded across every mock: past the budget the oldest calls
 * give theirs up first, never the call being recorded. A log is kept
 * after its mock stops and emptied when the mock starts again.
 */

import type { MockCallPair } from '@openheaders/core/mock';
import { isTokenShapedValue, redactHeaderValue, redactionMarker } from '@openheaders/core/traffic';

export interface MockCallRow {
  /** The call's place in its mock's log since the mock started. */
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

export interface MockCallBodies {
  call: string;
  callEncoding?: 'base64';
  reply: string;
}

export interface MockCallExchange {
  query: MockCallPair[];
  callHeaders: MockCallPair[];
  replyHeaders: MockCallPair[];
  bodies: MockCallBodies;
}

export interface MockCallDetail {
  row: MockCallRow;
  query: MockCallPair[];
  callHeaders: MockCallPair[];
  replyHeaders: MockCallPair[];
  /** Null on a masked read, and once the budget took them. */
  bodies: MockCallBodies | null;
}

export type MockCallView = 'masked' | 'raw';

export interface MockCallLogs {
  /** A mock starts: its log is emptied. */
  open(key: string): void;
  record(key: string, fact: Omit<MockCallRow, 'seq'>, exchange: MockCallExchange): MockCallRow;
  rows(key: string): MockCallRow[];
  detail(key: string, seq: number, view: MockCallView): MockCallDetail | null;
}

interface Kept {
  row: MockCallRow;
  query: MockCallPair[];
  callHeaders: MockCallPair[];
  replyHeaders: MockCallPair[];
  bodies: MockCallBodies | null;
  bodySize: number;
}

interface Log {
  kept: Kept[];
  nextSeq: number;
}

function maskHeaders(headers: readonly MockCallPair[]): MockCallPair[] {
  return headers.map(({ key, value }) => ({ key, value: redactHeaderValue(key, value) }));
}

function maskQuery(query: readonly MockCallPair[]): MockCallPair[] {
  return query.map(({ key, value }) => ({ key, value: isTokenShapedValue(value) ? redactionMarker(value) : value }));
}

export function createMockCallLogs(maxRows: number, bodyBudget: number): MockCallLogs {
  const logs = new Map<string, Log>();
  // Every call still holding its bodies, across mocks. Insertion order is age.
  const holding = new Set<Kept>();
  let heldSize = 0;

  function giveUpBodies(entry: Kept): void {
    if (!holding.delete(entry)) return;
    heldSize -= entry.bodySize;
    entry.bodies = null;
  }

  return {
    open(key) {
      for (const entry of logs.get(key)?.kept ?? []) giveUpBodies(entry);
      logs.set(key, { kept: [], nextSeq: 1 });
    },
    record(key, fact, exchange) {
      let log = logs.get(key);
      if (log === undefined) {
        log = { kept: [], nextSeq: 1 };
        logs.set(key, log);
      }
      const entry: Kept = {
        row: { seq: log.nextSeq++, ...fact },
        query: exchange.query,
        callHeaders: exchange.callHeaders,
        replyHeaders: exchange.replyHeaders,
        bodies: exchange.bodies,
        bodySize: exchange.bodies.call.length + exchange.bodies.reply.length,
      };
      log.kept.push(entry);
      if (log.kept.length > maxRows) {
        const dropped = log.kept.shift();
        if (dropped !== undefined) giveUpBodies(dropped);
      }
      holding.add(entry);
      heldSize += entry.bodySize;
      for (const oldest of holding) {
        if (heldSize <= bodyBudget || oldest === entry) break;
        giveUpBodies(oldest);
      }
      return entry.row;
    },
    rows(key) {
      return logs.get(key)?.kept.map((entry) => entry.row) ?? [];
    },
    detail(key, seq, view) {
      const entry = logs.get(key)?.kept.find((kept) => kept.row.seq === seq);
      if (entry === undefined) return null;
      if (view === 'raw') {
        const { row, query, callHeaders, replyHeaders, bodies } = entry;
        return { row, query, callHeaders, replyHeaders, bodies };
      }
      return {
        row: entry.row,
        query: maskQuery(entry.query),
        callHeaders: maskHeaders(entry.callHeaders),
        replyHeaders: maskHeaders(entry.replyHeaders),
        bodies: null,
      };
    },
  };
}
