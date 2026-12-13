/**
 * Whether an entry is offered Copy: its kind has a version, and its
 * change leaves the item there to read. A change that deletes the item
 * has none.
 */

import { isNotAcceptedVersionKind } from '@openheaders/core/protocol';
import type { NotAcceptedEntry } from '@openheaders/core/sync';
import { notAcceptedChipKind } from './not-accepted-chip';

export function notAcceptedCopyOffered({ itemType, writes }: Pick<NotAcceptedEntry, 'itemType' | 'writes'>): boolean {
  return isNotAcceptedVersionKind(itemType) && notAcceptedChipKind({ writes }) !== 'delete-entity';
}
