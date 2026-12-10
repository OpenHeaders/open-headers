/**
 * What an item's refused writes did, as one of Activity's own words:
 * deleted where the last of them deletes, else created where one
 * creates, else edited.
 */

import type { ActivityEntryKind, MutationEnvelope } from '@openheaders/core/sync';

export type NotAcceptedChipKind = Extract<ActivityEntryKind, 'create-entity' | 'edit-entity' | 'delete-entity'>;

export function notAcceptedChipKind(writes: ReadonlyArray<Pick<MutationEnvelope, 'body'>>): NotAcceptedChipKind {
  if (writes[writes.length - 1]?.body.kind === 'delete') return 'delete-entity';
  return writes.some(({ body }) => body.kind === 'create') ? 'create-entity' : 'edit-entity';
}
