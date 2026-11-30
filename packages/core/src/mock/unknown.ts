/**
 * Rows this build does not know (the mocks plan — a tolerant reader
 * ships first).
 *
 * A mock a newer build wrote may hold a route, an answer or a "when"
 * row of a kind this build has no model for. Every reader asks here
 * first and reads on only a row this build knows; any other it assumes
 * only the `uid` and `kind` of, and passes by: it is kept as it came,
 * and never matches, is never given, never holds.
 */

import { hasUnknownAnswerKind, hasUnknownRouteKind, hasUnknownWhenKind } from '../schemas/mock';
import type {
  FixedMockAnswer,
  KnownMockRoute,
  KnownMockWhenRow,
  MockAnswer,
  MockRoute,
  MockWhenRow,
} from '../types/mock';

export function isKnownRoute(route: MockRoute): route is KnownMockRoute {
  return !hasUnknownRouteKind(route);
}

export function isFixedAnswer(answer: MockAnswer): answer is FixedMockAnswer {
  return !hasUnknownAnswerKind(answer);
}

export function isKnownWhenRow(row: MockWhenRow): row is KnownMockWhenRow {
  return !hasUnknownWhenKind(row);
}
