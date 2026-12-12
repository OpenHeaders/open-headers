/**
 * What an item's refused writes did, as one of Activity's own words:
 * deleted where the last of them deletes the item or takes a workspace
 * off the list, else created where one creates, else edited.
 */

import { type ActivityEntryKind, extensionWorkspaceRemovedBy, type MutationEnvelope } from '@openheaders/core/sync';

export type NotAcceptedChipKind = Extract<ActivityEntryKind, 'create-entity' | 'edit-entity' | 'delete-entity'>;

export function notAcceptedChipKind(writes: ReadonlyArray<Pick<MutationEnvelope, 'body'>>): NotAcceptedChipKind {
  const last = writes[writes.length - 1]?.body;
  if (last && (last.kind === 'delete' || extensionWorkspaceRemovedBy(last) !== undefined)) return 'delete-entity';
  return writes.some(({ body }) => body.kind === 'create') ? 'create-entity' : 'edit-entity';
}
