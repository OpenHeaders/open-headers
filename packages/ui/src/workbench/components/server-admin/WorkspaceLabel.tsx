/**
 * A server workspace's name led by its prefix, drawn as the workspace
 * switcher draws it: its icon, or its colour's square where it set no
 * icon. What follows the name, such as a role, is passed as children.
 */

import { theme } from 'antd';
import type React from 'react';
import { renderWorkspacePrefix } from '../workspace/workspace-prefix';
import type { ServerWorkspace } from './use-server-directory';

const WorkspaceLabel: React.FC<{
  workspace: ServerWorkspace;
  size: number;
  /** The name's own look, such as a removed line's strike-through: the prefix keeps its own. */
  nameStyle?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ workspace, size, nameStyle, children }) => {
  const { token } = theme.useToken();
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 0, verticalAlign: 'middle' }}>
      {renderWorkspacePrefix(workspace, token, { size })}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', ...nameStyle }}>
        {workspace.name}
        {children}
      </span>
    </span>
  );
};

export default WorkspaceLabel;
