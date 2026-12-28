/**
 * What a call leaves (the mocks plan — the log): a ring a mock, in
 * memory at the place, split as the workflow run feed splits a run —
 * the ROW is the bounded fact a surface lists, the rest is read when a
 * row is opened.
 *
 * The place keeps real values. A masked read gives the headers and the
 * query with their secrets as markers (the traffic log's masker) and no
 * body; a raw read gives everything as it came. Who may read raw is the
 * wire's to say. A row says which headers its call carried by their
 * names alone, as a masked read shows them: never a value.
 *
 * Bodies are bounded across every mock: past the budget the oldest calls
 * give theirs up first, never the call being recorded. A log is kept
 * after its mock stops and emptied when the mock starts again.
 *
 * A log also says what happened to its mock: that it started, was
 * handed the saved mock again, stopped. Such a row is no call — it
 * holds no number and takes none of the calls' places. It sits after
 * the call that came before it and leaves with the calls around it.
 */

import { MOCK_CALLER_KEY_HEADER, type MockCallPair } from '@openheaders/core/mock';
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
  /** The names of the headers the call carried, lower-cased, each once. */
  headerNames: string[];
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

interface MockLogEventPlace {
  /** ms since epoch. */
  at: number;
  /** The number of the call before it — 0 where no call came first. */
  afterSeq: number;
}

/** A row of the log that is no call. */
export type MockLogEvent =
  | ({ kind: 'started'; port: number } & MockLogEventPlace)
  | ({ kind: 'updated' | 'stopped' } & MockLogEventPlace);

export interface MockCallLogs {
  /** A mock starts at `at` on `port`: its log is emptied, and its first row says so. */
  open(key: string, at: number, port: number): void;
  /** When the log was opened; `null` for a mock that has never started. */
  openedAt(key: string): number | null;
  /** Write a call's row: the log numbers it and names the headers it carried. */
  record(key: string, fact: Omit<MockCallRow, 'seq' | 'headerNames'>, exchange: MockCallExchange): MockCallRow;
  /** A mock was handed the saved mock again, or stopped: a row after the latest call. Nothing for a mock with no log. */
  note(key: string, kind: 'updated' | 'stopped', at: number): void;
  /** How many calls the log numbered since it was opened — those it no longer keeps among them. */
  count(key: string): number;
  /** The rows the log keeps after call number `afterSeq` — all of them from 0. */
  rows(key: string, afterSeq?: number): MockCallRow[];
  /** The rows that are no call, the oldest first. */
  events(key: string): MockLogEvent[];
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
  openedAt: number;
  kept: Kept[];
  events: MockLogEvent[];
  nextSeq: number;
}

function namesOf(headers: readonly MockCallPair[]): string[] {
  return [...new Set(headers.map(({ key }) => key.toLowerCase()))];
}

/** A caller's key is a secret whatever its shape: the masker's own reading is by shape alone. */
function maskHeader(key: string, value: string): string {
  return key.toLowerCase() === MOCK_CALLER_KEY_HEADER ? redactionMarker(value) : redactHeaderValue(key, value);
}

function maskHeaders(headers: readonly MockCallPair[]): MockCallPair[] {
  return headers.map(({ key, value }) => ({ key, value: maskHeader(key, value) }));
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
    open(key, at, port) {
      for (const entry of logs.get(key)?.kept ?? []) giveUpBodies(entry);
      logs.set(key, { openedAt: at, kept: [], events: [{ kind: 'started', at, afterSeq: 0, port }], nextSeq: 1 });
    },
    openedAt(key) {
      return logs.get(key)?.openedAt ?? null;
    },
    record(key, fact, exchange) {
      let log = logs.get(key);
      if (log === undefined) {
        log = { openedAt: fact.at, kept: [], events: [], nextSeq: 1 };
        logs.set(key, log);
      }
      const entry: Kept = {
        row: { seq: log.nextSeq++, ...fact, headerNames: namesOf(exchange.callHeaders) },
        query: exchange.query,
        callHeaders: exchange.callHeaders,
        replyHeaders: exchange.replyHeaders,
        bodies: exchange.bodies,
        bodySize: exchange.bodies.call.length + exchange.bodies.reply.length,
      };
      log.kept.push(entry);
      if (log.kept.length > maxRows) {
        const dropped = log.kept.shift();
        if (dropped !== undefined) {
          giveUpBodies(dropped);
          // What happened before a call the log gave up leaves with it.
          while (log.events.length > 0 && log.events[0].afterSeq < dropped.row.seq) log.events.shift();
        }
      }
      holding.add(entry);
      heldSize += entry.bodySize;
      for (const oldest of holding) {
        if (heldSize <= bodyBudget || oldest === entry) break;
        giveUpBodies(oldest);
      }
      return entry.row;
    },
    note(key, kind, at) {
      const log = logs.get(key);
      if (log === undefined) return;
      log.events.push({ kind, at, afterSeq: log.nextSeq - 1 });
      if (log.events.length > maxRows) log.events.shift();
    },
    count(key) {
      return (logs.get(key)?.nextSeq ?? 1) - 1;
    },
    rows(key, afterSeq = 0) {
      const rows: MockCallRow[] = [];
      for (const entry of logs.get(key)?.kept ?? []) {
        if (entry.row.seq > afterSeq) rows.push(entry.row);
      }
      return rows;
    },
    events(key) {
      return [...(logs.get(key)?.events ?? [])];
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
