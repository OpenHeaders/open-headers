/**
 * useOpenersFromAnywhere — the openers a component above the tab area
 * reaches the shell through. Each destination is a workbench tab, so
 * the Settings window is dismissed on the way: the navigation lands on
 * a visible surface instead of underneath the window.
 */

import { useCallback, useMemo } from 'react';
import type { useTabOpeners } from './useTabOpeners';
import type { WorkflowOpeners } from './WorkflowOpenersContext';

type Openers = ReturnType<typeof useTabOpeners>;

interface UseOpenersFromAnywhereArgs
  extends Pick<Openers, 'openServerAdmin' | 'openVault' | 'openLiveWorkflowEdit' | 'openCreateLiveWorkflow'> {
  closeSettings: () => void;
}

export interface OpenersFromAnywhere {
  openServerAdminFromAnywhere: () => void;
  openVaultFromAnywhere: () => void;
  /** A workflow's tab and a new workflow's draft, from the popover on a live reference. */
  workflowOpeners: WorkflowOpeners;
}

export function useOpenersFromAnywhere({
  closeSettings,
  openServerAdmin,
  openVault,
  openLiveWorkflowEdit,
  openCreateLiveWorkflow,
}: UseOpenersFromAnywhereArgs): OpenersFromAnywhere {
  const openServerAdminFromAnywhere = useCallback(() => {
    closeSettings();
    openServerAdmin();
  }, [closeSettings, openServerAdmin]);

  const openVaultFromAnywhere = useCallback(() => {
    closeSettings();
    openVault();
  }, [closeSettings, openVault]);

  const workflowOpeners = useMemo<WorkflowOpeners>(
    () => ({
      open: (uid, name) => {
        closeSettings();
        openLiveWorkflowEdit(uid, name);
      },
      create: () => {
        closeSettings();
        openCreateLiveWorkflow();
      },
    }),
    [closeSettings, openLiveWorkflowEdit, openCreateLiveWorkflow],
  );

  return { openServerAdminFromAnywhere, openVaultFromAnywhere, workflowOpeners };
}
