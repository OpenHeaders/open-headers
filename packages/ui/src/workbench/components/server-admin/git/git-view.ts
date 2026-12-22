/**
 * How the Git list is read: what its search finds, and the order a
 * press on each column's head puts the rows in. A workspace with no
 * repository stands after every one that has, whichever way a column
 * is sorted first.
 */

import { compareNames } from '../compare-names';
import { type GitRow, lastCommitAt, repoOf } from './git-row';

/** The rows whose workspace, folder or branch holds the words typed. */
export function searchRows(rows: readonly GitRow[], query: string): readonly GitRow[] {
  const sought = query.trim().toLocaleLowerCase();
  if (sought === '') return rows;
  return rows.filter((row) =>
    [row.workspace.name, row.folder?.rootDir ?? '', repoOf(row)?.branch ?? '']
      .join('\n')
      .toLocaleLowerCase()
      .includes(sought),
  );
}

export function compareBranch(a: GitRow, b: GitRow, locale: string): number {
  return compareNames(repoOf(a)?.branch ?? null, repoOf(b)?.branch ?? null, locale);
}

/** The most uncommitted work first. */
export function compareChanges(a: GitRow, b: GitRow): number {
  return (repoOf(b)?.dirtyFiles ?? -1) - (repoOf(a)?.dirtyFiles ?? -1);
}

function apartFromRemote(row: GitRow): number {
  const status = repoOf(row);
  if (status === null) return -2;
  return status.upstream === null ? -1 : (status.ahead ?? 0) + (status.behind ?? 0);
}

/** The furthest from its remote branch first, then those in step with it, then those that track none. */
export function compareRemote(a: GitRow, b: GitRow): number {
  return apartFromRemote(b) - apartFromRemote(a);
}

/** The oldest newest-commit first; a row with no commit to date stands before them. */
export function compareLastCommit(a: GitRow, b: GitRow): number {
  return (lastCommitAt(a) ?? Number.NEGATIVE_INFINITY) - (lastCommitAt(b) ?? Number.NEGATIVE_INFINITY);
}
