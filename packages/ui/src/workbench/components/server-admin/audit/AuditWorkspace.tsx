/** The workspace a line was about, as the server's projection names it; a line about none shows a dash. */

import { theme } from 'antd';
import type React from 'react';
import type { ServerWorkspace } from '../use-server-directory';
import WorkspaceLabel from '../WorkspaceLabel';

const AuditWorkspace: React.FC<{ workspace: ServerWorkspace | undefined }> = ({ workspace }) => {
  const { token } = theme.useToken();
  if (workspace === undefined) return <span style={{ color: token.colorTextQuaternary }}>—</span>;
  return <WorkspaceLabel workspace={workspace} size={14} />;
};

export default AuditWorkspace;
