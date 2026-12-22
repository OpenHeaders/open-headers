/** The answer to a remote whose history was rewritten: abandon the local work, rescue it to a branch, or apply it again. */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';
import { useState } from 'react';
import { refusalDetail } from '../../panels/git/kept-local';
import { shortSha } from '../../panels/git/short-sha';
import type { GitSeat } from './seat';
import type { LocalWork } from './use-local-work';

export type ForcePushChoice = 'abandon' | 'rescue' | 'reapply';

export interface ForcePushGesture {
  /** The answer being carried out, if one is. */
  resolving: ForcePushChoice | null;
  error: string | null;
  resolve: (choice: ForcePushChoice) => Promise<void>;
}

export function useForcePush(
  { call, workspaceId, refresh, refreshGitStatus }: GitSeat,
  work: LocalWork,
): ForcePushGesture {
  const t = useT();
  const { message } = AntApp.useApp();
  const [resolving, setResolving] = useState<ForcePushChoice | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resolve = async (choice: ForcePushChoice): Promise<void> => {
    if (workspaceId === null) return;
    setResolving(choice);
    setError(null);
    try {
      const result = await call('oh.workspaceTree.resolveForcePush', { workspaceId, choice });
      if (result.ok) {
        message.success(
          result.rescueBranch !== null
            ? t('workbench.settings.gitPane.git.forcePush.rescued', { branch: result.rescueBranch })
            : t('workbench.settings.gitPane.git.forcePush.resolved', { sha: shortSha(result.sha) }),
        );
        work.say(result);
      } else {
        setError(t('workbench.settings.gitPane.git.forcePush.failed', { detail: refusalDetail(result, t) }));
      }
      await refreshGitStatus();
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setResolving(null);
    }
  };

  return { resolving, error, resolve };
}
