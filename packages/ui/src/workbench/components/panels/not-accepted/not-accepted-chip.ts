/**
 * What an item's refused writes did, as one of Activity's own words:
 * deleted where the last of them deletes the item or takes a workspace
 * off the list, else created where one creates or the item is the kept
 * copy of a workspace whose create was refused, else edited.
 */

import {
  type ActivityEntryKind,
  extensionWorkspaceRemovedBy,
  type MutationEnvelope,
  type NotAcceptedEntry,
} from '@openheaders/core/sync';

export type NotAcceptedChipKind = Extract<ActivityEntryKind, 'create-entity' | 'edit-entity' | 'delete-entity'>;

/** What of an entry says what its change did. */
export interface NotAcceptedChange {
  readonly writes: ReadonlyArray<Pick<MutationEnvelope, 'body'>>;
  readonly keptAsCopy?: NotAcceptedEntry['keptAsCopy'];
}

export function notAcceptedChipKind({ writes, keptAsCopy }: NotAcceptedChange): NotAcceptedChipKind {
  const last = writes[writes.length - 1]?.body;
  if (last && (last.kind === 'delete' || extensionWorkspaceRemovedBy(last) !== undefined)) return 'delete-entity';
  return keptAsCopy || writes.some(({ body }) => body.kind === 'create') ? 'create-entity' : 'edit-entity';
}
