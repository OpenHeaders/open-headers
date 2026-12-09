/**
 * useCreateEnvironment — the create-then-edit flow of a new
 * environment: it is made at once under the first free default name,
 * then its editor opens in rename mode so the person can name it.
 * Quiet where an environment may not be made, whichever control or
 * other surface's ask led here.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type { useEnvironments } from '@openheaders/ui/shared/hooks/readers/useEnvironments';
import { App as AntApp } from 'antd';
import { useCallback } from 'react';
import type { useTabOpeners } from './useTabOpeners';

interface UseCreateEnvironmentArgs {
  mayCreateEnvironment: boolean;
  envApi: ReturnType<typeof useEnvironments>;
  openEnvironmentEdit: ReturnType<typeof useTabOpeners>['openEnvironmentEdit'];
}

export function useCreateEnvironment({
  mayCreateEnvironment,
  envApi,
  openEnvironmentEdit,
}: UseCreateEnvironmentArgs): () => Promise<void> {
  const { message } = AntApp.useApp();
  const t = useT();

  // New envs are created via the bridge RPC (which fires
  // `environmentsChanged` → envApi updates), then the editor opens in
  // rename mode.
  return useCallback(async () => {
    if (!mayCreateEnvironment) return;
    const baseName = t('shared.defaults.newEnvironment');
    const existingNames = new Set(envApi.environments.map((e) => e.name));
    let name = baseName;
    let counter = 2;
    while (existingNames.has(name)) name = `${baseName} (${counter++})`;
    const env = await envApi.createEnvironment(name);
    if (!env) {
      message.error(t('workbench.shell.toast.createEnvironmentFailed'));
      return;
    }
    openEnvironmentEdit(env.uid, env.name, true);
  }, [mayCreateEnvironment, envApi, openEnvironmentEdit, message, t]);
}
