/**
 * A route from an exchange (the mocks plan — the bridges): one call and
 * the answer it got, as a saved response, an operation of a spec or a
 * response observed in a browser holds it, made into what a mock keeps.
 *
 * The path is the one the call's address was written with: a request's
 * `/orders/:id` stays a path value, an observed `/orders/42` stays a
 * literal. The method and the path name the route. Where the mock holds
 * a route that takes the same calls, the exchange becomes an answer of
 * that route, placed first — the mock answers with it from then on and
 * the answers it had stand beneath. Else it is a route of its own.
 *
 * The answer carries every header but the ones a mock must not repeat:
 * a cookie the server set, the framing and the encoding of a body the
 * mock keeps as plain text and frames itself, the headers of one
 * connection, and the cross-origin headers the runner writes by its own
 * rule.
 */

import { isValidMockStatus } from '../schemas/mock';
import type { AnswersMockRoute, FixedMockAnswer, MockRoute } from '../types/mock';
import { parseUrlQuery, splitUrlPath } from '../utils/url';
import { addAnswer } from './edit';
import { callPathSegments, parseRoutePath, type RouteSegment } from './route-path';
import { LIST_COLLECTION_METHODS, LIST_ROW_METHODS } from './routes';
import { isKnownRoute } from './unknown';

/** One call and the answer it got. */
export interface MockExchange {
  /** What the answer is called. */
  name: string;
  method: string;
  /** The call's address as its source wrote it — references and path values as written. */
  address: string;
  status: number;
  headers: ReadonlyArray<{ key: string; value: string }>;
  body: string;
}

const LEFT_OUT_HEADERS: ReadonlySet<string> = new Set([
  'set-cookie',
  'content-encoding',
  'content-length',
  'transfer-encoding',
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'te',
  'trailer',
  'upgrade',
]);

const LEFT_OUT_PREFIX = 'access-control-';

/** Whether an answer of a mock repeats a header an exchange carried. */
export function isCarriedHeader(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return lower !== '' && !LEFT_OUT_HEADERS.has(lower) && !lower.startsWith(LEFT_OUT_PREFIX);
}

/**
 * The path a route takes from a call's address: what follows the host,
 * without the query and the fragment. `null` where that is no route
 * path — a reference inside it, a blank segment.
 */
export function routePathOfAddress(address: string): string | null {
  const { path } = splitUrlPath(parseUrlQuery(address.trim()).base);
  const mark = path.indexOf('#');
  const written = (mark === -1 ? path : path.slice(0, mark)) || '/';
  return parseRoutePath(written) === null ? null : written;
}

/**
 * The address a call observed on the wire hands an exchange: its path
 * as a route writes it. A mock decodes a call's segments before it
 * holds a route's against them, so each segment is written decoded.
 * `null` where a route so written would not take the call again — a
 * segment that decodes to a `/`, a `?`, a `#` or a blank, one a route
 * reads as a path value, an address that is no URL.
 */
export function observedCallAddress(url: string): string | null {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return null;
  }
  const segments = callPathSegments(pathname);
  if (segments === null) return null;
  const path = `/${segments.join('/')}`;
  const written = parseRoutePath(path);
  if (written === null || written.length !== segments.length) return null;
  return written.every((segment, at) => segment.kind === 'literal' && segment.text === segments[at]) ? path : null;
}

function sameSegment(a: RouteSegment, b: RouteSegment): boolean {
  if (a.kind === 'literal') return b.kind === 'literal' && a.text === b.text;
  return b.kind === 'value' && a.suffix === b.suffix;
}

/** Whether two paths take the same calls: their literals agree, their values stand at the same places. */
function sameCalls(a: readonly RouteSegment[], b: readonly RouteSegment[]): boolean {
  return a.length === b.length && a.every((segment, at) => sameSegment(segment, b[at]));
}

/** The first stored route with answers that takes the calls of a method and a path: the one such a call lands on. */
export function routeTakingCalls(
  routes: readonly MockRoute[],
  method: string,
  path: readonly RouteSegment[],
): AnswersMockRoute | undefined {
  return routes.find((route): route is AnswersMockRoute => {
    if (!isKnownRoute(route) || route.kind !== 'answers' || route.method !== method) return false;
    const own = parseRoutePath(route.path);
    return own !== null && sameCalls(own, path);
  });
}

/** Whether a list stored in the mock takes the calls of a method and a path — a route added after it never answers them. */
export function listTakes(routes: readonly MockRoute[], method: string, path: readonly RouteSegment[]): boolean {
  return routes.some((route) => {
    if (!isKnownRoute(route) || route.kind !== 'list') return false;
    const list = parseRoutePath(route.path);
    if (list === null) return false;
    if (LIST_COLLECTION_METHODS.includes(method) && sameCalls(list, path)) return true;
    // A row of the list is its path and one more segment: a path value there ties with it, a literal outranks it.
    const last = path[path.length - 1];
    return LIST_ROW_METHODS.includes(method) && last?.kind === 'value' && sameCalls(list, path.slice(0, -1));
  });
}

/** What an exchange writes to a mock: one route, whole. */
export interface ExchangeRouteWrite {
  /** The route to write — a new one, or the mock's own with the answer placed first. */
  route: AnswersMockRoute;
  /** Whether the route is new to the mock, or one it held. */
  kind: 'new-route' | 'new-answer';
  answerUid: string;
  /** How many of the exchange's headers the answer does not repeat. */
  headersLeftOut: number;
  /** Set where a list of the mock takes the route's calls first. */
  behindList: boolean;
}

export type ExchangeRouteResult =
  | { ok: true; write: ExchangeRouteWrite }
  /** The status is none an answer may hold; the address names no path a route takes. */
  | { ok: false; reason: 'status' | 'path' };

/** Whether an exchange can be made a route at all — said before a surface offers it. */
export function exchangeRouteRefusal(exchange: Pick<MockExchange, 'status' | 'address'>): 'status' | 'path' | null {
  if (!isValidMockStatus(exchange.status)) return 'status';
  return routePathOfAddress(exchange.address) === null ? 'path' : null;
}

/**
 * The route an exchange writes to a mock that holds `routes`. `mintUid`
 * gives each new row its stable id.
 */
export function routeFromExchange(
  routes: readonly MockRoute[],
  exchange: MockExchange,
  mintUid: () => string,
): ExchangeRouteResult {
  const refusal = exchangeRouteRefusal(exchange);
  if (refusal !== null) return { ok: false, reason: refusal };
  const path = routePathOfAddress(exchange.address);
  const segments = path === null ? null : parseRoutePath(path);
  if (path === null || segments === null) return { ok: false, reason: 'path' };

  const method = exchange.method.toUpperCase();
  const carried = exchange.headers.filter(({ key }) => isCarriedHeader(key));
  const answer: FixedMockAnswer = {
    uid: mintUid(),
    name: exchange.name,
    when: [],
    status: exchange.status,
    headers: carried.map(({ key, value }) => ({ uid: mintUid(), key, value })),
    body: exchange.body,
  };
  const headersLeftOut = exchange.headers.length - carried.length;

  const held = routeTakingCalls(routes, method, segments);
  if (held !== undefined) {
    const route = addAnswer(held, answer, held.answers[0]?.uid);
    return { ok: true, write: { route, kind: 'new-answer', answerUid: answer.uid, headersLeftOut, behindList: false } };
  }
  const route: AnswersMockRoute = { uid: mintUid(), kind: 'answers', method, path, answers: [answer] };
  return {
    ok: true,
    write: {
      route,
      kind: 'new-route',
      answerUid: answer.uid,
      headersLeftOut,
      behindList: listTakes(routes, method, segments),
    },
  };
}
