/**
 * useGitDiffInclusion — what the next commit takes of the pair a diff
 * shows, for the pair that can be taken in part: a tracked file's
 * working tree against HEAD, both sides text. The diff ticks single
 * changes, or the file whole, into the Commit window's own set
 * (`commit-inclusion-store`), so the window's row and the diff say one
 * thing. Any other pair has no inclusion to show.
 */

import type { WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import { useMemo } from 'react';
import type { GitDiffSource } from '../../../../types';
import { updateCommitInclusion, useCommitInclusion } from '../commit/commit-inclusion-store';
import {
  type CheckAggregate,
  setTrackedFileTaken,
  settleFileChanges,
  takenChangeKeys,
  toggleFileChange,
  trackedFileTaken,
} from '../commit/commit-model';

export interface GitDiffInclusion {
  /** What the commit takes of the file: none of its changes, some, or all. */
  whole: CheckAggregate;
  /** The changes taken, among the file's changes as the viewer reads them — each by its `changeKey`. */
  taken: (keys: readonly string[]) => ReadonlySet<string>;
  onToggle: (keys: readonly string[], key: string) => void;
  onToggleWhole: (take: boolean) => void;
  /** The viewer read the file's changes again: a part kept for the file follows them. */
  onRead: (keys: readonly string[]) => void;
}

/** A character a text holds only where its bytes did not read as text: such a pair is not written back in part. */
const UNREAD = '\uFFFD';

export function useGitDiffInclusion(
  source: GitDiffSource | null | undefined,
  diff: WorkspaceTreeFileDiffPairWire | null,
): GitDiffInclusion | undefined {
  const working = source?.kind === 'working' ? source : null;
  const state = useCommitInclusion(working?.workspaceId ?? null);
  return useMemo(() => {
    if (working === null || diff === null || diff.binary || diff.tooLarge) return undefined;
    const { oldContent, newContent } = diff;
    if (oldContent === null || newContent === null) return undefined;
    if (oldContent.includes(UNREAD) || newContent.includes(UNREAD)) return undefined;
    const { workspaceId, path } = working;
    const taken = trackedFileTaken(state, path);
    return {
      whole: taken === 'none' ? 'none' : taken === 'all' ? 'all' : 'some',
      taken: (keys) => takenChangeKeys(state, path, keys),
      onToggle: (keys, key) => updateCommitInclusion(workspaceId, (was) => toggleFileChange(was, path, keys, key)),
      onToggleWhole: (take) => updateCommitInclusion(workspaceId, (was) => setTrackedFileTaken(was, path, take)),
      onRead: (keys) => updateCommitInclusion(workspaceId, (was) => settleFileChanges(was, path, keys)),
    };
  }, [working, diff, state]);
}
