/**
 * GitDiffPlaceHost — the shell's half of where a diff shows
 * (`git-diff-place`): while the shell is mounted it offers the git
 * panes its tabs — open a pair's tab, close it, label it — and it holds
 * the separate window of a diff that left its tab. Small and eager; the
 * window loads with the first diff moved to it.
 */

import type React from 'react';
import { lazy, Suspense, useEffect, useRef, useSyncExternalStore } from 'react';
import { gitDiffTabId } from '../../data/git-diff-ref';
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
}

const GitDiffPlaceHost: React.FC<GitDiffPlaceHostProps> = ({ openGitDiff, closeTab, labelTab }) => {
  // The ref carries the latest closures so the registration itself happens once.
  const tabs: GitDiffTabs = {
    open: openGitDiff,
    close: (source) => closeTab(gitDiffTabId(source)),
    name: (source, label) => labelTab(gitDiffTabId(source), label),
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
