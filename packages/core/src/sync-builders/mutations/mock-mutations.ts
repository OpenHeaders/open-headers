/**
 * Mock write-site → oracle helpers.
 *
 * Pure transforms — no oracle reads, no IO — used by the renderer write
 * client (and any other write site) to produce `(batch, sideEffects)`
 * pairs from the catalog factories. Scalar fields flow through per-key
 * `setField` envelopes; the route set flows through the upsert / move /
 * remove triple. Side effects are always empty — a stored mock compiles
 * into nothing.
 */

import {
  MOCK_ENTITY_TYPE,
  type MoveMockRouteArgs,
  type MutationBatch,
  type MutationBody,
  type MutatorContext,
  type MutatorIntent,
  mintBatch,
  moveMockRoute,
  type RemoveMockRouteArgs,
  removeMockRoute,
  type SetMockRouteArgs,
  type SideEffectIntent,
  setMockRoute,
} from '@openheaders/core/sync';
import type { Mock } from '@openheaders/core/types';
import { seedMock } from '../projections/mock-projection';

export interface MockMutationPayload {
  batch: MutationBatch;
  sideEffects: SideEffectIntent[];
}

/**
 * New mock → seed batch (`create` for the scalar shell, one `setField`
 * for the origins, one `addToSet` per route keyed by `route.uid`).
 */
export function buildAddMockBatch(mock: Mock, ctx: MutatorContext): MockMutationPayload {
  return { batch: seedMock(mock, ctx), sideEffects: [] };
}

export function buildDeleteMockBatch(mockUid: string, ctx: MutatorContext): MockMutationPayload {
  const bodies: MutationBody[] = [{ kind: 'delete', type: MOCK_ENTITY_TYPE, id: mockUid }];
  return { batch: mintBatch(ctx, bodies), sideEffects: [] };
}

/**
 * Translate a patch of scalar fields into a single batch of per-field
 * `setField` envelopes. Undefined values skip — clearing `callerKey` is
 * an `unsetMockField`. The route set never rides this path — use the
 * route builders below.
 */
export function buildUpdateMockBatch(
  mockUid: string,
  updates: Partial<Omit<Mock, 'uid' | 'path' | 'schemaVersion' | 'routes'>>,
  ctx: MutatorContext,
): MockMutationPayload {
  const bodies: MutationBody[] = [];
  for (const [key, value] of Object.entries(updates)) {
    if (value === undefined) continue;
    bodies.push({
      kind: 'setField',
      type: MOCK_ENTITY_TYPE,
      id: mockUid,
      path: key,
      value,
    });
  }
  return { batch: mintBatch(ctx, bodies), sideEffects: [] };
}

/** Add a route, or replace one whole — a changed field, answer or seed rows. */
export function buildSetMockRouteBatch(input: SetMockRouteArgs, ctx: MutatorContext): MutatorIntent {
  return setMockRoute(ctx, input);
}

export function buildMoveMockRouteBatch(input: MoveMockRouteArgs, ctx: MutatorContext): MutatorIntent {
  return moveMockRoute(ctx, input);
}

export function buildRemoveMockRouteBatch(input: RemoveMockRouteArgs, ctx: MutatorContext): MutatorIntent {
  return removeMockRoute(ctx, input);
}
