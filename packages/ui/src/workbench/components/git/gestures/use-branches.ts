/**
 * The branch gestures: switch — which asks what to do with uncommitted
 * work before it leaves a dirty tree — create and switch, and merge
 * into the current branch.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';
import { useState } from 'react';
import { integrationRefusalDetail } from '../../panels/git/kept-local';
import { shortSha } from '../../panels/git/short-sha';
import type { GitSeat } from './seat';
import type { LocalWork } from './use-local-work';

export type DirtyAction = 'commit' | 'stash' | 'discard';

/** The switch that waits for a word on the uncommitted work. */
export interface SwitchPrompt {
  branch: string;
  dirtyFiles: number;
}

export interface BranchGestures {
  switchPrompt: SwitchPrompt | null;
  setSwitchPrompt: (prompt: SwitchPrompt | null) => void;
  switching: boolean;
  /** What the last switch, create or merge was refused for. */
  error: string | null;
  createDraft: string;
  setCreateDraft: (branch: string) => void;
  creating: boolean;
  mergeRef: string | null;
  setMergeRef: (ref: string | null) => void;
  merging: boolean;
  switchBranch: (branch: string, dirtyAction?: DirtyAction) => Promise<void>;
  createBranch: () => Promise<void>;
  mergeBranch: () => Promise<void>;
}

export function useBranches(
  { call, workspaceId, refresh, refreshGitStatus }: GitSeat,
  work: LocalWork,
): BranchGestures {
  const t = useT();
  const { message } = AntApp.useApp();
  const [switchPrompt, setSwitchPrompt] = useState<SwitchPrompt | null>(null);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createDraft, setCreateDraft] = useState('');
  const [creating, setCreating] = useState(false);
  const [mergeRef, setMergeRef] = useState<string | null>(null);
  const [merging, setMerging] = useState(false);

  const switchBranch = async (branch: string, dirtyAction?: DirtyAction): Promise<void> => {
    if (workspaceId === null) return;
    setSwitching(true);
    setError(null);
    try {
      const result = await call('oh.workspaceTree.switchBranch', {
        workspaceId,
        branch,
        ...(dirtyAction !== undefined ? { dirtyAction } : {}),
      });
      if (result.ok) {
        setSwitchPrompt(null);
        if (result.switched) {
          message.success(t('workbench.settings.gitPane.git.branch.switched', { branch }));
        }
      } else if (result.reason === 'dirty') {
        setSwitchPrompt({ branch, dirtyFiles: result.dirtyFiles ?? 0 });
      } else {
        setSwitchPrompt(null);
        setError(t('workbench.settings.gitPane.git.branch.switchFailed', { detail: result.detail ?? result.reason }));
      }
      await refreshGitStatus();
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSwitching(false);
    }
  };

  const createBranch = async (): Promise<void> => {
    const branch = createDraft.trim();
    if (workspaceId === null || branch === '') return;
    setCreating(true);
    setError(null);
    try {
      const result = await call('oh.workspaceTree.createBranch', { workspaceId, branch });
      if (result.ok) {
        setCreateDraft('');
        message.success(t('workbench.settings.gitPane.git.branch.created', { branch }));
      } else {
        setError(t('workbench.settings.gitPane.git.branch.createFailed', { detail: result.detail ?? result.reason }));
      }
      await refreshGitStatus();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const mergeBranch = async (): Promise<void> => {
    if (workspaceId === null || mergeRef === null) return;
    setMerging(true);
    setError(null);
    try {
      const ref = mergeRef;
      const result = await work.answers.run({ kind: 'merge', ref }, (given) =>
        call('oh.workspaceTree.mergeBranch', { workspaceId, ref, ...given }),
      );
      if (result === null) return;
      if (result.ok && result.upToDate) {
        message.info(t('workbench.settings.gitPane.git.branch.mergeUpToDate'));
      } else if (result.ok) {
        setMergeRef(null);
        message.success(t('workbench.settings.gitPane.git.branch.merged', { sha: shortSha(result.sha) }));
        work.say(result);
      } else {
        setError(
          t('workbench.settings.gitPane.git.branch.mergeFailed', { detail: integrationRefusalDetail(result, t) }),
        );
      }
      await refreshGitStatus();
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setMerging(false);
    }
  };

  return {
    switchPrompt,
    setSwitchPrompt,
    switching,
    error,
    createDraft,
    setCreateDraft,
    creating,
    mergeRef,
    setMergeRef,
    merging,
    switchBranch,
    createBranch,
    mergeBranch,
  };
}
