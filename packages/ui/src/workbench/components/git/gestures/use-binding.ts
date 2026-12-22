/**
 * A workspace's binding to its folder: what is said once a folder is
 * bound or opened as a new workspace, and the Unbind gesture.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';
import type { GitSeat } from './seat';

export interface BindingGestures {
  /** `initialized`: the folder was empty and got a new workspace tree. */
  onBound: (initialized: boolean) => void;
  onAdopted: (workspaceId: string, name: string) => void;
  unbind: () => Promise<void>;
}

export function useBinding({ call, workspaceId, refresh }: GitSeat): BindingGestures {
  const t = useT();
  const { message } = AntApp.useApp();

  return {
    onBound: (initialized) => {
      message.success(
        initialized ? t('workbench.settings.gitPane.boundInitialized') : t('workbench.settings.gitPane.bound'),
      );
      void refresh();
    },
    onAdopted: (_workspaceId, name) => {
      message.success(t('workbench.settings.gitPane.adopted', { name }));
      void refresh();
    },
    unbind: async () => {
      if (workspaceId === null) return;
      try {
        await call('oh.workspaceTree.unbind', { workspaceId });
        message.success(t('workbench.settings.gitPane.unbound'));
        await refresh();
      } catch (err) {
        message.error((err as Error).message);
      }
    },
  };
}
