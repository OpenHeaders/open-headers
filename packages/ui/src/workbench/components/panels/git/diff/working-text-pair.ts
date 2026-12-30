/**
 * The pair a diff acts on change by change: a tracked file's working
 * tree against HEAD, with text on both sides that read whole. A change
 * of such a pair is taken into a commit by itself
 * (`use-git-diff-inclusion`) and given up by itself
 * (`use-git-diff-revert`); any other pair is only shown.
 */

import type { WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import type { GitDiffSource } from '../../../../types';

export interface WorkingTextPair {
  workspaceId: string;
  path: string;
  oldText: string;
  newText: string;
}

/** A character a text holds only where its bytes did not read as text: such a pair is not written back. */
const UNREAD = '\uFFFD';

export function workingTextPair(
  source: GitDiffSource | null | undefined,
  diff: WorkspaceTreeFileDiffPairWire | null,
): WorkingTextPair | null {
  if (source?.kind !== 'working' || diff === null || diff.binary || diff.tooLarge) return null;
  const { oldContent, newContent } = diff;
  if (oldContent === null || newContent === null) return null;
  if (oldContent.includes(UNREAD) || newContent.includes(UNREAD)) return null;
  return { workspaceId: source.workspaceId, path: source.path, oldText: oldContent, newText: newContent };
}
