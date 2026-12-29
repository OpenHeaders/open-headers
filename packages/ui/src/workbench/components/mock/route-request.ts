/**
 * The request "Open in new request" starts from a mock: a route's method
 * and path at the mock's address, the bare address where the press
 * names no route, or a call the Log holds, sent again. A list is read at
 * its own path. Where the mock asks its callers a key, the request
 * carries the mock's own reference to it in the header the mock reads.
 *
 * Nothing is written: the request is a draft the person may send or
 * save.
 */

import { isKnownRoute, MOCK_CALLER_KEY_HEADER, type MockCallPair } from '@openheaders/core/mock';
import { isValidHttpMethod } from '@openheaders/core/schemas';
import type { Mock, MockRoute, Request } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';

export type MockRouteRequest = Omit<Request, 'uid' | 'path' | 'schemaVersion'>;

/** A route's path after the mock's address — an address may end in a path of its own. */
function routeAddress(address: string, path: string): string {
  return `${address.replace(/\/+$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
}

/** The mock's own reference to the key it asks of its callers, in the header it reads — nothing where it asks none. */
function callerKeyHeaders(mock: Pick<Mock, 'callerKey'>): MockRouteRequest['headers'] {
  return mock.callerKey === undefined
    ? []
    : [{ uid: generateUid(), key: MOCK_CALLER_KEY_HEADER, value: mock.callerKey }];
}

/** The request of `route` at `address` — the bare address for `null`; `null` for a route of a kind this build does not know. */
export function requestOfMockRoute(
  mock: Pick<Mock, 'name' | 'callerKey'>,
  address: string,
  route: MockRoute | null,
): MockRouteRequest | null {
  if (route !== null && !isKnownRoute(route)) return null;
  const method = route === null || route.kind === 'list' ? 'GET' : route.method;
  return {
    name: route === null ? mock.name : `${method} ${route.path}`,
    method,
    url: route === null ? address : routeAddress(address, route.path),
    headers: callerKeyHeaders(mock),
    params: [],
    // As a new request starts: nothing of it reads as an edit before the person makes one.
    auth: { type: 'inherit' },
    body: { type: 'none' },
  };
}

/** A call the Log holds, as much of it as a request is made of. */
export interface MockCallToSend {
  method: string;
  path: string;
  query: readonly MockCallPair[];
  /** Its body as text with the grammar its Content-Type names; `null` where it was not read, or is not text. */
  body: { text: string; format: string } | null;
}

function bodyOfCall(body: MockCallToSend['body']): MockRouteRequest['body'] {
  if (body === null || body.text === '') return { type: 'none' };
  if (body.format === 'json') return { type: 'json', content: body.text };
  if (body.format === 'xml') return { type: 'xml', content: body.text };
  return { type: 'text', content: body.text };
}

/**
 * The request that sends a call of the Log again: its method, its path
 * and its query at the mock's address, with its body where the call was
 * read whole. The call's own headers stay in the Log — what a browser
 * sent is not a request's to keep. `null` for a method no request holds.
 */
export function requestOfMockCall(
  mock: Pick<Mock, 'callerKey'>,
  address: string,
  call: MockCallToSend,
): MockRouteRequest | null {
  if (!isValidHttpMethod(call.method)) return null;
  return {
    name: `${call.method} ${call.path}`,
    method: call.method,
    url: routeAddress(address, call.path),
    headers: callerKeyHeaders(mock),
    params: call.query.map((pair) => ({ uid: generateUid(), key: pair.key, value: pair.value, hasEquals: true })),
    auth: { type: 'inherit' },
    body: bodyOfCall(call.body),
  };
}
