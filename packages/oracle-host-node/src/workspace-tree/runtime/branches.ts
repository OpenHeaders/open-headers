/**
 * Workspace-tree runtime — the branch plane (§6 + the IDE-log activity
 * bar): the wrapped switch, create-from (dialog semantics), safe
 * delete, per-branch upstream update, merge, and the §6.3 log-pointer
 * sync. Every mutating pass runs on the binding's chain; caller-
 * supplied targets are validated SHAPES with membership checks —
 * never revision expressions.
 */

import { logger } from '@openheaders/core/utils';
import { detachedHeadStamp } from '@openheaders/core/workspace-tree';
import {
  checkoutRefusedReason,
  composeCommitMessage,
  createLightweightTag,
  createLocalBranch,
  currentBranch,
  deleteLocalBranch,
  deleteLocalTag,
  type GitRunner,
  isCommitSha,
  isSafeRefName,
  isWorkspaceRepo,
  linkStandingAt,
  listLocalBranches,
  listRepoRefs,
  listTags,
  localHeadSha,
  resolveCommitIdentity,
  resolveRefSha,
  updateBranchFromUpstream,
} from '../../git';
import { supportsBranchScope } from '../../sync/sqlite-mutation-log';
import type { ApplyCommitResolution } from '../change-answers';
import { mergeWorkspaceBranch } from '../merge';
import { type SwitchDirtyAction, switchWorkspaceBranch } from '../switch';
import { syntheticIdentity } from './commit';
import { type OpenBinding, type RuntimeCtx, SCOPE, TREE_SURFACE_ID } from './core';
import { holdDraft, localWorkFirst, settleDraft } from './local-work';
import type {
  CommitLocalWork,
  CreateBranchOptions,
  CreateBranchRpcResult,
  CreateTagRpcResult,
  DeleteBranchRpcResult,
  DeleteTagRpcResult,
  MergeBranchRpcResult,
  SwitchBranchRpcResult,
  UpdateBranchRpcResult,
} from './types';

/**
 * The §6.3 stamp HEAD resolves to: the branch name (an unborn branch
 * included — `symbolic-ref` still answers), or `@{<sha>}` when HEAD is
 * detached (the git-sync plan §3.4 — the rows never join the trunk,
 * and a move between two detached commits is a different identity).
 * `''` only when HEAD resolves to nothing at all.
 */
export async function headStampOf(run: GitRunner, rootDir: string): Promise<string> {
  const branch = await currentBranch(run, rootDir);
  if (branch !== null) return branch;
  const sha = await localHeadSha(run, rootDir);
  return sha !== null ? detachedHeadStamp(sha) : '';
}

/**
 * Keep the §6.3 per-branch log pointer in step with HEAD — called at
 * bind-open (once the repo exists) and after every checkout, in-app
 * or external. Non-SQLite logs (tests' in-memory doubles) simply
 * don't scope; the pointer is remembered either way so the HEAD
 * watcher can tell a real move from an echo. The comparison is on the
 * resolved HEAD IDENTITY, not the branch name: a checkout from one
 * detached commit to another changes the tree and must sweep.
 */
export async function syncLogBranch(ctx: RuntimeCtx, binding: OpenBinding): Promise<boolean> {
  const stamp = await headStampOf(ctx.gitRun, binding.record.rootDir);
  const changed = stamp !== binding.logHead;
  binding.logHead = stamp;
  if (supportsBranchScope(binding.service.log)) {
    binding.service.log.setActiveBranch(stamp);
  }
  return changed;
}

/**
 * One branch-switch pass — always on the binding's chain (§8). The
 * target is a local branch or a full commit sha (a detached HEAD). The
 * wrapped checkout runs with the user's §6.2 answer; a successful
 * switch flips the §6.3 log pointer, then converges the engine to
 * the new branch's tree through the same rung-2 tree-wins sweep an
 * external checkout takes (a bare HEAD move between identical trees
 * sweeps as a no-op via the hashed baseline).
 */
export async function runSwitchBranch(
  ctx: RuntimeCtx,
  binding: OpenBinding,
  branch: string,
  dirtyAction?: SwitchDirtyAction,
): Promise<SwitchBranchRpcResult> {
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return { ok: false, reason: 'git-unavailable' };
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) return { ok: false, reason: 'not-a-repo' };
  await binding.service.hydrated;
  const result = await switchWorkspaceBranch({
    run: ctx.gitRun,
    rootDir,
    branch,
    ...(dirtyAction !== undefined ? { dirtyAction } : {}),
    refusedAt: binding.refusedAt,
    commit: async () => {
      const committed = await ctx.runCommit(binding);
      if (committed.ok && committed.committed) await ctx.maybeAutoPush(binding);
      return committed.ok ? { ok: true } : { ok: false, detail: committed.detail ?? committed.reason };
    },
  });
  if (!result.ok) return result;
  if (result.switched) {
    // Stash/discard emptied the tree's uncommitted delta and the
    // sweep below re-derives engine state from the new branch — the
    // old branch's pending intents describe mutations that are no
    // longer this branch's story.
    ctx.drainIntents(binding);
    await syncLogBranch(ctx, binding);
    await ctx.runSweep(binding);
    await binding.materializer.flush();
    logger.info(SCOPE, `switched ${rootDir} to ${branch}`);
  }
  return result;
}

/**
 * One create-branch pass — the New Branch dialog's semantics: start
 * point `from` (ref name from the tree or a full sha), optional
 * checkout (default true, the historic `checkout -b` gesture — dirty
 * work rides along), optional overwrite (`-B` / `branch -f`; the
 * current branch refuses — that would be a history edit under HEAD).
 * A checkout to a non-HEAD start point moves the tree, so the engine
 * converges through the same sweep a switch runs.
 */
export async function runCreateBranch(
  ctx: RuntimeCtx,
  binding: OpenBinding,
  branch: string,
  options?: CreateBranchOptions,
): Promise<CreateBranchRpcResult> {
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return { ok: false, reason: 'git-unavailable' };
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) return { ok: false, reason: 'not-a-repo' };

  const checkout = options?.checkout ?? true;
  const overwrite = options?.overwrite ?? false;
  const from = options?.from;
  if (from !== undefined) {
    // A start point is a ref NAME the tree lists or a FULL sha (the
    // Restore path) — never a revision expression.
    if (!isSafeRefName(from) && !isCommitSha(from)) return { ok: false, reason: 'unknown-ref' };
    if (!isCommitSha(from)) {
      const refs = await listRepoRefs(ctx.gitRun, rootDir);
      if (refs === null || !refs.some((ref) => ref.name === from)) return { ok: false, reason: 'unknown-ref' };
    } else if ((await resolveRefSha(ctx.gitRun, rootDir, from)) === null) {
      return { ok: false, reason: 'unknown-ref' };
    }
  }

  const current = await currentBranch(ctx.gitRun, rootDir);
  const exists = (await resolveRefSha(ctx.gitRun, rootDir, `refs/heads/${branch}`)) !== null;
  if (exists && !overwrite) return { ok: false, reason: 'exists' };
  if (exists && overwrite && branch === current) return { ok: false, reason: 'current-branch' };

  if (checkout && from !== undefined) {
    // A start point that is not HEAD's commit moves the tree, as a switch does: refused while a link stands in a
    // document's place.
    const link = await linkStandingAt(rootDir, binding.refusedAt);
    if (
      link !== null &&
      (await resolveRefSha(ctx.gitRun, rootDir, from)) !== (await localHeadSha(ctx.gitRun, rootDir))
    ) {
      return { ok: false, reason: 'create-failed', detail: checkoutRefusedReason(link) };
    }
  }

  const created = await createLocalBranch(ctx.gitRun, rootDir, branch, {
    ...(from !== undefined ? { from } : {}),
    checkout,
    overwrite,
  });
  if (!created.ok) return { ok: false, reason: 'create-failed', detail: created.detail };
  if (checkout) {
    await syncLogBranch(ctx, binding);
    if (from !== undefined) {
      // The checkout moved the tree to the start point — converge the
      // engine exactly like a switch (no-op via the hashed baseline
      // when the trees are identical). The intent ring stays: dirty
      // work rode along and is still this tree's story.
      await ctx.runSweep(binding);
      await binding.materializer.flush();
    }
  }
  logger.info(SCOPE, `created branch ${branch} at ${rootDir}${from !== undefined ? ` from ${from}` : ''}`);
  return { ok: true, branch, checkedOut: checkout };
}

/**
 * One create-tag pass — the log's New Tag…: a lightweight tag at a
 * FULL commit sha the repo holds; a taken name refuses typed. No tree
 * moves, no sweep; the status frame after it carries the ref.
 */
export async function runCreateTag(
  ctx: RuntimeCtx,
  binding: OpenBinding,
  name: string,
  sha: string,
): Promise<CreateTagRpcResult> {
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return { ok: false, reason: 'git-unavailable' };
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) return { ok: false, reason: 'not-a-repo' };
  if (!isSafeRefName(name)) return { ok: false, reason: 'create-failed', detail: `invalid tag name: ${name}` };
  if (!isCommitSha(sha) || (await resolveRefSha(ctx.gitRun, rootDir, sha)) === null) {
    return { ok: false, reason: 'unknown-ref' };
  }
  if ((await resolveRefSha(ctx.gitRun, rootDir, `refs/tags/${name}`)) !== null) return { ok: false, reason: 'exists' };
  const created = await createLightweightTag(ctx.gitRun, rootDir, name, sha);
  if (!created.ok) return { ok: false, reason: 'create-failed', detail: created.detail };
  logger.info(SCOPE, `created tag ${name} at ${rootDir} (${sha.slice(0, 8)})`);
  return { ok: true, name, sha: created.sha };
}

/**
 * One delete-tag pass — a tag row's Delete: the local tag goes, the
 * object it named rides the answer for the Restore toast. No tree
 * moves, no sweep; the status frame after it drops the ref.
 */
export async function runDeleteTag(ctx: RuntimeCtx, binding: OpenBinding, name: string): Promise<DeleteTagRpcResult> {
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return { ok: false, reason: 'git-unavailable' };
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) return { ok: false, reason: 'not-a-repo' };
  if (!isSafeRefName(name) || !(await listTags(ctx.gitRun, rootDir)).includes(name)) {
    return { ok: false, reason: 'unknown-tag' };
  }
  const result = await deleteLocalTag(ctx.gitRun, rootDir, name);
  if (!result.ok) return { ok: false, reason: 'delete-failed', detail: result.detail };
  logger.info(SCOPE, `deleted tag ${name} at ${rootDir} (was ${result.sha.slice(0, 8)})`);
  return { ok: true, name, sha: result.sha };
}

/**
 * One delete-branch pass — safe delete of a NON-current local branch
 * (`git branch -d`; unmerged work refuses through git's own guard).
 * The pre-delete sha rides the answer for the Restore toast.
 */
export async function runDeleteBranch(
  ctx: RuntimeCtx,
  binding: OpenBinding,
  branch: string,
): Promise<DeleteBranchRpcResult> {
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return { ok: false, reason: 'git-unavailable' };
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) return { ok: false, reason: 'not-a-repo' };
  if (!isSafeRefName(branch)) return { ok: false, reason: 'unknown-branch' };
  const locals = await listLocalBranches(ctx.gitRun, rootDir);
  if (!locals.includes(branch)) return { ok: false, reason: 'unknown-branch' };
  if (branch === (await currentBranch(ctx.gitRun, rootDir))) return { ok: false, reason: 'current-branch' };
  const result = await deleteLocalBranch(ctx.gitRun, rootDir, branch);
  if (!result.ok) return { ok: false, reason: 'delete-failed', detail: result.detail };
  logger.info(SCOPE, `deleted branch ${branch} at ${rootDir} (was ${result.sha.slice(0, 8)})`);
  return { ok: true, branch, sha: result.sha };
}

/**
 * One update-branch pass (IDE-log Update Selected): fast-forward a
 * NON-current local branch from its own upstream without touching the
 * working tree. The current branch refuses — its honest in-app update
 * is the pull gesture, which the surface routes to instead.
 */
export async function runUpdateBranch(
  ctx: RuntimeCtx,
  binding: OpenBinding,
  branch: string,
): Promise<UpdateBranchRpcResult> {
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return { ok: false, reason: 'git-unavailable' };
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) return { ok: false, reason: 'not-a-repo' };
  if (!isSafeRefName(branch)) return { ok: false, reason: 'unknown-branch' };
  const locals = await listLocalBranches(ctx.gitRun, rootDir);
  if (!locals.includes(branch)) return { ok: false, reason: 'unknown-branch' };
  if (branch === (await currentBranch(ctx.gitRun, rootDir))) return { ok: false, reason: 'current-branch' };
  binding.lastFetchAt = Date.now();
  const result = await updateBranchFromUpstream(ctx.gitRun, rootDir, branch);
  if (!result.ok) {
    return result.reason === 'no-upstream'
      ? { ok: false, reason: 'no-upstream' }
      : { ok: false, reason: 'update-failed', ...(result.detail !== undefined ? { detail: result.detail } : {}) };
  }
  logger.info(SCOPE, `updated branch ${branch} from upstream at ${rootDir}`);
  return { ok: true, branch };
}

/**
 * One branch-merge pass — always on the binding's chain. Exactly like
 * pull, the merge records the files it wrote and no other, and
 * uncommitted work in one of them is committed first on the person's
 * word (`commitLocal`) or when commits are automatic; the watermark is
 * untouched — merging a local ref is not a remote sync.
 */
export async function runMergeBranch(
  ctx: RuntimeCtx,
  binding: OpenBinding,
  ref: string,
  commitLocal?: CommitLocalWork,
  resolution?: ApplyCommitResolution,
): Promise<MergeBranchRpcResult> {
  const { rootDir } = binding.record;
  const availability = await ctx.ensureGitAvailability(rootDir);
  if (!availability.available) return { ok: false, reason: 'git-unavailable' };
  if (!(await isWorkspaceRepo(ctx.gitRun, rootDir))) return { ok: false, reason: 'not-a-repo' };
  if (await ctx.heldByGitOperation(binding)) return { ok: false, reason: 'op-in-progress' };
  await binding.service.hydrated;

  const identity = await resolveCommitIdentity(ctx.gitRun, rootDir, syntheticIdentity());
  const draft = holdDraft(binding);
  const result = await mergeWorkspaceBranch({
    run: ctx.gitRun,
    objects: ctx.gitObjects,
    rootDir,
    ref,
    workspaceUid: binding.record.workspaceId,
    readSnapshot: () => ctx.buildSnapshot(binding.record.workspaceId, binding.service),
    nextCtx: () => binding.service.context.next({ surfaceId: TREE_SURFACE_ID }),
    liveSetEntries: (entityType, id, setPath) =>
      binding.service.oracle
        .liveOrderedSetItems(entityType, id, setPath)
        .map((entry) => ({ itemId: entry.itemId, orderKey: entry.key, item: entry.item })),
    apply: (batches) => ctx.applyAll(binding, batches),
    isDeleted: (type, id) => binding.service.oracle.isTombstoned(type, id),
    flush: () => binding.materializer.flushCurrent(),
    ...localWorkFirst(ctx, binding, identity.env, commitLocal),
    identityEnv: identity.env,
    bypassHooks: binding.record.bypassHooks === true,
    ...(resolution !== undefined ? { resolution } : {}),
  });
  if (!result.ok) {
    ctx.appendIssues(binding, result.issues);
    return {
      ok: false,
      reason: result.reason,
      detail: result.detail,
      ...(result.localChanges !== undefined
        ? { localChanges: result.localChanges, suggestedMessage: composeCommitMessage(binding.intents) }
        : {}),
      ...(result.conflicts !== undefined ? { conflicts: result.conflicts } : {}),
      ...(result.resolve !== undefined ? { resolve: result.resolve } : {}),
      ...(result.tooLarge !== undefined ? { tooLarge: result.tooLarge } : {}),
      ...(result.file !== undefined ? { file: result.file } : {}),
    };
  }
  if (result.upToDate) return { ok: true, upToDate: true };
  await ctx.refreshIssuesFromDisk(binding);
  await settleDraft(ctx, binding, draft);
  logger.info(SCOPE, `merged ${ref} into ${rootDir}: ${result.sha} (${result.applied} batches)`);
  if (result.history !== undefined) {
    logger.warn(
      SCOPE,
      `merge of ${ref} found no merge base (${result.history}): every foreign file was treated as changed`,
    );
  }
  if (result.keptLocal !== undefined) {
    logger.warn(SCOPE, `merge of ${ref} kept the local file where both sides changed: ${result.keptLocal.join(', ')}`);
  }
  if (result.skipped !== undefined) {
    logger.warn(
      SCOPE,
      `merge of ${ref} left out: ${result.skipped.map((skip) => `${skip.path} (${skip.reason})`).join(', ')}`,
    );
  }
  return {
    ok: true,
    upToDate: false,
    sha: result.sha,
    applied: result.applied,
    ...(result.history !== undefined ? { history: result.history } : {}),
    ...(result.keptLocal !== undefined ? { keptLocal: result.keptLocal } : {}),
    ...(result.committedLocal !== undefined ? { committedLocal: result.committedLocal } : {}),
    ...(result.skipped !== undefined ? { skipped: result.skipped } : {}),
  };
}
