/**
 * workspaceToast — what a corner toast that names a workspace draws: one
 * title line and, under it, the workspace's prefix and name. Small
 * fonts, each on a single line: a long name is cut with an ellipsis
 * rather than wrapped. The caller adds its own key, action and duration.
 */

import type { GlobalToken } from 'antd/es/theme/interface';
import type React from 'react';
import { renderWorkspacePrefix, type WorkspacePrefixInput } from './workspace-prefix';

const ONE_LINE: React.CSSProperties = {
  display: 'block',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};
const TITLE_STYLE: React.CSSProperties = { ...ONE_LINE, fontSize: 13, fontWeight: 600 };
const NAME_STYLE: React.CSSProperties = { ...ONE_LINE, fontSize: 12 };

export interface WorkspaceToast {
  placement: 'bottomRight';
  style: React.CSSProperties;
  title: React.ReactNode;
  description: React.ReactNode;
}

export function workspaceToast(
  title: string,
  workspace: WorkspacePrefixInput & { name: string },
  token: GlobalToken,
  testId: string,
): WorkspaceToast {
  return {
    placement: 'bottomRight',
    style: { width: 380 },
    title: <span style={TITLE_STYLE}>{title}</span>,
    description: (
      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }} data-testid={testId}>
        {renderWorkspacePrefix({ icon: workspace.icon, color: workspace.color }, token, { size: 16 })}
        <span style={NAME_STYLE}>{workspace.name}</span>
      </span>
    ),
  };
}
