/**
 * useWorkspaceServer — the `workspace-server` role's live state for the
 * workspace this editing surface sits in, by core's one rule
 * (`deriveWorkspaceServer`) over this page's live reads: the Org
 * bindings, the backend records and their sync slots.
 *
 * The workspace is the EDITING SCOPE's — a workbench tab is pinned to
 * its own workspace by its URL, which need not be the host's
 * runtime-Active one; reading the Active workspace here named the
 * wrong Org (the home Org, on a tab opened on a joined server's
 * workspace) and hid the server leg. Outside the workbench the scope
 * hook falls back to the Active workspace on its own.
 */

import { deriveWorkspaceServer, type WorkspaceServer } from '@openheaders/core/execution-place';
import { getOrgBackendBindings, isPinnedBackendId } from '@openheaders/core/identity';
import { useBackends } from '@openheaders/ui/shared/backend';
import { useWorkspaces } from '@openheaders/ui/shared/hooks/readers/useWorkspaces';
import { useBackendSyncStatus } from '@openheaders/ui/shared/hooks/useBackendSyncStatus';
import { useIdentitySnapshot } from '@openheaders/ui/shared/hooks/useIdentitySnapshot';
import { getCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { useWorkbenchEditingScopeWorkspaceId } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { useMemo } from 'react';

/** The Org of the editing scope's workspace — the one the place
 *  reader and the place mark both key off; null before the mirror
 *  lists the workspace. */
export function useEditingScopeOrgId(): string | null {
  const { workspaces } = useWorkspaces();
  const workspaceId = useWorkbenchEditingScopeWorkspaceId();
  return workspaces.find((w) => w.id === workspaceId)?.orgId ?? null;
}

export function useWorkspaceServer(): WorkspaceServer | null {
  const snapshot = useIdentitySnapshot();
  const backends = useBackends();
  const { snapshot: slots } = useBackendSyncStatus();
  const orgId = useEditingScopeOrgId();
  const host = getCurrentHost();
  return useMemo(
    () => deriveWorkspaceServer(host, orgId, snapshot, getOrgBackendBindings(), backends, slots, isPinnedBackendId),
    [host, orgId, snapshot, backends, slots],
  );
}
