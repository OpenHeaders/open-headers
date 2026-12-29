/**
 * useFileDiff — one commit-file diff's open, shared by the log view,
 * the compare pane and the Push window (all open a diff from a
 * changed-files tree). An optional base commit moves the old side from
 * the first parent to that commit's blob — the Push window's range
 * read. The diff goes to its editor tab where the place allows one
 * (`git-diff-place`); else it is fetched here for the surface's own
 * DiffModal, and what each side of it is rides beside it: the commit's
 * short id on the new side, and on the old side the base's, or the
 * commit's own first parent (`<id>^`).
 */

import { hostBridge, type WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import { useState } from 'react';
import type { GitDiffSource } from '../../../types';
import type { GitDiffSides } from './diff/GitDiffViewer';
import { openGitDiffInTab } from './diff/git-diff-place';
import { commitDiffSides } from './diff/git-diff-sides';

type CommitDiffSource = Extract<GitDiffSource, { kind: 'commit' }>;

export interface FileDiffApi {
  diff: WorkspaceTreeFileDiffPairWire | null;
  /** What the two sides of `diff` are; undefined while none is open. */
  sides: GitDiffSides | undefined;
  /** What `diff` is of; undefined while none is open, and where the window is the diff's only place. */
  source: GitDiffSource | undefined;
  /** Path currently loading; null when idle. */
  loadingPath: string | null;
  open: (sha: string, path: string, base?: string) => Promise<void>;
  close: () => void;
  /** Typed failure of the last open attempt (`detail ?? reason`). */
  error: string | null;
}

/** `place` — `'window'` for a surface that is itself a window: its diffs have no tab to go to. */
export function useFileDiff(workspaceId: string, place: 'tab-or-window' | 'window' = 'tab-or-window'): FileDiffApi {
  const [diff, setDiff] = useState<WorkspaceTreeFileDiffPairWire | null>(null);
  const [source, setSource] = useState<CommitDiffSource | undefined>(undefined);
  const [loadingPath, setLoadingPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = async (sha: string, path: string, base?: string): Promise<void> => {
    const asked: CommitDiffSource = { kind: 'commit', workspaceId, path, sha, ...(base !== undefined ? { base } : {}) };
    if (place === 'tab-or-window' && openGitDiffInTab(asked)) return;
    setLoadingPath(path);
    setError(null);
    try {
      const result = await hostBridge.call('oh.workspaceTree.fileDiff', {
        workspaceId,
        sha,
        path,
        ...(base !== undefined ? { base } : {}),
      });
      if (result.ok) {
        setSource(asked);
        setDiff(result.diff);
      } else setError(result.detail ?? result.reason);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingPath(null);
    }
  };

  return {
    diff,
    sides: source === undefined ? undefined : commitDiffSides(source.sha, source.base),
    source: place === 'tab-or-window' ? source : undefined,
    loadingPath,
    open,
    close: () => setDiff(null),
    error,
  };
}
