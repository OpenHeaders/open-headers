/**
 * useFollowKeptCopy — a tab bound to a workspace the server did not
 * accept moves to the person's own copy of it (the Permissions plan,
 * section 5).
 *
 * A host's refusal sink copies such a workspace, writes the copy's "Not
 * accepted" record and then takes the refused workspace off the host. It
 * moves the host's active workspace where that was the refused one; a
 * tab's own binding is the tab's to move, or it falls through to the
 * active workspace once the refused one is gone. The copy's record names
 * the workspace it was kept from, and the host tells that record to every
 * page ahead of the refused one leaving: a tab bound to it rebinds then.
 *
 * Quiet, as a tab's move after a back-end switch is: nothing is asked,
 * since the workspace leaves either way, and the page's telling says the
 * copy was kept.
 */

import { notAcceptedKeptCopyOf } from '@openheaders/core/sync';
import { onNotAcceptedRecordTold } from '@openheaders/ui/context';
import type { EditingScopeViewStateApi, WorkspaceSlice } from '@openheaders/ui/shared/editing-scope-view-state';
import { useEffect, useRef } from 'react';
import { readWorkspaceFallThrough, type WorkbenchWorkspaceData } from './useToolLayout';

/** What of a tab's view state binds it to a workspace. */
interface BoundToAWorkspace {
  workspace: WorkspaceSlice<WorkbenchWorkspaceData> | null;
}

export function useFollowKeptCopy<T extends BoundToAWorkspace>(
  perTab: Pick<EditingScopeViewStateApi<T>, 'initial' | 'onPersist'>,
): void {
  const boundWorkspaceId = perTab.initial.workspace?.workspaceId ?? null;
  const { onPersist } = perTab;

  // The record is told long after this render: the tab is read as it is then.
  const tab = useRef({ boundWorkspaceId, onPersist });
  useEffect(() => {
    tab.current = { boundWorkspaceId, onPersist };
  }, [boundWorkspaceId, onPersist]);

  useEffect(
    () =>
      onNotAcceptedRecordTold((copyId, entries) => {
        const refused = tab.current.boundWorkspaceId;
        if (refused === null || !entries.some((entry) => notAcceptedKeptCopyOf(entry) === refused)) return;
        void readWorkspaceFallThrough(copyId).then((data) => {
          tab.current.onPersist((prev) =>
            prev.workspace?.workspaceId === refused ? { ...prev, workspace: { workspaceId: copyId, data } } : prev,
          );
        });
      }),
    [],
  );
}
