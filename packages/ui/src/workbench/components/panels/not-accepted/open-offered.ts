/**
 * Whether an entry is offered Open: its change edits an item that is
 * there to open, and the item's editor holds a draft the person's
 * version is laid in. A rule folder and a template folder have none, and
 * an item only moved has no version of its own to lay in.
 */

import { isNotAcceptedVersionKind } from '@openheaders/core/protocol';
import { type NotAcceptedEntry, notAcceptedEntryWritesItem } from '@openheaders/core/sync';
import { editorHoldsDraftOf } from '@openheaders/ui/shared/editor-shell';
import { notAcceptedChipKind } from './not-accepted-chip';

export function notAcceptedOpenOffered(entry: Pick<NotAcceptedEntry, 'itemType' | 'itemId' | 'writes'>): boolean {
  return (
    isNotAcceptedVersionKind(entry.itemType) &&
    editorHoldsDraftOf(entry.itemType) &&
    notAcceptedChipKind({ writes: entry.writes }) === 'edit-entity' &&
    notAcceptedEntryWritesItem(entry)
  );
}
