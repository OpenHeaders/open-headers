/**
 * Route intent factories for a mock's route set.
 *
 * Set-member identity = `route.uid` (per `types.ts`). `setMockRoute`
 * upserts the whole row — a new route, a changed method or path, a
 * write to one of its answers and a list's seed rows all converge
 * under per-(setPath, uid) LWW; the caller passes the merged row (the
 * row edits of `../../../mock/edit.ts` make it) and this factory reads
 * no state. `moveMockRoute` reorders by a writer-committed order key;
 * `removeMockRoute` keys by uid.
 */

import type { MockRoute } from '../../../types/mock';
import type { MutatorContext, MutatorIntent } from '../types';
import { mintBatch } from './envelope';
import { MOCK_ENTITY_TYPE, MOCK_ROUTES_PATH } from './types';

export interface SetMockRouteArgs {
  mockUid: string;
  /** Whole route row. `route.uid` is the set-member itemId. */
  route: MockRoute;
  /**
   * The row's order key: a new route's position, or — on a replace —
   * the key the route already holds (the post-state's `setOrderKeys`).
   * Required: an add with no key is a later write of the seed key, and
   * would move the route.
   */
  orderKey: string;
}

export function setMockRoute(ctx: MutatorContext, args: SetMockRouteArgs): MutatorIntent {
  const batch = mintBatch(ctx, [
    {
      kind: 'addToSet',
      type: MOCK_ENTITY_TYPE,
      id: args.mockUid,
      path: MOCK_ROUTES_PATH,
      itemId: args.route.uid,
      item: args.route,
      orderKey: args.orderKey,
    },
  ]);
  return { batch, sideEffects: [] };
}

export interface RemoveMockRouteArgs {
  mockUid: string;
  /** The route's persisted uid. */
  uid: string;
}

export function removeMockRoute(ctx: MutatorContext, args: RemoveMockRouteArgs): MutatorIntent {
  const batch = mintBatch(ctx, [
    {
      kind: 'removeFromSet',
      type: MOCK_ENTITY_TYPE,
      id: args.mockUid,
      path: MOCK_ROUTES_PATH,
      itemId: args.uid,
    },
  ]);
  return { batch, sideEffects: [] };
}

export interface MoveMockRouteArgs {
  mockUid: string;
  uid: string;
  /** Pre-computed fractional-indexing key — `keyBetween(prevKey, nextKey)` over the caller's current view. */
  orderKey: string;
}

export function moveMockRoute(ctx: MutatorContext, args: MoveMockRouteArgs): MutatorIntent {
  const batch = mintBatch(ctx, [
    {
      kind: 'moveBefore',
      type: MOCK_ENTITY_TYPE,
      id: args.mockUid,
      path: MOCK_ROUTES_PATH,
      itemId: args.uid,
      orderKey: args.orderKey,
    },
  ]);
  return { batch, sideEffects: [] };
}
