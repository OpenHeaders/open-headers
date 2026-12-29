/**
 * git-diff-sides — what each side of a pair is, said from its source:
 * HEAD against the working tree; or a commit's short id on the new side
 * and, on the old side, its base's — or the commit's own first parent
 * (`<id>^`).
 */

import type { GitDiffSource } from '../../../../types';
import { shortSha } from '../short-sha';
import type { GitDiffSides } from './GitDiffViewer';

export function commitDiffSides(sha: string, base?: string): GitDiffSides {
  return { old: base !== undefined ? shortSha(base) : `${shortSha(sha)}^`, new: shortSha(sha) };
}

export function gitDiffSides(source: GitDiffSource, workingTree: string): GitDiffSides {
  return source.kind === 'working' ? { old: 'HEAD', new: workingTree } : commitDiffSides(source.sha, source.base);
}
