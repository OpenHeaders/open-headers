/**
 * The request "Open in new request" starts from a mock: a route's method
 * and path at the mock's address, or the bare address where the press
 * names no route. A list is read at its own path. Where the mock asks
 * its callers a key, the request carries the mock's own reference to it
 * in the header the mock reads.
 *
 * Nothing is written: the request is a draft the person may send or
 * save.
 */

import { isKnownRoute, MOCK_CALLER_KEY_HEADER } from '@openheaders/core/mock';
import type { Mock, MockRoute, Request } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';

export type MockRouteRequest = Omit<Request, 'uid' | 'path' | 'schemaVersion'>;

/** A route's path after the mock's address — an address may end in a path of its own. */
function routeAddress(address: string, path: string): string {
  return `${address.replace(/\/+$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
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
    headers:
      mock.callerKey === undefined ? [] : [{ uid: generateUid(), key: MOCK_CALLER_KEY_HEADER, value: mock.callerKey }],
    params: [],
    // As a new request starts: nothing of it reads as an edit before the person makes one.
    auth: { type: 'inherit' },
    body: { type: 'none' },
  };
}
