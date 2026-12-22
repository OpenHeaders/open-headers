/**
 * What the workspace's server is called where a sentence names it: its
 * record's name, else its Org's, else the product's word for a server.
 */

import { describeOrg } from '@openheaders/core/identity';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useIdentitySnapshot } from '@openheaders/ui/shared/hooks/useIdentitySnapshot';
import { useEditingScopeOrgId, useWorkspaceServer } from './useWorkspaceServer';

export function useWorkspaceServerName(): string {
  const t = useT();
  const snapshot = useIdentitySnapshot();
  const orgId = useEditingScopeOrgId();
  const server = useWorkspaceServer();
  const descriptor = orgId !== null ? describeOrg(snapshot, orgId) : null;
  return server?.name ?? descriptor?.name ?? t('shared.executionPlace.role.server');
}
