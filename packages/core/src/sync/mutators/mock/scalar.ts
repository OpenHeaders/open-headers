/**
 * Scalar `setField` / `unsetField` intent factories for mock entities.
 * Same posture as `spec/scalar.ts` — one typed-path generic over the
 * scalar paths on `Mock`, a field a call.
 */

import type { MutatorContext, MutatorIntent } from '../types';
import { mintBatch } from './envelope';
import { MOCK_ENTITY_TYPE } from './types';

/**
 * Aligned with `MockSchema` minus `uid` (carried as envelope `id`),
 * `schemaVersion` (immutable), and `routes` (set-modeled — see
 * `route.ts`).
 */
export type MockScalarPath = 'name' | 'key' | 'port' | 'path' | 'allowedOrigins' | 'callerKey';

export interface SetMockFieldArgs {
  mockUid: string;
  path: MockScalarPath;
  /** Field's new value. Schema validation happens at the oracle boundary. */
  value: unknown;
}

export function setMockField(ctx: MutatorContext, args: SetMockFieldArgs): MutatorIntent {
  const batch = mintBatch(ctx, [
    {
      kind: 'setField',
      type: MOCK_ENTITY_TYPE,
      id: args.mockUid,
      path: args.path,
      value: args.value,
    },
  ]);
  return { batch, sideEffects: [] };
}

/** `unsetField` flavor for optional paths (currently `callerKey`). */
export interface UnsetMockFieldArgs {
  mockUid: string;
  path: MockScalarPath;
}

export function unsetMockField(ctx: MutatorContext, args: UnsetMockFieldArgs): MutatorIntent {
  const batch = mintBatch(ctx, [
    {
      kind: 'unsetField',
      type: MOCK_ENTITY_TYPE,
      id: args.mockUid,
      path: args.path,
    },
  ]);
  return { batch, sideEffects: [] };
}
