/**
 * Who reads Administration — the two facts that decide which of its
 * groups a person has. Whether a server speaks for the shown workspace
 * gives the Workspace group to every member of it; whether the admin
 * probe admits them gives a server's own pages. Both can land after the
 * page is drawn — the web tab's probe answers only after the wire
 * handshake, a server's word reaches the page's identity mirror after
 * its first fill — and the hook follows both stores.
 */

import { useServerSpeaksFor } from '@openheaders/ui/shared/permissions/useServerSpeaksFor';
import { useMemo } from 'react';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { useServerAdminStatus } from './use-server-admin-status';

export interface AdministrationReader {
  /** A server speaks for the shown workspace. */
  readonly serverSpeaksForWorkspace: boolean;
  /** The admin probe admits the reader to a server's own pages. */
  readonly administrator: boolean;
}

export function useAdministrationReader(): AdministrationReader {
  const serverSpeaksForWorkspace = useServerSpeaksFor(useWorkbenchEditingScopeWorkspaceId());
  const administrator = useServerAdminStatus() === 'admin';
  return useMemo(() => ({ serverSpeaksForWorkspace, administrator }), [serverSpeaksForWorkspace, administrator]);
}
