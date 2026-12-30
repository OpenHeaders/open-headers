/**
 * GitDiffPlaceHost — the shell's half of where a diff shows
 * (`git-diff-place`): while the shell is mounted it offers the git
 * panes its tabs — open a pair's tab, close it, label it, turn it into
 * the tab of the file beside it — and it holds the separate window of a
 * diff that left its tab. A pair's tab is found by what the tabs hold,
 * and a step changes the pair a tab holds: the tab, and the viewer in
 * it, stay. Small and eager; the window loads with the first diff moved
 * to it.
 */

import type React from 'react';
import { lazy, Suspense, useEffect, useRef, useSyncExternalStore } from 'react';
import { findGitDiffTab } from '../../data/git-diff-ref';
import type { UseEditorGroupsApi } from '../../hooks/editor-groups-shared';
import type { UseTabOpenersApi } from '../../hooks/useTabOpeners';
import type { GitDiffSource, WorkbenchTab } from '../../types';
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
  updateTab: UseEditorGroupsApi['updateTab'];
  /** Every tab the shell holds. */
  tabs: readonly WorkbenchTab[];
}

const GitDiffPlaceHost: React.FC<GitDiffPlaceHostProps> = ({ openGitDiff, closeTab, updateTab, tabs }) => {
  const tabOf = (source: GitDiffSource): string | null => findGitDiffTab(tabs, source)?.id ?? null;
  // The ref carries the latest closures so the registration itself happens once.
  const acts: GitDiffTabs = {
    shows: (source) => tabOf(source) !== null,
    open: openGitDiff,
    close: (source) => {
      const own = tabOf(source);
      if (own !== null) closeTab(own);
    },
    name: (source, label) => {
      const own = tabOf(source);
      if (own !== null) updateTab(own, { label });
    },
    step: (from, to) => {
      const own = tabOf(from);
      if (own === null) return;
      // The file beside it may have a tab of its own already: that one is shown and this one gives way.
      if (tabOf(to) !== null) {
        openGitDiff(to);
        closeTab(own);
      } else updateTab(own, { gitDiff: to, label: to.path });
    },
  };
  const actsRef = useRef(acts);
  actsRef.current = acts;
  useEffect(() => registerGitDiffTabs(() => actsRef.current), []);

  const windowed = useSyncExternalStore(subscribeWindowedGitDiff, getWindowedGitDiff);
  if (windowed === null) return null;
  return (
    <Suspense fallback={null}>
      <GitDiffWindow source={windowed} />
    </Suspense>
  );
};

export default GitDiffPlaceHost;
