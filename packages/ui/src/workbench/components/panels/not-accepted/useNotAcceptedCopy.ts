/**
 * useNotAcceptedCopy — a person's Copy: the host reads the entry's item
 * as the person left it, and its text goes to the clipboard.
 *
 * The press writes nothing to the workspace and the entry stays listed.
 * A copy is said in one toast; so is one that did not happen, whether
 * the host had no version to answer or the clipboard did not take it.
 */

import type { NotAcceptedEntry } from '@openheaders/core/sync';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { readNotAcceptedVersion } from '@openheaders/ui/shared/sync/not-accepted-version-client';
import { App as AntApp } from 'antd';
import { useCallback } from 'react';
import { notAcceptedVersionText } from './version-text';

async function copyVersion(workspaceId: string, entry: NotAcceptedEntry): Promise<boolean> {
  const read = await readNotAcceptedVersion(workspaceId, entry);
  if (!read.found) return false;
  try {
    await navigator.clipboard.writeText(notAcceptedVersionText(read.version));
    return true;
  } catch {
    return false;
  }
}

export function useNotAcceptedCopy(workspaceId: string | null): (entry: NotAcceptedEntry) => void {
  const t = useT();
  const { message } = AntApp.useApp();
  return useCallback(
    (entry) => {
      if (workspaceId === null) return;
      void copyVersion(workspaceId, entry).then((copied) => {
        if (copied) message.success(t('workbench.activityFeed.notAccepted.copied'));
        else message.error(t('workbench.activityFeed.notAccepted.copyFailed'));
      });
    },
    [workspaceId, message, t],
  );
}
