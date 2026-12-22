/**
 * What the engine does on its own for a bound repository: when it
 * commits, whether its commits skip the hooks, and whether each commit
 * is pushed. The three live on the host's binding record, written at
 * once.
 */

import type { WorkspaceTreeCommitCadence } from '@openheaders/core/bridge';
import { App as AntApp } from 'antd';
import type { GitSeat } from './seat';

export interface AutomationGestures {
  setCadence: (cadence: WorkspaceTreeCommitCadence) => Promise<void>;
  setBypassHooks: (bypassHooks: boolean) => Promise<void>;
  setAutoPush: (autoPushOnCommit: boolean) => Promise<void>;
}

export function useAutomation({ call, workspaceId, refreshGitStatus }: GitSeat): AutomationGestures {
  const { message } = AntApp.useApp();

  const written = async (write: (workspaceId: string) => Promise<unknown>): Promise<void> => {
    if (workspaceId === null) return;
    try {
      await write(workspaceId);
      await refreshGitStatus();
    } catch (err) {
      message.error((err as Error).message);
    }
  };

  return {
    setCadence: (cadence) => written((id) => call('oh.workspaceTree.setCommitCadence', { workspaceId: id, cadence })),
    setBypassHooks: (bypassHooks) =>
      written((id) => call('oh.workspaceTree.setBypassHooks', { workspaceId: id, bypassHooks })),
    setAutoPush: (autoPushOnCommit) =>
      written((id) => call('oh.workspaceTree.setAutoPushOnCommit', { workspaceId: id, autoPushOnCommit })),
  };
}
