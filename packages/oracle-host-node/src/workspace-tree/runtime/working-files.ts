/**
 * Workspace-tree runtime — the Commit window's verbs over working
 * files: Add to VCS tracks unversioned paths as intent-to-add (`git
 * add -N`) so the rows move to Changes as added with nothing staged;
 * Delete… removes files from disk (a tracked file then reads as
 * deleted until committed, an unversioned one is gone); Rollback
 * Changes puts any changed file back as HEAD holds it (`rollback-ops`)
 * and then sweeps, so the engine follows the files the way it follows
 * an outside checkout; a diff's Revert of one change puts a text in the
 * place of a file that still reads as the diff showed it. All run on
 * the per-binding chain like every write, and the verb wiring
 * publishes a status frame after, so the window refetches and the
 * rows move between groups on their own. Paths are validated tree
 * paths (no `..`, no absolute) resolved under the binding's root, and
 * Delete… asks the folder's boundary of each (`git/tree-boundary.ts`):
 * a file that lies through a link is not the folder's, and is refused.
 * Delete… never recurses — a directory path is refused by the
 * platform, which is the guard against a row that is not a file.
 */

import fs from 'node:fs/promises';
import { logger } from '@openheaders/core/utils';
import {
  atOrBeneath,
  COMMIT_FILE_DIFF_MAX_BYTES,
  countDirtyFiles,
  gitOperationInProgress,
  intentToAddPaths,
  isSafeTreePath,
  isWorkspaceRepo,
  type RegularFileReplaced,
  replaceRegularFileText,
  rollbackWorkingPaths,
  TreeBoundary,
  treeRefusalReason,
} from '../../git';
import { TREE_HELD_DETAIL } from '../materializer';
import { type OpenBinding, type RuntimeCtx, SCOPE } from './core';
import type {
  WorkspaceTreeAddToVcsRpcResult,
  WorkspaceTreeDeletePathsRpcResult,
  WorkspaceTreeReplaceFileTextRpcResult,
  WorkspaceTreeRollbackPathsRpcResult,
} from './types';

/** One Add to VCS pass — availability/repo guards, then the intent-to-add. */
export async function runAddToVcs(
  ctx: RuntimeCtx,
  binding: OpenBinding,
  paths: readonly string[],
): Promise<WorkspaceTreeAddToVcsRpcResult> {
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return { ok: false, reason: 'git-unavailable' };
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) return { ok: false, reason: 'not-a-repo' };
  const result = await intentToAddPaths(ctx.gitRun, rootDir, paths);
  if (!result.ok) return { ok: false, reason: 'add-failed', detail: result.detail };
  logger.info(SCOPE, `${paths.length} path(s) added to vcs (intent-to-add) for ${rootDir}`);
  return { ok: true };
}

/**
 * One Rollback Changes pass. What the engine still holds unwritten goes
 * to disk first, so the rows git lists are the whole of the uncommitted
 * work; the named files then return to HEAD's, and the sweep takes them
 * in — a rolled-back document is the engine's again as HEAD has it. The
 * commit draft describes work that may be gone: it is spent when nothing
 * is left uncommitted. A path where that flush was refused, or beneath
 * such a place, is left out as a commit leaves it out: git's checkout of
 * it would replace the link, and the engine holds what stood there.
 * Refused while a git operation started outside
 * stands (its files are not ours to put back), and like a busy index
 * while git's writing holds what the engine has unwritten.
 */
export async function runRollbackPaths(
  ctx: RuntimeCtx,
  binding: OpenBinding,
  paths: readonly string[],
  deleteAdded: boolean,
): Promise<WorkspaceTreeRollbackPathsRpcResult> {
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return { ok: false, reason: 'git-unavailable' };
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) return { ok: false, reason: 'not-a-repo' };
  const operation = await gitOperationInProgress(rootDir);
  if (operation !== null) return { ok: false, reason: 'op-in-progress', detail: operation };
  await binding.service.hydrated;
  const flushed = await binding.materializer.flushCurrent();
  if (flushed.held !== undefined) {
    return { ok: false, reason: 'index-locked', detail: TREE_HELD_DETAIL };
  }
  const refusedAt = new Set(flushed.refusedAt);
  const result = await rollbackWorkingPaths(
    ctx.gitRun,
    rootDir,
    paths.filter((filePath) => !atOrBeneath(refusedAt, filePath)),
    { deleteAdded },
  );
  if (!result.ok) return { ok: false, reason: result.reason, detail: result.detail };
  if ((await countDirtyFiles(ctx.gitRun, rootDir)) === 0) ctx.drainIntents(binding);
  await ctx.runSweep(binding);
  await binding.materializer.flush();
  logger.info(SCOPE, `${result.rolledBack} change(s) rolled back to HEAD for ${rootDir}`);
  return { ok: true, rolledBack: result.rolledBack };
}

/** A file a diff showed as text is a tree path, and neither of its two texts is larger than a diff shows. */
export function isReplaceableFileText(filePath: string, was: string, text: string): boolean {
  const fits = (each: string): boolean => Buffer.byteLength(each, 'utf-8') <= COMMIT_FILE_DIFF_MAX_BYTES;
  return isSafeTreePath(filePath) && fits(was) && fits(text);
}

/**
 * One Replace File Text pass — a change given up in a diff. What the
 * engine still holds unwritten goes to disk
 * first, so the file reads as a diff of it would read now; `text` takes
 * its place only if it still reads as `was`, and the sweep takes the file
 * in as it takes an outside edit. The folder's boundary places the file:
 * one that lies through a link is not the folder's. Refused as Rollback
 * is — while a git operation started outside stands, and like a busy
 * index while git's writing holds what the engine has unwritten — and
 * the commit draft is spent when nothing is left uncommitted.
 */
export async function runReplaceFileText(
  ctx: RuntimeCtx,
  binding: OpenBinding,
  filePath: string,
  was: string,
  text: string,
): Promise<WorkspaceTreeReplaceFileTextRpcResult> {
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return { ok: false, reason: 'git-unavailable' };
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) return { ok: false, reason: 'not-a-repo' };
  const operation = await gitOperationInProgress(rootDir);
  if (operation !== null) return { ok: false, reason: 'op-in-progress', detail: operation };
  await binding.service.hydrated;
  const flushed = await binding.materializer.flushCurrent();
  if (flushed.held !== undefined) {
    return { ok: false, reason: 'index-locked', detail: TREE_HELD_DETAIL };
  }
  let replaced: RegularFileReplaced;
  try {
    replaced = await replaceRegularFileText(new TreeBoundary(rootDir), filePath, was, text);
  } catch (err) {
    return { ok: false, reason: 'write-failed', detail: err instanceof Error ? err.message : String(err) };
  }
  if (!replaced.ok) {
    if ('changed' in replaced) return { ok: false, reason: 'changed' };
    return { ok: false, reason: 'write-failed', detail: treeRefusalReason(filePath, replaced.refusal) };
  }
  if ((await countDirtyFiles(ctx.gitRun, rootDir)) === 0) ctx.drainIntents(binding);
  await ctx.runSweep(binding);
  await binding.materializer.flush();
  logger.info(SCOPE, `text replaced in ${filePath} for ${rootDir}`);
  return { ok: true };
}

/** One Delete… pass — files removed in order; the first refusal stops the pass and is reported. */
export async function runDeletePaths(
  binding: OpenBinding,
  paths: readonly string[],
): Promise<WorkspaceTreeDeletePathsRpcResult> {
  const { rootDir } = binding.record;
  const boundary = new TreeBoundary(rootDir);
  let deleted = 0;
  const refused = (filePath: string, detail: string): WorkspaceTreeDeletePathsRpcResult => {
    logger.warn(SCOPE, `delete refused for ${filePath} under ${rootDir}: ${detail}`);
    return { ok: false, reason: 'delete-failed', deleted, detail };
  };
  for (const filePath of paths) {
    const placed = await boundary.locate(filePath);
    if (!placed.ok) return refused(filePath, treeRefusalReason(filePath, placed.refusal));
    try {
      await fs.rm(placed.place.file);
      deleted += 1;
    } catch (err) {
      return refused(filePath, err instanceof Error ? err.message : String(err));
    }
  }
  logger.info(SCOPE, `${deleted} file(s) deleted for ${rootDir}`);
  return { ok: true, deleted };
}
