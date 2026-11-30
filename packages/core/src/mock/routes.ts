/**
 * Which route a call lands on (the mocks plan — path precedence).
 *
 * Among the routes whose method and path take the call, a literal
 * segment wins over a path value at the first segment where two routes
 * differ: `/notes/archived` before `/notes/:id`. Routes that do not
 * differ that way tie, and the one stored first wins.
 *
 * A list route takes two shapes of call: its own path (GET, POST) and
 * its path with one more segment, the row's `id` (GET, PUT, PATCH,
 * DELETE). That last segment counts as a path value.
 *
 * OPTIONS: a route that declares OPTIONS for the path answers it.
 * Where none does, the runner answers it itself — a browser's preflight
 * needs no route.
 *
 * A route whose path does not read, and a route of a kind this build
 * does not know, take no call.
 */

import type { AnswersMockRoute, ListMockRoute, MockRoute } from '../types/mock';
import { callPathSegments, parseRoutePath, type RouteSegment } from './route-path';
import { isKnownRoute } from './unknown';

/** The methods a list answers at its own path. */
export const LIST_COLLECTION_METHODS: readonly string[] = ['GET', 'POST'];
/** The methods a list answers at `<path>/:id`. */
export const LIST_ROW_METHODS: readonly string[] = ['GET', 'PUT', 'PATCH', 'DELETE'];

export type RouteMatch =
  | { kind: 'answers'; route: AnswersMockRoute; pathValues: Map<string, string> }
  | { kind: 'list'; route: ListMockRoute }
  | { kind: 'list-row'; route: ListMockRoute; id: string }
  /** No route declares OPTIONS for the path: the runner's own answer. */
  | { kind: 'runner-options' }
  | { kind: 'none' };

interface Candidate {
  match: RouteMatch;
  /** One flag a segment of the call: whether the route names it literally. */
  literal: boolean[];
}

/** The route a call lands on. `method` is upper case; `path` carries no query. */
export function matchRoute(routes: readonly MockRoute[], method: string, path: string): RouteMatch {
  const segments = callPathSegments(path);
  if (segments === null) return { kind: 'none' };

  let best: Candidate | null = null;
  for (const route of routes) {
    const candidate = candidateOf(route, method, segments);
    if (candidate !== null && (best === null || outranks(candidate.literal, best.literal))) best = candidate;
  }
  if (best !== null) return best.match;
  return method === 'OPTIONS' ? { kind: 'runner-options' } : { kind: 'none' };
}

/** Whether `a` names a segment literally where `b` takes a value, at the first segment they differ. */
function outranks(a: readonly boolean[], b: readonly boolean[]): boolean {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return a[i];
  }
  return false;
}

function candidateOf(route: MockRoute, method: string, call: readonly string[]): Candidate | null {
  if (!isKnownRoute(route)) return null;
  const pattern = parseRoutePath(route.path);
  if (pattern === null) return null;

  if (route.kind === 'answers') {
    if (route.method !== method || pattern.length !== call.length) return null;
    const pathValues = takeValues(pattern, call);
    if (pathValues === null) return null;
    return { match: { kind: 'answers', route, pathValues }, literal: literalFlags(pattern) };
  }

  if (pattern.length === call.length) {
    if (!LIST_COLLECTION_METHODS.includes(method) || takeValues(pattern, call) === null) return null;
    return { match: { kind: 'list', route }, literal: literalFlags(pattern) };
  }
  if (pattern.length + 1 !== call.length || !LIST_ROW_METHODS.includes(method)) return null;
  if (takeValues(pattern, call.slice(0, -1)) === null) return null;
  return {
    match: { kind: 'list-row', route, id: call[call.length - 1] },
    literal: [...literalFlags(pattern), false],
  };
}

function literalFlags(pattern: readonly RouteSegment[]): boolean[] {
  return pattern.map((segment) => segment.kind === 'literal');
}

/** The path values a pattern takes from a call of the same length, or `null` when a segment does not fit. */
function takeValues(pattern: readonly RouteSegment[], call: readonly string[]): Map<string, string> | null {
  const values = new Map<string, string>();
  for (let i = 0; i < pattern.length; i += 1) {
    const segment = pattern[i];
    const text = call[i];
    if (segment.kind === 'literal') {
      if (segment.text !== text) return null;
      continue;
    }
    if (!text.endsWith(segment.suffix) || text.length === segment.suffix.length) return null;
    values.set(segment.name, text.slice(0, text.length - segment.suffix.length));
  }
  return values;
}
