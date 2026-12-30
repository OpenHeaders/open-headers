/**
 * Shared identity helpers for `git-diff` tabs — the id one pair goes
 * by, reused by the opener (the same pair opened again is the same tab)
 * and by the git panes (a diff that leaves its tab closes it by this
 * id), and the tab a pair is shown in, as the opener mints it and as a
 * step to the next file puts it in the place of the one before.
 */

import type { GitDiffSource, WorkbenchTab } from '../types';

export function gitDiffTabId(source: GitDiffSource): string {
  const revisions = source.kind === 'working' ? 'working' : `${source.base ?? ''}..${source.sha}`;
  return `git-diff-${source.workspaceId}-${revisions}-${source.path}`;
}

export function gitDiffTab(source: GitDiffSource): WorkbenchTab {
  return {
    id: gitDiffTabId(source),
    // The seed alone: the strip names the file as the workbench names it (`tabDisplayLabel`).
    label: source.path,
    ruleType: '',
    dirty: false,
    mode: 'git-diff',
    gitDiff: source,
  };
}
