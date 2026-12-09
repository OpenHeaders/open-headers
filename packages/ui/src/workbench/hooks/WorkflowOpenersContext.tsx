/**
 * WorkflowOpenersContext — hands the shell's two workflow openers (a
 * saved workflow's tab, a new workflow's draft) to components that sit
 * above the tab area: the popover on a `{{live.…}}` reference. Same
 * shape as {@link OpenVaultContext}.
 *
 * Mounted by the workbench shell. Consumers receive `null` on a surface
 * with no workflow tabs and name the workflow without linking to it.
 */

import { createContext, useContext } from 'react';
import type React from 'react';

export interface WorkflowOpeners {
  open: (uid: string, name: string) => void;
  create: () => void;
}

const WorkflowOpenersContext = createContext<WorkflowOpeners | null>(null);

export const WorkflowOpenersProvider: React.FC<{
  openers: WorkflowOpeners;
  children: React.ReactNode;
}> = ({ openers, children }) => (
  <WorkflowOpenersContext.Provider value={openers}>{children}</WorkflowOpenersContext.Provider>
);

export function useWorkflowOpeners(): WorkflowOpeners | null {
  return useContext(WorkflowOpenersContext);
}
