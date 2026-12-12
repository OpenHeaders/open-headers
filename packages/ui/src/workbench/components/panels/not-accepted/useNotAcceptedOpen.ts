/**
 * useNotAcceptedOpen — a person's Open: the host reads the entry's item
 * as the person left it, the item's tab opens, and its editor is handed
 * that version to show as an unsaved draft over the saved item.
 *
 * The press writes nothing to the workspace and the entry stays listed.
 * An item deleted on the server since opens nothing, and neither does a
 * version the host did not answer; each is said in one toast. So is what
 * the editor made of the version, where that is not the draft it shows.
 *
 * The press is absent where no opener was handed in.
 */

import type { NotAcceptedEntry } from '@openheaders/core/sync';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type HandedDraftOutcome, handDraft } from '@openheaders/ui/shared/editor-shell';
import { readNotAcceptedVersion } from '@openheaders/ui/shared/sync/not-accepted-version-client';
import { App as AntApp } from 'antd';
import { useCallback, useRef } from 'react';

/** Opens an item's tab by its kind and id. */
export type OpenNotAcceptedItem = (itemType: string, itemId: string) => void;

const OUTCOME_SAID: Record<Exclude<HandedDraftOutcome, 'shown'>, MessageKey> = {
  'nothing-to-show': 'workbench.activityFeed.notAccepted.openNothingToShow',
  'typing-kept': 'workbench.activityFeed.notAccepted.openTypingKept',
};

export function useNotAcceptedOpen(
  workspaceId: string | null,
  openItem: OpenNotAcceptedItem | undefined,
): ((entry: NotAcceptedEntry) => void) | undefined {
  const t = useT();
  const { message } = AntApp.useApp();
  // An answer that lands after the person moved to another workspace
  // opens nothing there: a singleton's id is the same in every one.
  const shownWorkspace = useRef(workspaceId);
  shownWorkspace.current = workspaceId;

  const open = useCallback(
    (entry: NotAcceptedEntry) => {
      if (workspaceId === null || openItem === undefined) return;
      void readNotAcceptedVersion(workspaceId, entry).then((read) => {
        if (shownWorkspace.current !== workspaceId) return;
        if (!read.found) {
          message.error(t('workbench.activityFeed.notAccepted.openFailed'));
          return;
        }
        if (read.deletedSince) {
          message.error(t('workbench.activityFeed.notAccepted.openDeletedSince'));
          return;
        }
        openItem(entry.itemType, entry.itemId);
        handDraft(entry.itemId, read.version, (outcome) => {
          if (outcome !== 'shown') message.info(t(OUTCOME_SAID[outcome]));
        });
      });
    },
    [workspaceId, openItem, message, t],
  );

  return openItem === undefined ? undefined : open;
}
