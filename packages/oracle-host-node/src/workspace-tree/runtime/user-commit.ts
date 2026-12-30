/**
 * Workspace-tree runtime — the Commit tool window's user plane: the
 * working-changes read, the HEAD-vs-worktree file diff, and the
 * user-driven pathspec commit (checked files, Amend, Sign-off,
 * per-commit hooks). §3.3 posture throughout: the user's REAL index is
 * never read or written — the commit rides the same throwaway
 * temp-index pass as the engine's, scoped to the checked paths. Amend
 * is the USER-surface carve-out of the never-amend law, guarded by
 * typed refusals: an unborn HEAD, a merge commit, and a HEAD already
 * reachable from its upstream (amending published history would force
 * a force-push the engine never performs) all refuse.
 */

import { logger } from '@openheaders/core/utils';
import {
  COMMIT_FILE_DIFF_MAX_BYTES,
  checkIgnoreProvenance,
  commitParents,
  commitWorkspaceTree,
  ensureWorkspaceRepo,
  isAncestorOf,
  isSafeTreePath,
  isWorkspaceRepo,
  listedChanges,
  listWorkingChanges,
  localHeadSha,
  readWorkingFileDiff,
  resolveCommitIdentity,
  resolveUpstream,
} from '../../git';
import { TREE_HELD_DETAIL } from '../materializer';
import { type OpenBinding, type RuntimeCtx, SCOPE } from './core';
import type {
  WorkspaceTreeChangesRpcResult,
  WorkspaceTreeFileDiffRpcResult,
  WorkspaceTreeUserCommitInput,
  WorkspaceTreeUserCommitRpcResult,
} from './types';

/** Checked-set cap — beyond this the gesture is a whole-tree commit anyway. */
export const USER_COMMIT_MAX_PATHS = 1_000;

/**
 * The Commit window's changes rows — a pure porcelain read OFF the
 * per-binding chain (the history-read posture): it never queues behind
 * a commit/pull pass, and the window refetches on status frames. With
 * ignored rows in the answer, one `check-ignore -v` batch attributes
 * each to its ignore source (the provenance suffix + Stop Ignoring
 * gate); attribution is best-effort and never hides a row. A file no
 * commit holds — the sidecar's, a secret — that git lists as a change
 * because the folder's `.gitignore` no longer ignores it is no row: the
 * window offers nothing no pass records. Nor is what git reads where the
 * last flush was refused (`OpenBinding.refusedAt`) — the link added, the
 * documents gone beneath it: the engine holds those documents, no commit
 * of the working tree records the place, and the Git card's row at the
 * link is the one that tells of it.
 */
export async function runListChanges(
  ctx: RuntimeCtx,
  workspaceId: string,
  includeIgnored?: boolean,
): Promise<WorkspaceTreeChangesRpcResult> {
  const binding = ctx.open.get(workspaceId);
  if (!binding) return { ok: false, reason: 'not-bound' };
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return { ok: false, reason: 'git-unavailable' };
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) return { ok: false, reason: 'not-a-repo' };
  const listed = await listWorkingChanges(ctx.gitRun, rootDir, {
    ...(includeIgnored === true ? { includeIgnored: true } : {}),
  });
  if (listed === null) return { ok: false, reason: 'status-failed' };
  const changes = listedChanges(listed, binding.refusedAt);
  const ignoredPaths = changes.filter((change) => change.ignored).map((change) => change.path);
  if (ignoredPaths.length > 0) {
    const provenance = await checkIgnoreProvenance(ctx.gitRun, rootDir, ignoredPaths);
    for (const change of changes) {
      const source = provenance.get(change.path);
      if (change.ignored && source !== undefined) change.ignoreSource = source;
    }
  }
  return { ok: true, changes };
}

/** One file's HEAD-vs-worktree diff — validated tree path, typed refusals. */
export async function runWorkingFileDiff(
  ctx: RuntimeCtx,
  workspaceId: string,
  filePath: string,
): Promise<WorkspaceTreeFileDiffRpcResult> {
  const binding = ctx.open.get(workspaceId);
  if (!binding) return { ok: false, reason: 'not-bound' };
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return { ok: false, reason: 'git-unavailable' };
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) return { ok: false, reason: 'not-a-repo' };
  if (!isSafeTreePath(filePath)) return { ok: false, reason: 'unknown-path' };
  return readWorkingFileDiff(ctx.gitRun, rootDir, filePath);
}

/** Shape validation of the user-commit input — typed refusals before any git spawn. */
export function validateUserCommitInput(
  input: WorkspaceTreeUserCommitInput,
): { ok: true } | { ok: false; reason: 'empty-message' | 'invalid-paths' | 'no-paths' } {
  if (input.message.trim().length === 0) return { ok: false, reason: 'empty-message' };
  if (input.paths.length > USER_COMMIT_MAX_PATHS || !input.paths.every((path) => isSafeTreePath(path))) {
    return { ok: false, reason: 'invalid-paths' };
  }
  // A text stands for a checked path, once, and is no larger than a diff shows.
  const texts = input.contents ?? [];
  const named = new Set(input.paths);
  const textPaths = new Set(texts.map((content) => content.path));
  if (
    textPaths.size !== texts.length ||
    !texts.every(
      (content) => named.has(content.path) && Buffer.byteLength(content.text, 'utf-8') <= COMMIT_FILE_DIFF_MAX_BYTES,
    )
  ) {
    return { ok: false, reason: 'invalid-paths' };
  }
  // Zero checked files is only meaningful as a message-only Amend.
  if (input.paths.length === 0 && input.amend !== true) return { ok: false, reason: 'no-paths' };
  return { ok: true };
}

/**
 * One user commit pass — on the binding's chain (§8 single actor, like
 * every write). Flushes the materializer first so the checked paths'
 * bytes are current (a flush git's writing held refuses the pass like a
 * busy index), resolves identity the §11.3 way (the user's own
 * git config first), and commits the checked set through the
 * temp-index pass. Where that flush was refused the commit leaves the
 * place as HEAD has it, as a commit of the whole tree does: a path named
 * there is left out, and one named alone commits nothing. No contributor
 * attribution — this is the operator's own explicit gesture, and the
 * message is theirs verbatim.
 */
export async function runUserCommit(
  ctx: RuntimeCtx,
  binding: OpenBinding,
  input: WorkspaceTreeUserCommitInput,
): Promise<WorkspaceTreeUserCommitRpcResult> {
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return { ok: false, reason: 'git-unavailable' };
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) {
    const repo = await ensureWorkspaceRepo(ctx.gitRun, rootDir);
    if (!repo.ok) return { ok: false, reason: 'not-a-repo', detail: repo.detail };
  }

  if (input.amend === true) {
    const head = await localHeadSha(ctx.gitRun, rootDir);
    if (head === null) return { ok: false, reason: 'amend-unborn' };
    const parents = await commitParents(ctx.gitRun, rootDir, head);
    if (parents !== null && parents.length > 1) return { ok: false, reason: 'amend-merge' };
    const upstream = await resolveUpstream(ctx.gitRun, rootDir);
    if (upstream !== null && (await isAncestorOf(ctx.gitRun, rootDir, head, upstream.sha))) {
      return { ok: false, reason: 'amend-pushed' };
    }
  }

  const flushed = await binding.materializer.flushCurrent();
  if (flushed.held !== undefined) {
    return { ok: false, reason: 'index-locked', detail: TREE_HELD_DETAIL };
  }
  const identity = await resolveCommitIdentity(ctx.gitRun, rootDir, ctx.syntheticIdentity());
  const result = await commitWorkspaceTree({
    run: ctx.gitRun,
    rootDir,
    message: input.message.trim(),
    identityEnv: identity.env,
    paths: input.paths,
    ...(input.contents !== undefined ? { contents: input.contents } : {}),
    leftAsHead: flushed.refusedAt,
    ...(input.amend === true ? { amend: true } : {}),
    ...(input.signOff === true ? { signOff: true } : {}),
    bypassHooks: input.bypassHooks === true,
  });
  if (!result.ok) return { ok: false, reason: result.reason, detail: result.detail };
  if (result.committed) {
    logger.info(SCOPE, `user commit ${rootDir}: ${input.paths.length || 'amend'} paths`);
    return { ok: true, committed: true, sha: result.sha };
  }
  return { ok: true, committed: false };
}
