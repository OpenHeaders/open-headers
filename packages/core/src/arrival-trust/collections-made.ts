/**
 * The request collections a set of changes makes — what a door that
 * brings content in holds before it writes (`record.ts`). A collection
 * is made by the `create` of its own entity, a restore among them; the
 * folders and requests written under it are held with it by the rule,
 * and a change inside a collection that stands makes none.
 */

import type { MutationEnvelope } from '../sync/envelope/types';
import { REQUEST_COLLECTION_ENTITY_TYPE } from '../sync/mutators/request-collection/types';

export function requestCollectionsMade(mutations: readonly MutationEnvelope[]): string[] {
  const uids = new Set<string>();
  for (const { body } of mutations) {
    if (body.kind === 'create' && body.type === REQUEST_COLLECTION_ENTITY_TYPE) uids.add(body.id);
  }
  return [...uids];
}
