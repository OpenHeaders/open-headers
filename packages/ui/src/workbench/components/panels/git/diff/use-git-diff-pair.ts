/**
 * useGitDiffPair — reads the pair a diff's source names, for the
 * surfaces that hold the source alone: a diff's tab, and the shell's
 * window of a diff that left its tab. A commit's pair is read once; a
 * working-tree pair is read again with every status frame of its
 * workspace and whenever its surface asks, and the pair on show stays
 * until the new one lands. A tab's pair is read ahead of the tab
 * (`readGitDiffPairAhead`): the tab comes up with it.
 */

import { hostBridge, type WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWorkspaceGitSnapshot } from '../../../../stores/git-status-store';
import type { GitDiffSource } from '../../../../types';

export interface GitDiffPair {
  /** The pair as last read; null until a read lands. */
  diff: WorkspaceTreeFileDiffPairWire | null;
  /** Typed failure of the last read (`detail ?? reason`). */
  error: string | null;
  /**
   * The source the last read was for; null until one lands. It trails
   * the source in hand while the next read is on its way: what a surface
   * says of the pair on show (its file's place, its sides, what a commit
   * takes of it) is said of this one.
   */
  of: GitDiffSource | null;
}

const UNREAD: GitDiffPair = { diff: null, error: null, of: null };

async function readGitDiffPair(source: GitDiffSource): Promise<GitDiffPair> {
  try {
    const result =
      source.kind === 'working'
        ? await hostBridge.call('oh.workspaceTree.workingFileDiff', {
            workspaceId: source.workspaceId,
            path: source.path,
          })
        : await hostBridge.call('oh.workspaceTree.fileDiff', {
            workspaceId: source.workspaceId,
            sha: source.sha,
            path: source.path,
            ...(source.base !== undefined ? { base: source.base } : {}),
          });
    return result.ok
      ? { diff: result.diff, error: null, of: source }
      : { diff: null, error: result.detail ?? result.reason, of: source };
  } catch (err) {
    return { diff: null, error: (err as Error).message, of: source };
  }
}

/** Pairs read ahead of the surface that will show them, by the source object that surface is handed. */
const ahead = new WeakMap<GitDiffSource, GitDiffPair>();

/**
 * Reads a pair before its surface is shown, so the surface comes up with
 * the pair in hand and draws it in its first frame. A read that failed
 * is kept too: the surface says it.
 */
export async function readGitDiffPairAhead(source: GitDiffSource): Promise<void> {
  ahead.set(source, await readGitDiffPair(source));
}

/** A pair as its surface holds it: read by itself, and read again when the surface says the file was written. */
export interface GitDiffPairRead extends GitDiffPair {
  reread: () => void;
}

/** `source` is held by its owner (a tab, the window's store): a new object is a new read. */
export function useGitDiffPair(source: GitDiffSource | null): GitDiffPairRead {
  const [pair, setPair] = useState<GitDiffPair>(() => (source === null ? UNREAD : (ahead.get(source) ?? UNREAD)));
  // The source whose pair came read ahead: its first read here is that one.
  const inHand = useRef(pair.of);
  const [asked, setAsked] = useState(0);
  const reread = useCallback(() => setAsked((count) => count + 1), []);
  const { status } = useWorkspaceGitSnapshot(source?.kind === 'working' ? source.workspaceId : null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a status frame and an ask are read for their arrival alone — the working tree may have moved under the pair.
  useEffect(() => {
    if (source === null) {
      setPair(UNREAD);
      return;
    }
    const read = inHand.current === source;
    inHand.current = null;
    if (read) {
      // Taken once: a later surface of the same source reads for itself.
      ahead.delete(source);
      return;
    }
    let stale = false;
    void readGitDiffPair(source).then((next) => {
      if (!stale) setPair(next);
    });
    return () => {
      stale = true;
    };
  }, [source, status, asked]);

  return useMemo(() => ({ ...pair, reread }), [pair, reread]);
}
