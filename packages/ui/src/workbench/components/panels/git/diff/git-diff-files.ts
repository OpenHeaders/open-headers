/**
 * git-diff-files — the files a diff is one of: the list its surface
 * showed it among, so the diff can step to the file before and the file
 * after. One list per pair of revisions of a workspace (the working
 * tree's changes; a commit's files, or a range's), said by the surface
 * that shows the list. Module state, like the place beside it: a diff's
 * tab outlives the pane that listed its file.
 */

import { useMemo, useSyncExternalStore } from 'react';
import type { GitDiffSource } from '../../../../types';
import type { GitDiffFileStep } from './GitDiffToolbar';

/** The two revisions a list's files are compared between: a diff's source without its file. */
export type GitDiffRevisions =
  | { kind: 'working'; workspaceId: string }
  | { kind: 'commit'; workspaceId: string; sha: string; base?: string };

/** Where a diff's file stands in its list, and the diffs beside it. */
export interface GitDiffFilePlace {
  /** 0-based. */
  at: number;
  count: number;
  previous: GitDiffSource | null;
  next: GitDiffSource | null;
}

const NONE: readonly string[] = [];
const lists = new Map<string, readonly string[]>();
const listeners = new Set<() => void>();

function listKey(of: GitDiffRevisions): string {
  return `${of.workspaceId}\n${of.kind === 'working' ? 'working' : `${of.base ?? ''}..${of.sha}`}`;
}

function tell(): void {
  for (const listener of listeners) listener();
}

/** A surface says the files it lists for a pair of revisions, in the order it shows them. */
export function listGitDiffFiles(of: GitDiffRevisions, paths: readonly string[]): void {
  const key = listKey(of);
  const held = lists.get(key) ?? NONE;
  if (held.length === paths.length && held.every((path, index) => path === paths[index])) return;
  lists.set(key, [...paths]);
  tell();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The file whose diff is on show, per pair of revisions: the surface that lists the files marks its row. */
const shown = new Map<string, string>();

/**
 * A diff's surface says the file it has on show; the returned function
 * takes the word back when the surface stops showing it.
 */
export function showGitDiffFile(source: GitDiffSource): () => void {
  const key = listKey(source);
  shown.set(key, source.path);
  tell();
  return () => {
    if (shown.get(key) !== source.path) return;
    shown.delete(key);
    tell();
  };
}

/** The file whose diff is on show among a pair of revisions' files, kept current; null where none is. */
export function useGitDiffShownPath(of: GitDiffRevisions | null): string | null {
  const key = of === null ? null : listKey(of);
  return useSyncExternalStore(subscribe, () => (key === null ? null : (shown.get(key) ?? null)));
}

function placeIn(paths: readonly string[], source: GitDiffSource): GitDiffFilePlace | null {
  const at = paths.indexOf(source.path);
  if (at < 0) return null;
  const beside = (index: number): GitDiffSource | null =>
    index < 0 || index >= paths.length ? null : { ...source, path: paths[index] };
  return { at, count: paths.length, previous: beside(at - 1), next: beside(at + 1) };
}

const listOf = (source: GitDiffSource | null): readonly string[] =>
  source === null ? NONE : (lists.get(listKey(source)) ?? NONE);

export function gitDiffFilePlace(source: GitDiffSource): GitDiffFilePlace | null {
  return placeIn(listOf(source), source);
}

/** The place of a diff's file in its list, kept current; null where no surface has listed the file. */
export function useGitDiffFilePlace(source: GitDiffSource | null): GitDiffFilePlace | null {
  const paths = useSyncExternalStore(subscribe, () => listOf(source));
  return useMemo(() => (source === null ? null : placeIn(paths, source)), [source, paths]);
}

/** The step through a diff's list as the toolbar draws it; `step` shows the diff of the file beside it. */
export function useGitDiffFileStep(
  source: GitDiffSource | null,
  step: (to: GitDiffSource) => void,
): GitDiffFileStep | undefined {
  const place = useGitDiffFilePlace(source);
  if (place === null) return undefined;
  const { previous, next } = place;
  return {
    at: place.at,
    count: place.count,
    ...(previous === null ? {} : { onPrevious: () => step(previous) }),
    ...(next === null ? {} : { onNext: () => step(next) }),
  };
}
