/**
 * A workspace picker's options, each workspace led by its prefix: the
 * search reads the name (the option's `title`, which also names the
 * option on hover), and the picked one shows its prefix too.
 */

import type React from 'react';
import type { ServerWorkspace } from './use-server-directory';
import WorkspaceLabel from './WorkspaceLabel';

export interface WorkspaceOption {
  value: string;
  title: string;
  label: React.ReactNode;
}

/** The field a picker over these options searches by: pass it as `optionFilterProp`. */
export const WORKSPACE_OPTION_SEARCH = 'title';

export function workspaceOptionsOf(workspaces: readonly ServerWorkspace[]): WorkspaceOption[] {
  return workspaces.map((workspace) => ({
    value: workspace.id,
    title: workspace.name,
    label: <WorkspaceLabel workspace={workspace} size={16} />,
  }));
}
