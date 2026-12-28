/**
 * The mock runner (the mocks plan — one runner, blind to its door).
 *
 * It is HANDED a mock — its routes and answers as stored, unresolved —
 * with the map of values its references resolve to, and runs what it
 * was given: it holds no workspace and reads none. A running mock is
 * kept by its workspace and its id, never by the active workspace.
 *
 * A door (a port on the desktop app, a server's one address) reads a
 * call off its socket and asks here; the runner answers from the call
 * alone and never learns which socket it came in on. Which route takes
 * a call, which answer is given and what a `{{call.…}}` reads are the
 * mock module's (`@openheaders/core/mock`); the values are substituted
 * once a call, here.
 *
 * Start seeds the store and empties the log. Update swaps the mock and
 * its values and keeps both; Refresh swaps the values alone. Compare
 * holds a mock and its values against what runs and says, of each, only
 * whether it is the same. Clear puts the store back to the seed rows.
 * Stop ends the mock and its store; its log stays until it starts
 * again. A Start, an Update and a Stop each leave a row in the log,
 * among the calls. Nothing outlives the process.
 */

import { createHash, timingSafeEqual } from 'node:crypto';
import { validateHeaderName, validateHeaderValue } from 'node:http';
import { isDeepStrictEqual } from 'node:util';
import {
  callerKeyName,
  isFixedAnswer,
  isKnownRoute,
  isKnownWhenRow,
  MOCK_CALLER_KEY_HEADER,
  type MockCall,
  type MockCallPair,
  type MockValues,
  matchRoute,
  resolveForCall,
  selectAnswer,
} from '@openheaders/core/mock';
import { MAX_MOCK_DELAY_MS } from '@openheaders/core/schemas';
import type { FixedMockAnswer, JsonObject, JsonValue, ListMockRoute, Mock, MockAnswer } from '@openheaders/core/types';
import type { DynamicRuntime } from '@openheaders/core/variables';
import { shapeBodyContent } from '../daemon/proxy/body-store';
import {
  createMockCallLogs,
  type MockCallDetail,
  type MockCallRow,
  type MockCallView,
  type MockLogEvent,
} from './call-log';
import { MOCK_CALL_BODY_CAP_BYTES, MOCK_LOG_BODY_BUDGET, MOCK_LOG_ROWS, MOCK_STORE_CAP_BYTES } from './caps';
import { createMockListStore, type ListWrite, type MockListState, type MockListStore } from './list-store';
import { type MockPlacePolicy, refusalOf } from './who-may-call';

/** The values a mock's references resolve to, by a reference's own text: `host`, `env.host`, `vault.key`. */
export type HandedValues = Readonly<Record<string, string>>;

/** What Start and Update hand the place. */
export interface HandedMock {
  workspaceId: string;
  mock: Mock;
  values: HandedValues;
}

/** What runs held against what was handed: of each, only whether it is the same. */
export interface MockComparison {
  mock: 'same' | 'different';
  values: 'same' | 'different';
}

/** One call as a door read it off its socket. */
export interface IncomingCall {
  method: string;
  /** The request target as it came in: the path and, after `?`, the query. */
  target: string;
  headers: readonly MockCallPair[];
  /** The body's bytes; `null` when it ran past the cap and the door stopped reading. */
  body: Buffer | null;
}

export interface MockReply {
  status: number;
  headers: MockCallPair[];
  body: string;
}

export interface RunningMock {
  workspaceId: string;
  mockUid: string;
  /** Set where the mock as it runs asks its callers a key — every call is held to it. */
  requiresKey?: boolean;
  /** ms since epoch. */
  startedAt: number;
}

export interface MockRunnerOptions {
  policy: MockPlacePolicy;
  now?: () => number;
  dynamic?: DynamicRuntime;
  /** Told of each call as its row is written, before the answer is held back. */
  onCall?: (workspaceId: string, mockUid: string, row: MockCallRow) => void;
}

export interface MockRunner {
  /**
   * Start a mock, or start it again: the store is seeded, the log
   * emptied. `port` is the one its door answers on — the mock's own
   * unless the door says another — and only the log's first row reads it.
   */
  start(handed: HandedMock, port?: number): void;
  /** Swap a running mock's routes and values; the store and the log are kept. False when it is not running. */
  update(handed: HandedMock): boolean;
  /** Swap a running mock's values alone, whole. False when it is not running. */
  refresh(workspaceId: string, mockUid: string, values: HandedValues): boolean;
  /** Hold a mock and its values against what runs; `null` when it is not running. */
  compare(handed: HandedMock): MockComparison | null;
  /** Put a running mock's store back to its seed rows. False when it is not running. */
  clear(workspaceId: string, mockUid: string): boolean;
  /** Stop a mock. Its log is kept until it starts again. False when it was not running. */
  stop(workspaceId: string, mockUid: string): boolean;
  stopAll(): void;
  /** Answer one call. `null` when the mock is not running, or stopped while the answer was held back. */
  handle(workspaceId: string, mockUid: string, call: IncomingCall): Promise<MockReply | null>;
  list(): RunningMock[];
  /** The calls a mock's log keeps after call number `afterSeq` — all of them from 0. */
  calls(workspaceId: string, mockUid: string, afterSeq?: number): MockCallRow[];
  /** How many calls a mock took since it started — those its log no longer keeps among them. */
  callCount(workspaceId: string, mockUid: string): number;
  /** The rows of a mock's log that are no call — it started, was updated, stopped — the oldest first. */
  logEvents(workspaceId: string, mockUid: string): MockLogEvent[];
  /** When the log a mock's calls are read from was opened; `null` for a mock that has never started. */
  logStartedAt(workspaceId: string, mockUid: string): number | null;
  callDetail(workspaceId: string, mockUid: string, seq: number, view: MockCallView): MockCallDetail | null;
  /** A running mock's store, a list a list route; `null` when it is not running. */
  state(workspaceId: string, mockUid: string): MockListState[] | null;
}

interface Running {
  workspaceId: string;
  mock: Mock;
  values: MockValues;
  store: MockListStore;
  startedAt: number;
  stopped: AbortController;
}

/** A call before a route took it. */
type UnroutedCall = Omit<MockCall, 'pathValues'>;

/** What the runner gives a call, before it is held back. */
interface Given {
  reply: MockReply;
  routeUid: string | null;
  answerUid: string | null;
  delayMs: number;
}

function json(status: number, value: JsonValue): MockReply {
  return { status, headers: [{ key: 'Content-Type', value: 'application/json' }], body: JSON.stringify(value) };
}

function unrouted(reply: MockReply): Given {
  return { reply, routeUid: null, answerUid: null, delayMs: 0 };
}

function listed(routeUid: string, reply: MockReply): Given {
  return { reply, routeUid, answerUid: null, delayMs: 0 };
}

function keyOf(workspaceId: string, mockUid: string): string {
  return `${workspaceId} ${mockUid}`;
}

function headerOf(headers: readonly MockCallPair[], name: string): string | undefined {
  return headers.find((header) => header.key.toLowerCase() === name)?.value;
}

function splitTarget(target: string): { path: string; query: MockCallPair[] } {
  const mark = target.indexOf('?');
  if (mark === -1) return { path: target, query: [] };
  const query = [...new URLSearchParams(target.slice(mark + 1))].map(([key, value]) => ({ key, value }));
  return { path: target.slice(0, mark), query };
}

function valuesOf(values: HandedValues): MockValues {
  return new Map(Object.entries(values));
}

function sameValues(held: MockValues, handed: HandedValues): boolean {
  const entries = Object.entries(handed);
  return entries.length === held.size && entries.every(([name, value]) => held.get(name) === value);
}

function listRoutesOf(mock: Mock): ListMockRoute[] {
  const lists: ListMockRoute[] = [];
  for (const route of mock.routes) {
    if (isKnownRoute(route) && route.kind === 'list') lists.push(route);
  }
  return lists;
}

/** A route's answers as they are judged: each "when" row's value resolved for the call. */
function withWhenResolved(answers: readonly MockAnswer[], resolve: (text: string) => string): MockAnswer[] {
  return answers.map((answer) =>
    isFixedAnswer(answer)
      ? {
          ...answer,
          when: answer.when.map((row) =>
            isKnownWhenRow(row) && row.kind === 'equals' ? { ...row, value: resolve(row.value) } : row,
          ),
        }
      : answer,
  );
}

/** An answer's headers, resolved. A row turned off, or one no HTTP reply can carry, is left out. */
function headersOf(answer: FixedMockAnswer, resolve: (text: string) => string): MockCallPair[] {
  const headers: MockCallPair[] = [];
  for (const row of answer.headers) {
    if (row.enabled === false) continue;
    const key = resolve(row.key).trim();
    const value = resolve(row.value);
    try {
      validateHeaderName(key);
      validateHeaderValue(key, value);
    } catch {
      continue;
    }
    headers.push({ key, value });
  }
  return headers;
}

function jsonObjectOf(call: UnroutedCall): JsonObject | null {
  if (call.bodyEncoding === 'base64') return null;
  try {
    const parsed: JsonValue = JSON.parse(call.body);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** The runner's own answer to a browser's preflight: what was asked for, given back. */
function preflight(headers: readonly MockCallPair[]): MockReply {
  const reply: MockReply = { status: 204, headers: [], body: '' };
  const method = headerOf(headers, 'access-control-request-method');
  const asked = headerOf(headers, 'access-control-request-headers');
  if (method !== undefined) reply.headers.push({ key: 'Access-Control-Allow-Methods', value: method });
  if (asked !== undefined) reply.headers.push({ key: 'Access-Control-Allow-Headers', value: asked });
  return reply;
}

/** Let the page of an allowed origin read the reply — unless the answer says so itself. */
function readableFrom(reply: MockReply, origin: string): MockReply {
  if (headerOf(reply.headers, 'access-control-allow-origin') !== undefined) return reply;
  return {
    ...reply,
    headers: [
      ...reply.headers,
      { key: 'Access-Control-Allow-Origin', value: origin },
      { key: 'Vary', value: 'Origin' },
    ],
  };
}

/** Whether two texts are the same, told in a time that says nothing of where they part. */
function sameSecret(sent: string, asked: string): boolean {
  const digest = (text: string): Buffer => createHash('sha256').update(text).digest();
  return timingSafeEqual(digest(sent), digest(asked));
}

/**
 * Whether a call carries the key its mock asks. A key no value was
 * handed for is one no caller can send: the mock refuses every call
 * rather than answer without it.
 */
function carriesKey(mock: Mock, values: MockValues, headers: readonly MockCallPair[]): boolean {
  const name = callerKeyName(mock);
  const asked = name === null ? undefined : values.get(name);
  const sent = headerOf(headers, MOCK_CALLER_KEY_HEADER);
  return asked !== undefined && asked !== '' && sent !== undefined && sameSecret(sent, asked);
}

function heldBack(ms: number, stopped: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const done = (): void => {
      clearTimeout(timer);
      stopped.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    stopped.addEventListener('abort', done);
  });
}

function written(write: ListWrite, status: number, id: string): MockReply {
  if (write.ok) return json(status, write.row);
  switch (write.reason) {
    case 'id-taken':
      return json(409, { error: 'A row with that id exists', id });
    case 'no-row':
      return json(404, { error: 'No row with that id', id });
    case 'store-full':
      return json(507, { error: 'Store full', limitBytes: MOCK_STORE_CAP_BYTES });
  }
}

const NOT_AN_OBJECT = { error: 'Body is not a JSON object' };

export function createMockRunner(options: MockRunnerOptions): MockRunner {
  const { policy, dynamic, onCall } = options;
  const now = options.now ?? Date.now;
  const runs = new Map<string, Running>();
  const logs = createMockCallLogs(MOCK_LOG_ROWS, MOCK_LOG_BODY_BUDGET);

  function give(running: Running, call: UnroutedCall): Given {
    const { method, path } = call;
    const { store } = running;
    const match = matchRoute(running.mock.routes, method, path);
    switch (match.kind) {
      case 'none':
        return unrouted(json(404, { error: 'No route matched', method, path }));
      case 'runner-options':
        return unrouted(preflight(call.headers));
      case 'answers': {
        const routeUid = match.route.uid;
        const routed: MockCall = { ...call, pathValues: match.pathValues };
        const resolve = (text: string): string => resolveForCall(text, routed, running.values, dynamic);
        const answer = selectAnswer(withWhenResolved(match.route.answers, resolve), routed);
        if (answer === null) return listed(routeUid, json(404, { error: 'No answer matched', method, path }));
        return {
          reply: { status: answer.status, headers: headersOf(answer, resolve), body: resolve(answer.body) },
          routeUid,
          answerUid: answer.uid,
          delayMs: Math.min(answer.delayMs ?? 0, MAX_MOCK_DELAY_MS),
        };
      }
      case 'list': {
        const routeUid = match.route.uid;
        if (method === 'GET') return listed(routeUid, json(200, store.rows(routeUid)));
        const row = jsonObjectOf(call);
        if (row === null) return listed(routeUid, json(400, NOT_AN_OBJECT));
        return listed(routeUid, written(store.add(routeUid, row), 201, String(row.id)));
      }
      case 'list-row': {
        const routeUid = match.route.uid;
        const { id } = match;
        const missing = json(404, { error: 'No row with that id', id });
        if (method === 'GET') {
          const row = store.row(routeUid, id);
          return listed(routeUid, row === null ? missing : json(200, row));
        }
        if (method === 'DELETE') {
          return listed(routeUid, store.remove(routeUid, id) ? { status: 204, headers: [], body: '' } : missing);
        }
        const row = jsonObjectOf(call);
        if (row === null) return listed(routeUid, json(400, NOT_AN_OBJECT));
        const write = method === 'PUT' ? store.replace(routeUid, id, row) : store.merge(routeUid, id, row);
        return listed(routeUid, written(write, 200, id));
      }
    }
  }

  /**
   * Whether a call comes without the key its mock asks. A browser's
   * preflight carries no header of the page's own, so the runner's own
   * answer to one asks no key; the call that follows it does.
   */
  function lacksKey(running: Running, call: UnroutedCall): boolean {
    const { mock } = running;
    if (mock.callerKey === undefined || carriesKey(mock, running.values, call.headers)) return false;
    return matchRoute(mock.routes, call.method, call.path).kind !== 'runner-options';
  }

  /** The reply to a call a mock may not take, or the one its routes give. */
  function answer(running: Running, call: UnroutedCall, tooLarge: boolean): Given {
    const origin = headerOf(call.headers, 'origin');
    const refusal = refusalOf(headerOf(call.headers, 'host'), origin, running.mock.allowedOrigins, policy);
    if (refusal?.kind === 'host') return unrouted(json(403, { error: 'Host not allowed', host: refusal.host }));
    if (refusal?.kind === 'origin') return unrouted(json(403, { error: 'Origin not allowed', origin: refusal.origin }));
    const given = lacksKey(running, call)
      ? unrouted(json(401, { error: 'Caller key required', header: MOCK_CALLER_KEY_HEADER }))
      : tooLarge
        ? unrouted(json(413, { error: 'Body too large', limitBytes: MOCK_CALL_BODY_CAP_BYTES }))
        : give(running, call);
    return origin === undefined ? given : { ...given, reply: readableFrom(given.reply, origin) };
  }

  function end(key: string, running: Running): void {
    runs.delete(key);
    running.stopped.abort();
    logs.note(key, 'stopped', now());
  }

  return {
    start(handed, port = handed.mock.port) {
      const { workspaceId, mock } = handed;
      const key = keyOf(workspaceId, mock.uid);
      runs.get(key)?.stopped.abort();
      const store = createMockListStore(MOCK_STORE_CAP_BYTES);
      store.seed(listRoutesOf(mock));
      const startedAt = now();
      runs.set(key, {
        workspaceId,
        mock,
        values: valuesOf(handed.values),
        store,
        startedAt,
        stopped: new AbortController(),
      });
      logs.open(key, startedAt, port);
    },
    update(handed) {
      const key = keyOf(handed.workspaceId, handed.mock.uid);
      const running = runs.get(key);
      if (running === undefined) return false;
      running.mock = handed.mock;
      running.values = valuesOf(handed.values);
      running.store.adopt(listRoutesOf(handed.mock));
      logs.note(key, 'updated', now());
      return true;
    },
    refresh(workspaceId, mockUid, values) {
      const running = runs.get(keyOf(workspaceId, mockUid));
      if (running === undefined) return false;
      running.values = valuesOf(values);
      return true;
    },
    compare(handed) {
      const running = runs.get(keyOf(handed.workspaceId, handed.mock.uid));
      if (running === undefined) return null;
      return {
        mock: isDeepStrictEqual(running.mock, handed.mock) ? 'same' : 'different',
        values: sameValues(running.values, handed.values) ? 'same' : 'different',
      };
    },
    clear(workspaceId, mockUid) {
      const running = runs.get(keyOf(workspaceId, mockUid));
      if (running === undefined) return false;
      running.store.seed(listRoutesOf(running.mock));
      return true;
    },
    stop(workspaceId, mockUid) {
      const key = keyOf(workspaceId, mockUid);
      const running = runs.get(key);
      if (running === undefined) return false;
      end(key, running);
      return true;
    },
    stopAll() {
      for (const [key, running] of [...runs]) end(key, running);
    },
    async handle(workspaceId, mockUid, incoming) {
      const key = keyOf(workspaceId, mockUid);
      const running = runs.get(key);
      if (running === undefined) return null;

      const { path, query } = splitTarget(incoming.target);
      const body = incoming.body === null ? null : shapeBodyContent(incoming.body);
      const call: UnroutedCall = {
        method: incoming.method.toUpperCase(),
        path,
        query,
        headers: incoming.headers,
        body: body?.content ?? '',
        ...(body?.encoding === 'base64' ? { bodyEncoding: 'base64' } : {}),
      };
      const { reply, routeUid, answerUid, delayMs } = answer(running, call, body === null);

      const row = logs.record(
        key,
        { at: now(), method: call.method, path, status: reply.status, routeUid, answerUid },
        {
          query,
          callHeaders: [...call.headers],
          replyHeaders: reply.headers,
          bodies: {
            call: call.body,
            ...(call.bodyEncoding !== undefined ? { callEncoding: call.bodyEncoding } : {}),
            reply: reply.body,
          },
        },
      );
      onCall?.(workspaceId, mockUid, row);

      if (delayMs > 0) {
        await heldBack(delayMs, running.stopped.signal);
        if (running.stopped.signal.aborted) return null;
      }
      return reply;
    },
    list() {
      return [...runs.values()].map(({ workspaceId, mock, startedAt }) => ({
        workspaceId,
        mockUid: mock.uid,
        ...(mock.callerKey !== undefined ? { requiresKey: true } : {}),
        startedAt,
      }));
    },
    calls(workspaceId, mockUid, afterSeq) {
      return logs.rows(keyOf(workspaceId, mockUid), afterSeq);
    },
    callCount(workspaceId, mockUid) {
      return logs.count(keyOf(workspaceId, mockUid));
    },
    logEvents(workspaceId, mockUid) {
      return logs.events(keyOf(workspaceId, mockUid));
    },
    logStartedAt(workspaceId, mockUid) {
      return logs.openedAt(keyOf(workspaceId, mockUid));
    },
    callDetail(workspaceId, mockUid, seq, view) {
      return logs.detail(keyOf(workspaceId, mockUid), seq, view);
    },
    state(workspaceId, mockUid) {
      return runs.get(keyOf(workspaceId, mockUid))?.store.state() ?? null;
    },
  };
}
