/**
 * The gestures towards the remote: Pull, Push, and the push of the work
 * to a new branch a host offers where the push itself was refused for
 * want of permission.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';
import { useState } from 'react';
import { integrationRefusalDetail } from '../../panels/git/kept-local';
import { shortSha } from '../../panels/git/short-sha';
import type { GitSeat } from './seat';
import type { LocalWork } from './use-local-work';

export interface PushFailure {
  reason: string;
  detail?: string;
}

export interface RemoteGestures {
  pulling: boolean;
  pullError: string | null;
  pushing: boolean;
  pushFailure: PushFailure | null;
  branchDraft: string;
  setBranchDraft: (branch: string) => void;
  pushingBranch: boolean;
  pull: () => Promise<void>;
  push: () => Promise<void>;
  pushNewBranch: () => Promise<void>;
}

export function useRemote({ call, workspaceId, refresh, refreshGitStatus }: GitSeat, work: LocalWork): RemoteGestures {
  const t = useT();
  const { message } = AntApp.useApp();
  const [pulling, setPulling] = useState(false);
  const [pullError, setPullError] = useState<string | null>(null);
  const [pushing, setPushing] = useState(false);
  const [pushFailure, setPushFailure] = useState<PushFailure | null>(null);
  const [branchDraft, setBranchDraft] = useState('');
  const [pushingBranch, setPushingBranch] = useState(false);

  const pull = async (): Promise<void> => {
    if (workspaceId === null) return;
    setPulling(true);
    setPullError(null);
    try {
      const result = await work.answers.run({ kind: 'pull' }, (given) =>
        call('oh.workspaceTree.pull', { workspaceId, ...given }),
      );
      if (result === null) return;
      if (result.ok && result.upToDate) {
        message.info(t('workbench.settings.gitPane.git.upToDate'));
      } else if (result.ok) {
        message.success(t('workbench.settings.gitPane.git.pulled', { sha: shortSha(result.sha) }));
        work.say(result);
      } else {
        setPullError(t('workbench.settings.gitPane.git.pullFailed', { detail: integrationRefusalDetail(result, t) }));
      }
      await refreshGitStatus();
      await refresh();
    } catch (err) {
      setPullError((err as Error).message);
    } finally {
      setPulling(false);
    }
  };

  const push = async (): Promise<void> => {
    if (workspaceId === null) return;
    setPushing(true);
    setPushFailure(null);
    try {
      const result = await call('oh.workspaceTree.push', { workspaceId });
      if (result.ok && result.pushed) {
        message.success(t('workbench.settings.gitPane.git.pushed', { sha: shortSha(result.remoteSha) }));
      } else if (result.ok) {
        message.info(t('workbench.settings.gitPane.git.nothingToPush'));
      } else {
        setPushFailure({ reason: result.reason, ...(result.detail !== undefined ? { detail: result.detail } : {}) });
      }
      await refreshGitStatus();
    } catch (err) {
      setPushFailure({ reason: 'push-failed', detail: (err as Error).message });
    } finally {
      setPushing(false);
    }
  };

  const pushNewBranch = async (): Promise<void> => {
    const branch = branchDraft.trim();
    if (workspaceId === null || branch === '') return;
    setPushingBranch(true);
    try {
      const result = await call('oh.workspaceTree.pushNewBranch', { workspaceId, branch });
      if (result.ok) {
        setBranchDraft('');
        setPushFailure(null);
        message.success(t('workbench.settings.gitPane.git.exportedBranch', { branch }));
      } else {
        message.error(t('workbench.settings.gitPane.git.pushFailed', { detail: result.detail ?? result.reason }));
      }
      await refreshGitStatus();
    } catch (err) {
      message.error((err as Error).message);
    } finally {
      setPushingBranch(false);
    }
  };

  return {
    pulling,
    pullError,
    pushing,
    pushFailure,
    branchDraft,
    setBranchDraft,
    pushingBranch,
    pull,
    push,
    pushNewBranch,
  };
}
