/**
 * Audit domain tab body — the queryable audit reports. Actor names
 * resolve through the directory, loaded here at view time (§9.3);
 * workspace labels resolve through the server's own projection.
 */

import type React from 'react';
import ServerAuditReports from './ServerAuditReports';
import { useServerDirectory } from './use-server-directory';

const ServerAdminAuditSection: React.FC = () => {
  const { users, serverWorkspaces, workspaceOf } = useServerDirectory(true);
  return (
    <ServerAuditReports
      users={(users ?? []).map((u) => ({ userId: u.userId, displayName: u.displayName }))}
      workspaces={serverWorkspaces ?? []}
      workspaceOf={workspaceOf}
    />
  );
};

export default ServerAdminAuditSection;
