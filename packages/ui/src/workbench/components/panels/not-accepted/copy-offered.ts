/**
 * Whether an entry is offered Copy: its kind has a version, and its
 * change leaves the item there to read. A change that deletes the item
 * has none, and neither has one that only moved it.
 */

import { isNotAcceptedVersionKind } from '@openheaders/core/protocol';
import { type NotAcceptedEntry, notAcceptedEntryWritesItem } from '@openheaders/core/sync';
import { notAcceptedChipKind } from './not-accepted-chip';

export function notAcceptedCopyOffered(entry: Pick<NotAcceptedEntry, 'itemType' | 'itemId' | 'writes'>): boolean {
  return (
    isNotAcceptedVersionKind(entry.itemType) &&
    notAcceptedChipKind({ writes: entry.writes }) !== 'delete-entity' &&
    notAcceptedEntryWritesItem(entry)
  );
}
