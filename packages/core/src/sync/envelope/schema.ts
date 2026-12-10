/**
 * A write's envelope as a boundary reads it: the carrier's own fields,
 * with the body left to its kind — the kind's mutators read a body when
 * the write is applied.
 */

import * as v from 'valibot';
import { HlcSchema } from '../hlc/schema';

export const MutationEnvelopeSchema = v.object({
  mutationId: v.pipe(v.string(), v.minLength(1)),
  hlc: HlcSchema,
  origin: v.object({
    surfaceId: v.string(),
    deviceId: v.string(),
    userId: v.optional(v.string()),
  }),
  workspaceId: v.pipe(v.string(), v.minLength(1)),
  orgId: v.pipe(v.string(), v.minLength(1)),
  mutatorVersion: v.pipe(v.number(), v.integer(), v.minValue(1)),
  body: v.looseObject({ kind: v.string() }),
});
