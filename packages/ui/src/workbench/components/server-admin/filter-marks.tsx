/**
 * The marks a funnel's values lead with. A value carries the mark its
 * column's cell leads with, at the menu's size: a state's dot, a
 * person's initials, a workspace's prefix. A value whose cell draws no
 * mark for it carries none.
 */

import { Badge, theme } from 'antd';
import type React from 'react';
import { renderWorkspacePrefix } from '../workspace/workspace-prefix';
import PersonAvatar from './PersonAvatar';
import type { ServerWorkspace } from './use-server-directory';

/** A mark's box in a funnel's menu. */
export const FILTER_MARK_PX = 18;

/** The tone of a state's dot, as the cell that says the state draws it. */
export type DotTone = 'success' | 'error' | 'warning' | 'default';

export const dotMark = (tone: DotTone): React.ReactNode => <Badge status={tone} />;

export const personMark = (person: {
  userId: string;
  name: string;
  service?: boolean;
  deactivated?: boolean;
}): React.ReactNode => (
  <PersonAvatar
    userId={person.userId}
    name={person.name}
    size={FILTER_MARK_PX}
    service={person.service}
    deactivated={person.deactivated}
  />
);

const WorkspaceMark: React.FC<{ workspace: ServerWorkspace }> = ({ workspace }) => {
  const { token } = theme.useToken();
  return <>{renderWorkspacePrefix(workspace, token, { size: 14 })}</>;
};

export const workspaceMark = (workspace: ServerWorkspace): React.ReactNode => <WorkspaceMark workspace={workspace} />;
