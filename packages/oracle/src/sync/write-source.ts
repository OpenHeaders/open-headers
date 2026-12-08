/**
 * Where a batch the engine is asked to apply comes from (the Permissions
 * plan, section 2) — said with every apply, by whoever calls it:
 *
 *   - `inbound`: a back end sent it, or it replays what this host
 *     already holds. Nobody here made it.
 *   - `host`: the host made it on its own, with no person's press behind
 *     it — a refreshed value, a row the host keeps for itself.
 *   - `person`: a person made it, through a page or through anything
 *     else that acts for them.
 *
 * It is an argument of the apply and never part of a batch: what crosses
 * a channel cannot say who made it.
 */

import type { FieldOrigin } from '@openheaders/core/sync';

export type WriteSource = 'inbound' | 'host' | 'person';

/** The provenance the store stamps on every field a batch writes. */
export function fieldOriginOf(source: WriteSource): FieldOrigin {
  return source === 'inbound' ? 'inbound' : 'local';
}
