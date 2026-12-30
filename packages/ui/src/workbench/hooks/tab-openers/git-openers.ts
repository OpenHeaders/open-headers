/**
 * Git tab openers — editor tabs minted from the git panes: one file's
 * diff, read-only.
 */

import { useCallback } from 'react';
import { gitDiffTab, gitDiffTabId } from '../../data/git-diff-ref';
import type { GitDiffSource } from '../../types';
import type { TabOpenerContext, UseTabOpenersApi } from './shared';

export type GitOpeners = Pick<UseTabOpenersApi, 'openGitDiff'>;

export function useGitOpeners({ allTabs, addTab, switchTab }: TabOpenerContext): GitOpeners {
  const openGitDiff = useCallback(
    (source: GitDiffSource) => {
      const id = gitDiffTabId(source);
      if (allTabs.some((t) => t.id === id)) {
        switchTab(id);
        return;
      }
      addTab(gitDiffTab(source));
    },
    [allTabs, addTab, switchTab],
  );

  return { openGitDiff };
}
