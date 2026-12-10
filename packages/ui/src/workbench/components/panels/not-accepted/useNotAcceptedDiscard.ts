/**
 * useNotAcceptedDiscard — a person's Discard: the named entries leave
 * the workspace's "Not accepted" record in one write, and a write that
 * did not go through is said.
 *
 * The record is outside the roles: every person may drop what their own
 * host kept for them, so nothing is asked before the press.
 */

import type { NotAcceptedEntry } from '@openheaders/core/sync';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { applyNotAcceptedDiscard } from '@openheaders/ui/shared/sync/not-accepted-write-client';
import { App as AntApp } from 'antd';
import { useCallback } from 'react';

export function useNotAcceptedDiscard(workspaceId: string | null): (entries: readonly NotAcceptedEntry[]) => void {
  const t = useT();
  const { message } = AntApp.useApp();
  return useCallback(
    (entries) => {
      if (workspaceId === null) return;
      void applyNotAcceptedDiscard(entries, { workspaceId, surfaceId: 'workbench' }).then((result) => {
        if (!result.ok) message.error(t('workbench.activityFeed.notAccepted.discardFailed'));
      });
    },
    [workspaceId, message, t],
  );
}
