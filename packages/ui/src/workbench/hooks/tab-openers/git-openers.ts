/**
 * Git tab openers — editor tabs minted from the git panes: one file's
 * diff, read-only.
 */

import { useCallback } from 'react';
import { findGitDiffTab, gitDiffTab } from '../../data/git-diff-ref';
import type { GitDiffSource } from '../../types';
import type { TabOpenerContext, UseTabOpenersApi } from './shared';

export type GitOpeners = Pick<UseTabOpenersApi, 'openGitDiff'>;

export function useGitOpeners({ allTabs, addTab, switchTab }: TabOpenerContext): GitOpeners {
  const openGitDiff = useCallback(
    (source: GitDiffSource) => {
      const shown = findGitDiffTab(allTabs, source);
      if (shown !== undefined) {
        switchTab(shown.id);
        return;
      }
      addTab(gitDiffTab(source));
    },
    [allTabs, addTab, switchTab],
  );

  return { openGitDiff };
}
