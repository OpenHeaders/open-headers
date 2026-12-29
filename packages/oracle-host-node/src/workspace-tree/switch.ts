/**
 * Branch-switch pass — the wrapped checkout behind the in-app switch
 * gesture (the git-sync plan §6; the data-plane topologies design §6.2). The gesture
 * carries the uncommitted-changes answer when the tree is dirty:
 *
 *   - `commit` — the ordinary engine commit (semantic draft) lands
 *     first, then a plain checkout;
 *   - `stash` — `git stash push -u` onto the user's own stash stack
 *     (recoverable with their own `git stash pop`), then checkout;
 *   - `discard` — `checkout --force` + `clean -fd` (gitignored paths —
 *     the sidecar and secrets — survive); the card danger-confirms
 *     this choice before it ever reaches the host;
 *   - absent — a dirty tree refuses with the count so the surface can
 *     raise the §6.2 prompt.
 *
 * The target is a local branch NAME, or the hash of a commit the repo
 * holds — whole (the log's Checkout Revision) or its start, as a person
 * types it — which checks out as a detached HEAD through the same
 * prompt and is answered whole. A branch that happens to be named like
 * a hash wins: the name is looked up first. Nothing else is a target —
 * a revision expression (`main~1`) would resolve and detach, so the
 * branch is asked of the ref itself and a hash is hex alone.
 *
 * While a link stands where the flush was refused (`refusedAt`), no
 * answer checks anything out: git's checkout replaces the link where
 * the two commits differ beneath it, and Discard's clean takes it away
 * at every target — the documents beneath it then read as deleted. The
 * pass refuses in a sentence naming the link, before the count and
 * before any answer is acted on.
 *
 * The caller (runtime) owns what follows a successful switch: flip the
 * §6.3 per-branch log pointer, then the rung-2 tree-wins sweep that
 * converges the engine to the new branch's tree — the same path an
 * external terminal checkout takes via the HEAD watcher.
 */

import {
  checkoutRefusedReason,
  checkoutWorkspaceBranch,
  cleanUntracked,
  countDirtyFiles,
  currentBranch,
  type GitRunner,
  gitOperationInProgress,
  hasLocalBranch,
  linkStandingAt,
  localHeadSha,
  resolveCommitByHashStart,
  stashWorkspaceTree,
} from '../git';

export type SwitchDirtyAction = 'commit' | 'stash' | 'discard';

export interface SwitchWorkspaceBranchOptions {
  run: GitRunner;
  rootDir: string;
  /** The local branch to check out, or a full commit sha to detach at. */
  branch: string;
  /** The user's §6.2 prompt answer; absent = refuse when dirty. */
  dirtyAction?: SwitchDirtyAction;
  /** Where the last flush was refused (`MaterializeResult.refusedAt`). */
  refusedAt: readonly string[];
  /** The ordinary engine commit pass — the `commit` choice rides it. */
  commit: () => Promise<{ ok: boolean; detail?: string }>;
}

export type SwitchWorkspaceBranchResult =
  | { ok: true; branch: string; switched: boolean }
  | {
      ok: false;
      reason: 'op-in-progress' | 'unknown-branch' | 'dirty' | 'commit-failed' | 'stash-failed' | 'checkout-failed';
      detail?: string;
      dirtyFiles?: number;
    };

export async function switchWorkspaceBranch(
  options: SwitchWorkspaceBranchOptions,
): Promise<SwitchWorkspaceBranchResult> {
  const { run, rootDir, branch } = options;

  const opMarker = await gitOperationInProgress(rootDir);
  if (opMarker !== null) return { ok: false, reason: 'op-in-progress', detail: opMarker };

  const active = await currentBranch(run, rootDir);
  if (active === branch) return { ok: true, branch, switched: false };

  const detach = !(await hasLocalBranch(run, rootDir, branch));
  const target = detach ? await resolveCommitByHashStart(run, rootDir, branch) : branch;
  if (target === null) return { ok: false, reason: 'unknown-branch', detail: branch };
  if (detach && active === null && (await localHeadSha(run, rootDir)) === target) {
    return { ok: true, branch: target, switched: false };
  }

  const link = await linkStandingAt(rootDir, options.refusedAt);
  if (link !== null) return { ok: false, reason: 'checkout-failed', detail: checkoutRefusedReason(link) };

  const dirty = (await countDirtyFiles(run, rootDir)) ?? 0;
  if (dirty > 0) {
    if (options.dirtyAction === undefined) return { ok: false, reason: 'dirty', dirtyFiles: dirty };
    if (options.dirtyAction === 'commit') {
      const committed = await options.commit();
      if (!committed.ok) {
        return {
          ok: false,
          reason: 'commit-failed',
          ...(committed.detail !== undefined ? { detail: committed.detail } : {}),
        };
      }
    } else if (options.dirtyAction === 'stash') {
      const label = detach ? target.slice(0, 7) : target;
      const stashed = await stashWorkspaceTree(run, rootDir, `OpenHeaders: switch to ${label}`);
      if (!stashed.ok) return { ok: false, reason: 'stash-failed', detail: stashed.detail };
    }
  }

  const force = dirty > 0 && options.dirtyAction === 'discard';
  const checkedOut = await checkoutWorkspaceBranch(run, rootDir, target, { force, detach });
  if (!checkedOut.ok) return { ok: false, reason: 'checkout-failed', detail: checkedOut.detail };

  if (force) {
    const cleaned = await cleanUntracked(run, rootDir);
    if (!cleaned.ok) return { ok: false, reason: 'checkout-failed', detail: cleaned.detail };
  }

  return { ok: true, branch: target, switched: true };
}
