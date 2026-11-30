/**
 * `deleteMock` — mock entity lifecycle. Creation goes through the seed
 * builder (`sync-builders/projections/mock-projection.ts`): the create
 * payload is the scalar shell, the origins land as one value and every
 * route as an `addToSet`, so there is no whole-entity create factory
 * here (same posture as specs).
 */

import type { MutatorContext, MutatorIntent } from '../types';
import { mintBatch } from './envelope';
import { MOCK_ENTITY_TYPE } from './types';

export interface DeleteMockArgs {
  mockUid: string;
}

/** Delete a mock. Delete wins over every edit (§7.2). */
export function deleteMock(ctx: MutatorContext, args: DeleteMockArgs): MutatorIntent {
  const batch = mintBatch(ctx, [{ kind: 'delete', type: MOCK_ENTITY_TYPE, id: args.mockUid }]);
  return { batch, sideEffects: [] };
}
