/**
 * GitDiffPlaceHost — the shell's half of where a diff shows
 * (`git-diff-place`): while the shell is mounted it offers the git
 * panes its tabs — open a pair's tab, close it, label it, turn it into
 * the tab of the file beside it — and it holds the separate window of a
 * diff that left its tab. Small and eager; the window loads with the
 * first diff moved to it.
 */

import type React from 'react';
import { lazy, Suspense, useEffect, useRef, useSyncExternalStore } from 'react';
import { gitDiffTab, gitDiffTabId } from '../../data/git-diff-ref';
import type { UseEditorGroupsApi } from '../../hooks/editor-groups-shared';
import type { UseTabOpenersApi } from '../../hooks/useTabOpeners';
import {
  type GitDiffTabs,
  getWindowedGitDiff,
  registerGitDiffTabs,
  subscribeWindowedGitDiff,
} from '../panels/git/diff/git-diff-place';

const GitDiffWindow = lazy(() => import('../panels/git/diff/GitDiffWindow'));

export interface GitDiffPlaceHostProps {
  openGitDiff: UseTabOpenersApi['openGitDiff'];
  closeTab: (tabId: string) => void;
  labelTab: (tabId: string, label: string) => void;
  replaceTab: UseEditorGroupsApi['replaceTab'];
  hasTab: (tabId: string) => boolean;
}

const GitDiffPlaceHost: React.FC<GitDiffPlaceHostProps> = ({ openGitDiff, closeTab, labelTab, replaceTab, hasTab }) => {
  // The ref carries the latest closures so the registration itself happens once.
  const tabs: GitDiffTabs = {
    open: openGitDiff,
    close: (source) => closeTab(gitDiffTabId(source)),
    name: (source, label) => labelTab(gitDiffTabId(source), label),
    step: (from, to) => {
      // The file beside it may have a tab of its own already: that one is shown and this one gives way.
      if (hasTab(gitDiffTabId(to))) {
        openGitDiff(to);
        closeTab(gitDiffTabId(from));
      } else replaceTab(gitDiffTabId(from), gitDiffTab(to));
    },
  };
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  useEffect(() => registerGitDiffTabs(() => tabsRef.current), []);

  const windowed = useSyncExternalStore(subscribeWindowedGitDiff, getWindowedGitDiff);
  if (windowed === null) return null;
  return (
    <Suspense fallback={null}>
      <GitDiffWindow source={windowed} />
    </Suspense>
  );
};

export default GitDiffPlaceHost;
