/**
 * route-face — how a mock's route reads and is drawn wherever it is
 * listed (its sidebar row, the mock's tab): the request tree's method
 * tag and the path; a list route, which has no method, is tagged LIST;
 * a route of a kind this build does not know reads as its kind, with
 * no tag.
 */

import { isKnownRoute } from '@openheaders/core/mock';
import type { MockRoute } from '@openheaders/core/types';
import type React from 'react';
import { methodTag, routeTag } from '../sidebar/icons';

/** Vocabulary, like GET — not localized. */
export const LIST_ROUTE_TAG = 'LIST';

export function mockRouteLabel(route: MockRoute): string {
  return isKnownRoute(route) ? route.path : route.kind;
}

export function mockRouteTag(route: MockRoute): React.ReactNode {
  if (!isKnownRoute(route)) return routeTag('');
  return route.kind === 'list' ? routeTag(LIST_ROUTE_TAG) : methodTag(route.method);
}
