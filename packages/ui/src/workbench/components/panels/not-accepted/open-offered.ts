/**
 * Whether an entry is offered Open: its change edits an item that is
 * there to open, and the item's editor holds a draft the person's
 * version is laid in. A rule folder and a template folder have none.
 */

import { isNotAcceptedVersionKind } from '@openheaders/core/protocol';
import type { NotAcceptedEntry } from '@openheaders/core/sync';
import { editorHoldsDraftOf } from '@openheaders/ui/shared/editor-shell';
import { notAcceptedChipKind } from './not-accepted-chip';

export function notAcceptedOpenOffered({ itemType, writes }: Pick<NotAcceptedEntry, 'itemType' | 'writes'>): boolean {
  return (
    isNotAcceptedVersionKind(itemType) &&
    editorHoldsDraftOf(itemType) &&
    notAcceptedChipKind({ writes }) === 'edit-entity'
  );
}
