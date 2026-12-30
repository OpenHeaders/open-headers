/**
 * Shared identity helpers for `git-diff` tabs. A tab is a place: its id
 * is its own, and what it shows is the pair it holds — a step to the
 * next file changes the pair and the tab stays. So "the tab of this
 * pair" is asked of what the tabs hold (`findGitDiffTab`): by the opener
 * (the same pair opened again is the same tab) and by the git panes (a
 * diff that leaves its tab closes it).
 */

import type { GitDiffSource, WorkbenchTab } from '../types';

/** What one pair goes by: its workspace, its two revisions and its file. */
export function gitDiffPairKey(source: GitDiffSource): string {
  const revisions = source.kind === 'working' ? 'working' : `${source.base ?? ''}..${source.sha}`;
  return `${source.workspaceId}\n${revisions}\n${source.path}`;
}

/** The tab that shows the pair, if one does. */
export function findGitDiffTab(tabs: readonly WorkbenchTab[], source: GitDiffSource): WorkbenchTab | undefined {
  const key = gitDiffPairKey(source);
  return tabs.find((tab) => tab.gitDiff !== undefined && gitDiffPairKey(tab.gitDiff) === key);
}

export function gitDiffTab(source: GitDiffSource): WorkbenchTab {
  return {
    id: `git-diff-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    // The seed alone: the strip names the file as the workbench names it (`tabDisplayLabel`).
    label: source.path,
    ruleType: '',
    dirty: false,
    mode: 'git-diff',
    gitDiff: source,
  };
}
