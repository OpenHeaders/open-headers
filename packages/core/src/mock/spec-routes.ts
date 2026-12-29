/**
 * Routes from the operations of a spec (the mocks plan — the bridges):
 * each operation a document writes, with every response it documents,
 * planned against the routes a mock holds.
 *
 * An operation is a route: its method, and its path with each `{id}`
 * the document templates written as a path value. Every response with a
 * status an answer may hold is an answer of that route — the lowest
 * success first, so the mock gives it, and the others beneath in the
 * document's order, there to be moved up or given a "When".
 *
 * A route the mock holds that takes the same calls is left as it
 * stands: a spec added a second time adds what the mock lacks and
 * changes nothing a person arranged. An operation whose path no route
 * takes, or whose responses name no status, makes no route and says
 * why.
 */

import { isValidMockStatus } from '../schemas/mock';
import type { AnswersMockRoute, FixedMockAnswer, MockRoute } from '../types/mock';
import { isCarriedHeader, listTakes, routeTakingCalls } from './exchange';
import { parseRoutePath } from './route-path';

/** Where a response's body comes from: an example the document writes, its schema, nothing, or a schema no body is made from. */
export type SpecBodySource = 'written' | 'schema' | 'none' | 'unmade';

/** One response an operation documents, as an answer would carry it. */
export interface SpecResponse {
  /** What the answer is called. */
  name: string;
  /** The status the document writes; 0 where it writes no number. */
  status: number;
  headers: ReadonlyArray<{ key: string; value: string }>;
  /** Headers the document names with no value. */
  headersWithoutValue: number;
  body: string;
  bodyFrom: SpecBodySource;
}

/** One operation of a spec. */
export interface SpecOperation {
  method: string;
  /** The path as the document templates it: `/orders/{id}`. */
  path: string;
  /** The responses it documents, in the document's order. */
  responses: readonly SpecResponse[];
}

/** An answer a planned route holds, as a surface names it. */
export interface SpecPlannedAnswer {
  uid: string;
  status: number;
  name: string;
  bodyFrom: SpecBodySource;
}

interface SpecRouteLine {
  method: string;
  /** The route's path; the document's own where no route takes it. */
  path: string;
}

export type SpecRoutePlan = SpecRouteLine &
  (
    | {
        standing: 'new';
        /** The route to write. */
        route: AnswersMockRoute;
        answers: SpecPlannedAnswer[];
        /** Headers its answers do not repeat, and the ones the document names with no value. */
        headersLeftOut: number;
        /** Responses the document writes under no status number. */
        responsesLeftOut: number;
        /** Set where a list of the mock takes the route's calls first. */
        behindList: boolean;
      }
    /** The mock holds a route that takes the same calls. */
    | { standing: 'held' }
    /** No response names a status an answer may hold; the path is none a route takes. */
    | { standing: 'left-out'; reason: 'status' | 'path' }
  );

const TEMPLATED_SEGMENT = /^\{([A-Za-z_][A-Za-z0-9_-]*)\}([^{}]*)$/;
const NAME_CHARACTER = /^[A-Za-z0-9_-]/;

function decoded(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * The route path of a path as a document templates it: `{id}` a path
 * value, with what follows it in its segment kept (`{id}.json`), and
 * every other segment a literal, written decoded as a route holds it.
 * `null` where a route so written would not take the operation's calls:
 * a segment with more than its one value (`{from}-{to}`), a value whose
 * name a route cannot write, a literal a route reads as a value.
 */
export function routePathOfTemplate(template: string): string | null {
  if (!template.startsWith('/')) return null;
  const trimmed = template.length > 1 && template.endsWith('/') ? template.slice(0, -1) : template;
  if (trimmed === '/') return '/';
  const written: string[] = [];
  const values: boolean[] = [];
  for (const segment of trimmed.slice(1).split('/')) {
    if (!segment.includes('{') && !segment.includes('}')) {
      written.push(decoded(segment));
      values.push(false);
      continue;
    }
    const match = TEMPLATED_SEGMENT.exec(segment);
    if (match === null || NAME_CHARACTER.test(match[2])) return null;
    written.push(`:${match[1]}${match[2]}`);
    values.push(true);
  }
  const path = `/${written.join('/')}`;
  const read = parseRoutePath(path);
  if (read === null || read.length !== values.length) return null;
  return read.every((segment, at) => (segment.kind === 'value') === values[at]) ? path : null;
}

/** The responses an answer may hold, the lowest success leading and the rest in the document's order. */
function answeredFirst(responses: readonly SpecResponse[]): SpecResponse[] {
  const answered = responses.filter((response) => isValidMockStatus(response.status));
  const successes = answered.map((response) => response.status).filter((status) => status < 300);
  if (successes.length === 0) return answered;
  const lead = Math.min(...successes);
  return [
    ...answered.filter((response) => response.status === lead),
    ...answered.filter((response) => response.status !== lead),
  ];
}

/**
 * What a spec's operations write to a mock that holds `routes`, an
 * entry an operation, in the document's order. `mintUid` gives each new
 * row its stable id. Two operations that take the same calls make one
 * route: the second finds the first's.
 */
export function planSpecRoutes(
  routes: readonly MockRoute[],
  operations: readonly SpecOperation[],
  mintUid: () => string,
): SpecRoutePlan[] {
  const standing: MockRoute[] = [...routes];
  return operations.map((operation): SpecRoutePlan => {
    const method = operation.method.toUpperCase();
    const path = routePathOfTemplate(operation.path);
    const segments = path === null ? null : parseRoutePath(path);
    if (path === null || segments === null) {
      return { method, path: operation.path, standing: 'left-out', reason: 'path' };
    }
    const responses = answeredFirst(operation.responses);
    if (responses.length === 0) return { method, path, standing: 'left-out', reason: 'status' };
    if (routeTakingCalls(standing, method, segments) !== undefined) return { method, path, standing: 'held' };

    let headersLeftOut = 0;
    const answers = responses.map((response): FixedMockAnswer => {
      const carried = response.headers.filter(({ key }) => isCarriedHeader(key));
      headersLeftOut += response.headers.length - carried.length + response.headersWithoutValue;
      return {
        uid: mintUid(),
        name: response.name,
        when: [],
        status: response.status,
        headers: carried.map(({ key, value }) => ({ uid: mintUid(), key, value })),
        body: response.body,
      };
    });
    const route: AnswersMockRoute = { uid: mintUid(), kind: 'answers', method, path, answers };
    const behindList = listTakes(routes, method, segments);
    standing.push(route);
    return {
      method,
      path,
      standing: 'new',
      route,
      answers: answers.map(({ uid, status, name }, at) => ({ uid, status, name, bodyFrom: responses[at].bodyFrom })),
      headersLeftOut,
      responsesLeftOut: operation.responses.length - responses.length,
      behindList,
    };
  });
}
