/**
 * Shared identity helper for `git-diff` tabs — the id one pair goes by,
 * reused by the opener (the same pair opened again is the same tab) and
 * by the git panes (a diff that leaves its tab closes it by this id).
 */

import type { GitDiffSource } from '../types';

export function gitDiffTabId(source: GitDiffSource): string {
  const revisions = source.kind === 'working' ? 'working' : `${source.base ?? ''}..${source.sha}`;
  return `git-diff-${source.workspaceId}-${revisions}-${source.path}`;
}
