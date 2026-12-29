/**
 * Git tab openers — editor tabs minted from the git panes: one file's
 * diff, read-only.
 */

import { useCallback } from 'react';
import { gitDiffTabId } from '../../data/git-diff-ref';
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
      addTab({
        id,
        // The seed alone: the strip names the file as the workbench names it (`tabDisplayLabel`).
        label: source.path,
        ruleType: '',
        dirty: false,
        mode: 'git-diff',
        gitDiff: source,
      });
    },
    [allTabs, addTab, switchTab],
  );

  return { openGitDiff };
}
