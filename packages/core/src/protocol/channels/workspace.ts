/**
 * Workspace-domain bridge RPCs — workspace list/CRUD, import/export,
 * script-review badges, and the basic connection/rules presence calls.
 */

import type { ImportReport } from '../../import';
import type { ExtensionWorkspace, Rule } from '../../types';
import type { WorkspaceSnapshot } from './common';

export interface WorkspaceRpc {
  // ── Connection / presence ──────────────────────────────────────
  popupOpen: {
    req: Record<string, never>;
    res: {
      type?: string;
      rules: Rule[];
      connected: boolean;
      workspaces: ExtensionWorkspace[];
      activeWorkspaceId: string;
    };
  };

  // ── Workspaces ─────────────────────────────────────────────────
  listWorkspaces: {
    req: Record<string, never>;
    res: WorkspaceSnapshot;
  };
  getActiveWorkspace: {
    req: Record<string, never>;
    res: { workspace: ExtensionWorkspace };
  };
  /**
   * Host-neutral resolver consumed by the `getActiveWorkspaceId`
   * capability. Returns `null` on a host with no active workspace
   * (fresh install, no seed). Cheaper than `getActiveWorkspace` for
   * callers that only need the id (eager-mirror init).
   */
  getActiveWorkspaceId: {
    req: Record<string, never>;
    res: { activeWorkspaceId: string | null };
  };
  duplicateWorkspace: {
    req: {
      id: string;
      name?: string;
      /** Target Org for the copy. Omit to land in the source's Org. */
      targetOrgId?: string;
      /** When false, the copy lands with an empty vault and no OAuth
       *  bundles — the user re-enters secrets in the duplicate. */
      includeSecrets?: boolean;
    };
    res: { success: boolean; workspace?: ExtensionWorkspace; error?: string };
  };
  /**
   * Host-local eviction of a consumed workspace — the Discard leg of
   * removing a backend. Unlike the renderer-direct delete (a synced
   * remove mutation), eviction mints no mutation: it purges the
   * workspace's data and log rows and removes the list entity without
   * a tombstone, so re-joining the backend later syncs the workspace
   * back down. SW-side only — it touches IDB log stripes and
   * per-workspace services the renderer can't reach.
   */
  evictWorkspace: {
    req: { workspaceId: string };
    res: { success: boolean; error?: string };
  };
  exportWorkspace: {
    req: {
      /** Falls back to the active workspace when omitted. */
      workspaceId?: string;
      scope:
        | { kind: 'workspace' }
        | {
            kind: 'selection';
            selection: import('../../types').ExportSelection;
            /**
             * Strict-literal export (design §5.5 Advanced override).
             * When `true`, the gatherer ships exactly the picked uids
             * with no descendant/parent expansion.
             */
            strictLiteral?: boolean;
          };
      /**
       * Vault include mode (design §3.1 / §3.2 / §3.3).
       *
       * Encrypted exports are computed entirely SW-side: the renderer
       * passes the user's passphrase, the SW derives the key, encrypts,
       * zeroes the in-memory passphrase reference, and returns the
       * fingerprints alongside the YAML. The passphrase never lands in
       * persisted state.
       */
      vaultMode?: 'omitted' | 'encrypted' | 'plaintext';
      passphrase?: string;
      passphraseHint?: string;
    };
    res: {
      success: boolean;
      yaml?: string;
      exportId?: string;
      scope?: 'workspace' | 'collection' | 'selection';
      /** Present when `vaultMode === 'encrypted'`. Sender shows these to
       *  the recipient out-of-band ("does yours say `7f:a3:c1`?"). */
      ciphertextFingerprint?: string;
      keyFingerprint?: string;
      error?: string;
    };
  };
  /**
   * Apply a parsed `WorkspaceExport` to a target workspace. SW reads
   * the target's current state under a workspace-import lock, runs the
   * collision diff fresh (handles concurrent edits during preview),
   * resolves the user's per-entity strategies into an ImportPlan, and
   * drives `chrome.storage` writes. Returns the persisted
   * `WorkspaceExportImportReport`.
   */
  importWorkspace: {
    req: {
      /** The validated export envelope (already parsed via `parseWorkspaceExport`). */
      incoming: import('../../workspace-export').WorkspaceExport;
      /** User's per-entity strategy choices from the preview modal. */
      strategies: import('../../workspace-export').StrategyMap;
      /** Backup-restore toggle ("this is mine — prefer update-by-uid"). */
      backupRestore?: boolean;
      /** Advanced override — when true, preserves source enabled flags. */
      trustExport?: boolean;
      /** Advanced override — when true, strips request scripts on import. */
      stripScripts?: boolean;
      /** Advanced override — when true, replaces oauth2 Request.auth with
       *  `{ type: 'none' }` on every imported request. */
      omitOAuthConfigs?: boolean;
      /** Advanced override — when true, `update` collisions on
       *  collections preserve the target's `order` field. */
      keepTargetCollectionOrder?: boolean;
      /** Advanced override — when true and target=new, refuse to
       *  create when an existing workspace carries the export's
       *  `workspace.uid`. */
      refuseUidCollision?: boolean;
      target: { mode: 'current' } | { mode: 'new'; name?: string } | { mode: 'picked'; workspaceId: string };
      /** SHA-256 of the original raw bytes (`sha256:<hex>`). */
      sourceHash: string;
    };
    res: {
      success: boolean;
      report?: import('../../import').WorkspaceExportImportReport;
      targetWorkspaceId?: string;
      error?: string;
    };
  };
  /**
   * Preview-time analog of `importWorkspace`. Reads (no writes) the
   * chosen target workspace and runs the collision diff +
   * missing-deps walk. The renderer drives the preview modal off
   * this; on submit it calls `importWorkspace`, which re-runs the
   * diff under the workspace-import lock for authoritative state.
   * `snapshotHash` lets the renderer detect concurrent edits between
   * preview-open and submit.
   */
  previewWorkspaceImport: {
    req: {
      incoming: import('../../workspace-export').WorkspaceExport;
      target: { mode: 'current' } | { mode: 'new'; name?: string } | { mode: 'picked'; workspaceId: string };
      backupRestore?: boolean;
    };
    res: {
      success: boolean;
      diff?: import('../../workspace-export').DiffResult;
      missingDeps?: import('../../workspace-export').MissingDep[];
      snapshotHash?: string;
      targetWorkspaceId?: string | null;
      error?: string;
    };
  };
  /**
   * Read the per-entity YAML snapshots written by the most recent
   * `importWorkspace` call for `workspaceId`. Keys are entity uids
   * (plus `__singleton.workspaceVars__` / `__singleton.vault__` for
   * the two singletons); values are the canonical YAML form of each
   * entity AS IT WAS IMPORTED.
   *
   * Drives the merge editor's 3-pane ancestor on re-imports
   * (the merge-conflict-editor plan §7): collisions on a uid present
   * here merge against the snapshot as the common base; collisions on
   * a uid not present here fall back to 2-pane.
   *
   * Empty record when the workspace has never been imported into.
   */
  getLastImportedSnapshots: {
    req: { workspaceId: string };
    res: { snapshots: Record<string, string> };
  };
  /**
   * Walk every workspace's `importReports` ring for prior imports
   * matching the incoming export's `exportId` or source-workspace
   * uid. Drives the soft-dedup banner in the preview modal
   * (design §5.2 precedence — exportId beats workspace.uid; same-
   * target beats different-target).
   */
  findWorkspaceExportImportMatches: {
    req: { exportId: string; workspaceUid: string; currentTargetWorkspaceId: string | null };
    res: import('../../types').DedupMatchesResult;
  };
  checkConnection: {
    req: Record<string, never>;
    res: { connected: boolean };
  };
  getRules: {
    req: Record<string, never>;
    res: { rules: Rule[]; isConnected: boolean };
  };
  rulesUpdated: {
    req: Record<string, never>;
    res: { success: boolean; error?: string };
  };

  // ── Import reports (per-workspace ring, ARCHITECTURE §23) ────────
  /** Record an import report. Dedupes by `sourceHash` (non-empty
   *  replaces prior entry; empty string appends as a distinct event). */
  recordImportReport: {
    req: { report: ImportReport };
    res: { success: boolean; error?: string };
  };
  /** Read the full ring — oldest first. Callers typically reverse()
   *  for most-recent-first display. `workspaceId` targets an explicit
   *  workspace's ring (the migration report view reads per-workspace
   *  rings without switching); omitted, the active workspace applies. */
  listImportReports: {
    req: { workspaceId?: string };
    res: { reports: ImportReport[] };
  };
  /** Drop every report for the active workspace. */
  clearImportReports: {
    req: Record<string, never>;
    res: { success: boolean; error?: string };
  };
  /**
   * Look up a prior import report by `sourceHash` for the active
   * workspace. Returns `null` when no match exists — the UI uses
   * this to decide whether to render the re-import-diff panel
   * (ARCHITECTURE §23). Empty-hash inputs always return null since
   * those aren't considered identifying.
   */
  findImportReportBySourceHash: {
    req: { sourceHash: string };
    res: { report: ImportReport | null };
  };

  // ── Workspace-tree bindings (the git-sync plan Phase 2, Node hosts) ────
  //
  // The settings Git card's host surface. Answered by the daemon
  // spine's workspace-tree runtime; refusal reasons are the four typed
  // dialogs of the git-sync plan §9 plus the runtime's own registry guards.
  // Wire shapes are structural (never imported from the Node host
  // package — dependency direction).

  /** Bind a workspace to an on-disk folder (init when empty). */
  'oh.workspaceTree.bind': {
    req: { workspaceId: string; rootDir: string };
    res:
      | { ok: true; initialized: boolean; sweep: WorkspaceTreeSweepSummary | null }
      | { ok: false; reason: 'unknown-workspace' | 'already-bound' }
      | { ok: false; reason: 'locked'; holder: { pid: number; hostId: string; acquiredAt: string } }
      | { ok: false; reason: 'uuid-collision'; treeWorkspaceUid: string }
      | { ok: false; reason: 'identity-mismatch'; treeWorkspaceUid: string; treeWorkspaceName: string }
      | { ok: false; reason: 'invalid-manifest'; message: string }
      | { ok: false; reason: 'folder-refused'; folder: WorkspaceTreeFolderRefusalWire };
  };
  /**
   * Open an existing workspace tree (a teammate's clone) as a NEW local
   * workspace under this host's home Org (the git-sync plan §3.5 / §5,
   * S25 gap K): the manifest's uid and name mint the workspace, then the
   * folder binds and the cold sweep fills it. The uid is PRESERVED — it
   * is the clone join key — so a tree whose uid this host already holds
   * via any source refuses `uuid-collision` (switch-or-abort stays the
   * answer); onboarding by clone, never isolation for a member who also
   * consumes the workspace from a server (that is Duplicate-into).
   */
  'oh.workspaceTree.adopt': {
    req: { rootDir: string };
    res: WorkspaceTreeAdoptWire;
  };
  /** Release the binding; the folder stays a valid workspace tree. */
  'oh.workspaceTree.unbind': {
    req: { workspaceId: string };
    res: { ok: boolean };
  };
  /**
   * Identity probe — what workspace (if any) a folder claims to be.
   * `missingFolder`: the folder itself is not there — the path a bind
   * would create, as the host resolves it; a host that does not say
   * leaves it out. `refused`: the folder is not one the caller may bind
   * here, and nothing of it was read.
   */
  'oh.workspaceTree.probe': {
    req: { rootDir: string };
    res:
      | { present: false; missingFolder?: string; refused?: WorkspaceTreeFolderRefusalWire }
      | { present: true; workspaceUid: string; name: string; description?: string }
      | { present: true; error: string };
  };
  /** Current bindings + each binding's latest sweep issues. */
  'oh.workspaceTree.list': {
    req: Record<string, never>;
    res: { bindings: Array<{ workspaceId: string; rootDir: string; issues: WorkspaceTreeIssueWire[] }> };
  };
  /**
   * Native directory picker — desktop shell only (Electron dialog);
   * other hosts answer the not-implemented error and the card falls
   * back to a plain path input.
   */
  'oh.workspaceTree.pickFolder': {
    req: Record<string, never>;
    res: { path: string | null };
  };
  /**
   * Explicit Commit gesture (the git-sync plan §9, Phase 3): flush the tree,
   * then a REAL `git commit` via a temp index — hooks and signing run,
   * the user's staging area is untouched (§3.3). `message` overrides
   * the semantic draft; empty/absent uses the suggestion.
   */
  'oh.workspaceTree.commit': {
    req: { workspaceId: string; message?: string };
    res: WorkspaceTreeCommitWire;
  };
  /** Git slot feed for the card/pill — availability, dirty count, draft message, cadence. */
  'oh.workspaceTree.gitStatus': {
    req: { workspaceId: string };
    res: WorkspaceTreeGitStatusWire;
  };
  /** Commit cadence (§3.2): explicit by default; every other value opts into automation. */
  'oh.workspaceTree.setCommitCadence': {
    req: { workspaceId: string; cadence: WorkspaceTreeCommitCadence };
    res: { ok: boolean };
  };
  /**
   * The explicit setting behind `--no-verify` (§3.3: the engine never
   * bypasses hooks unless the user flips this). Per binding, like the
   * cadence — host-local config, no settings-schema plumbing.
   */
  'oh.workspaceTree.setBypassHooks': {
    req: { workspaceId: string; bypassHooks: boolean };
    res: { ok: boolean };
  };
  /**
   * Explicit Pull gesture (the git-sync plan §9, Phase 4; §11.4 mechanics):
   * fetch, then converge the foreign head through the mutators as
   * virtual batches, then fast-forward or record a TWO-PARENT merge
   * commit through the temp-index path — `git merge` is never invoked.
   *
   * The pull records the files it wrote and no other: uncommitted work
   * elsewhere stays as it was, and so does uncommitted work in a
   * document the foreign history changed — the commit records that
   * document without it. Where the commit cannot be read without the
   * work (one of the user's own files, or a document the branch's
   * commits and the foreign history changed in one value) it has to be
   * committed first: the call refuses `local-changes` before anything
   * is written, naming the files, and goes on when it is sent again
   * with `commitLocal` — the message for that commit. A host that
   * commits automatically does not ask.
   *
   * The foreign history's change is laid over the branch value by value:
   * what only one side changed stands on both. A document both sides
   * changed in one value refuses `conflicts` with nothing written,
   * carrying the files to answer (`resolve`); the same call with
   * `resolution` goes on with those documents as answered — the shape
   * `oh.workspaceTree.applyCommit` answers in.
   */
  'oh.workspaceTree.pull': {
    req: {
      workspaceId: string;
      resolution?: WorkspaceTreeApplyCommitResolutionWire;
      commitLocal?: { message: string };
    };
    res: WorkspaceTreePullWire;
  };
  /**
   * Explicit Push gesture (the git-sync plan §9, Phase 5): push the current
   * branch to its upstream (establishing tracking on a lone remote
   * when none is configured). Non-fast-forward rejections and
   * permission failures come back as typed reasons the card renders
   * as the pull-first nudge / the §8.2 read-only affordance; a
   * detected force-push (§16) refuses until the trichotomy resolves.
   * `tags` asks for tags too (the Push window's tick): once the branch
   * has landed they go to the same remote in a push of their own, and
   * the answer's `tags` says what became of them. Absent, no tag goes.
   */
  'oh.workspaceTree.push': {
    req: { workspaceId: string; tags?: WorkspaceTreePushTagsScopeWire };
    res: WorkspaceTreePushWire;
  };
  /**
   * The §8.2 read-only-remote affordance: publish local commits as a
   * NEW branch on the remote (`HEAD:refs/heads/<branch>`) so a
   * write-protected base branch can still receive the work as a
   * merge/pull request on the user's own git host.
   */
  'oh.workspaceTree.pushNewBranch': {
    req: { workspaceId: string; branch: string };
    res: WorkspaceTreePushWire;
  };
  /**
   * Opt-in auto-push after every engine commit (§3.2: push is NEVER
   * automatic except through this explicit toggle). Per binding, like
   * cadence and bypassHooks.
   */
  'oh.workspaceTree.setAutoPushOnCommit': {
    req: { workspaceId: string; autoPushOnCommit: boolean };
    res: { ok: boolean };
  };
  /**
   * Resolve a detected remote history rewrite (§16 trichotomy):
   * `abandon` converges the engine to the rewritten head, `rescue`
   * first preserves the pre-rewrite local history on a new
   * `oh-rescue-<ts>` branch (never a history edit), `reapply`
   * re-lands local changes as a fresh commit on top of the new
   * history. In every case uncommitted work in the files the resolution
   * replaces or re-applies commits first (`committedLocal` names them)
   * and uncommitted work in any other file stays as it was.
   */
  'oh.workspaceTree.resolveForcePush': {
    req: { workspaceId: string; choice: 'abandon' | 'rescue' | 'reapply' };
    res: WorkspaceTreeForcePushResolveWire;
  };
  /**
   * In-app branch switch (the git-sync plan §6; the data-plane topologies design
   * §6.2): a wrapped `git checkout` carrying the uncommitted-changes
   * answer — `commit` lands the engine commit first, `stash` pushes
   * onto the user's own stash stack, `discard` force-checks-out and
   * cleans (danger-confirmed in the card). A dirty tree with no
   * `dirtyAction` refuses with the count so the surface raises the
   * prompt. The engine converges to the new branch's tree through the
   * same rung-2 sweep an external terminal checkout takes. `branch` is
   * a local branch name, or the hash of a commit the repo holds — whole
   * (the log's Checkout Revision) or its start of four or more hex
   * characters, as a person types it: a detached HEAD at that commit,
   * answered by its whole hash. A start that names no commit, or
   * several, answers `unknown-branch`.
   */
  'oh.workspaceTree.switchBranch': {
    req: { workspaceId: string; branch: string; dirtyAction?: 'commit' | 'stash' | 'discard' };
    res: WorkspaceTreeSwitchBranchWire;
  };
  /**
   * Create a branch (IDE-log New Branch dialog): start point `from` —
   * a ref name from `listRefs` or a FULL commit sha (the delete-toast
   * Restore path); HEAD when absent. `checkout` (default true) keeps
   * the historic `checkout -b` gesture, dirty work riding along;
   * `overwrite` resets an existing branch (`-B` / `branch -f`), the
   * current branch refusing.
   */
  'oh.workspaceTree.createBranch': {
    req: { workspaceId: string; branch: string; from?: string; checkout?: boolean; overwrite?: boolean };
    res: WorkspaceTreeCreateBranchWire;
  };
  /**
   * End the git operation the working tree is mid-way through (the
   * status frame's `operation` — a rebase, merge, cherry-pick, revert
   * or bisect started outside the app) with git's own abort; the host
   * then reconciles as after any change made outside. The tree and
   * HEAD go back to where the operation found them — what was resolved
   * in it so far is given up.
   */
  'oh.workspaceTree.abortOperation': {
    req: { workspaceId: string };
    res: WorkspaceTreeAbortOperationWire;
  };
  /**
   * Mint a lightweight tag at a FULL commit sha (the log's New Tag…).
   * Never a history edit; a tag rides no branch's push — it leaves by
   * `pushTag` alone. A taken name answers `exists`.
   */
  'oh.workspaceTree.createTag': {
    req: { workspaceId: string; name: string; sha: string };
    res: WorkspaceTreeCreateTagWire;
  };
  /**
   * Delete a local tag (`git tag -d`). The object the tag named rides
   * the answer so the surface can offer Restore as a plain create at
   * it — an annotated tag comes back with its message.
   */
  'oh.workspaceTree.deleteTag': {
    req: { workspaceId: string; name: string };
    res: WorkspaceTreeDeleteTagWire;
  };
  /**
   * Send ONE tag to a remote by its own ref (a tag row's Push) — the
   * commits it needs with it, no branch. The remote is the current
   * branch's upstream's, else the only one the repo has; none answers
   * `no-remote`, several with none tracked `several-remotes`. `pushed`
   * is false where the remote already held the tag. Never forced: a
   * tag the remote holds at another object answers `exists`.
   */
  'oh.workspaceTree.pushTag': {
    req: { workspaceId: string; name: string };
    res: WorkspaceTreePushTagWire;
  };
  /**
   * Safe local-branch delete (`git branch -d` — git itself refuses
   * unmerged work; the current branch refuses typed). The pre-delete
   * sha rides the answer so the surface can offer Restore as a plain
   * create-from-sha — never a history edit.
   */
  'oh.workspaceTree.deleteBranch': {
    req: { workspaceId: string; branch: string };
    res: WorkspaceTreeDeleteBranchWire;
  };
  /**
   * Update Selected (IDE-log activity bar): fast-forward a NON-current
   * local branch from its configured upstream without touching the
   * working tree (`fetch <remote> <src>:<branch> --prune`). The
   * current branch refuses — its in-app update is the pull gesture.
   */
  'oh.workspaceTree.updateBranch': {
    req: { workspaceId: string; branch: string };
    res: WorkspaceTreeUpdateBranchWire;
  };
  /** Explicit Fetch gesture — all remotes, pruned; non-mutating (§3.2). */
  'oh.workspaceTree.fetch': {
    req: { workspaceId: string };
    res: WorkspaceTreeFetchWire;
  };
  /**
   * Compare with Current (IDE-log): the two exclusive commit lists
   * between the checked-out branch and a validated ref from
   * `listRefs`. Pure read; the range expressions are composed
   * host-side from validated names.
   */
  'oh.workspaceTree.compareRefs': {
    req: { workspaceId: string; ref: string };
    res: WorkspaceTreeCompareRefsWire;
  };
  /**
   * In-app branch merge (§6): the Phase 4 pull machinery pointed at a
   * local or remote-tracking ref — raw `git merge` is never invoked,
   * so the no-`<<<<<<<` guarantee holds. An un-diverged branch
   * fast-forwards, genuine divergence records a two-parent commit with
   * `Co-Authored-By:` trailers. Uncommitted work is treated as on
   * `oh.workspaceTree.pull`: left as it was unless the merge writes its
   * file — then `local-changes`, and `commitLocal` is the word. A
   * document both branches changed in one value is answered as on the
   * pull: `conflicts` with `resolve`, then `resolution`.
   */
  'oh.workspaceTree.mergeBranch': {
    req: {
      workspaceId: string;
      ref: string;
      resolution?: WorkspaceTreeApplyCommitResolutionWire;
      commitLocal?: { message: string };
    };
    res: WorkspaceTreeMergeBranchWire;
  };
  /**
   * Cherry-Pick (`pick`) or Revert (`revert`) of ONE commit, by its
   * FULL sha, onto the current branch as a new one-parent commit the
   * operator authors. The commit's own change converges through the
   * mutators — raw `git cherry-pick` / `git revert` are never invoked,
   * so no markers and no in-progress state can come out of it. A
   * commit with other than one parent refuses `unsupported-commit`; a
   * document both sides changed refuses `conflicts` with nothing
   * written; a change the branch already holds answers `empty`.
   *
   * A `conflicts` refusal carries the files to answer (`resolve`). The
   * same call with `resolution` — an answer per file and the token it
   * was given — applies the commit with those documents as answered. A
   * token that no longer names the branch's documents refuses
   * `conflicts` again, with the files as they stand now.
   *
   * The commit records the files its change wrote and no other.
   * Uncommitted work in one of THOSE files has to be committed first:
   * the call refuses `local-changes` before anything is written,
   * naming the files, and goes on when it is sent again with
   * `commitLocal` — the message for that commit. A host that commits
   * automatically does not ask.
   */
  'oh.workspaceTree.applyCommit': {
    req: {
      workspaceId: string;
      sha: string;
      mode: 'pick' | 'revert';
      resolution?: WorkspaceTreeApplyCommitResolutionWire;
      commitLocal?: { message: string };
    };
    res: WorkspaceTreeApplyCommitWire;
  };
  /**
   * Workspace history timeline (the git-sync plan §9, Phase 7): recent
   * commits with their changed paths — `git log` as the canonical
   * audit trail (the data-plane topologies design §7.1). Read-only; an unborn
   * HEAD answers an empty list.
   */
  'oh.workspaceTree.log': {
    req: {
      workspaceId: string;
      limit?: number;
      /** Scope the walk to a branch/tag from `listRefs` — a validated
       *  ref NAME, never a revision expression; unknown names refuse. */
      ref?: string;
      /** Scope the walk to SEVERAL refs from `listRefs`, walked together
       *  — the union of their histories; `HEAD` is a possible member
       *  (the checked-out commit beside them). In place of `ref`: both,
       *  or an empty list, refuse `invalid-filter`; a name the tree does
       *  not list refuses `unknown-ref`, naming it. */
      refs?: string[];
      /** Author filter (`User:` chip) — a plain string matched literally
       *  and case-insensitively against author name/email; the host
       *  escapes it before git's regex machinery. */
      author?: string;
      /** SEVERAL authors, any of whom matches (the `User:` chip holding
       *  a list) — in place of `author`; both, or an empty list, refuse
       *  `invalid-filter` (additive). */
      authors?: string[];
      /** `User: me` — resolved HOST-SIDE to the identity the commit
       *  pass runs under; mutually exclusive with `author` and `authors`. */
      authorMe?: boolean;
      /** Date window (`Date:` chip) — strict ISO-8601 date or date-time
       *  strings; anything else refuses `invalid-filter`. */
      since?: string;
      until?: string;
      /** Path scope (`Paths:` chip) — validated tree paths, composed
       *  host-side after `--`. */
      paths?: string[];
      /** Graph Options riders — flags composed host-side. */
      noMerges?: boolean;
      firstParent?: boolean;
      topoOrder?: boolean;
      /** Walk every ref (branches + tags + remotes + HEAD) instead of
       *  one scope — the IDE log's unfiltered view; mutually exclusive
       *  with `ref` and `refs`, refused `invalid-filter`. */
      allRefs?: boolean;
    };
    res: WorkspaceTreeLogWire;
  };
  /**
   * A stretch of the log's rows — the WHOLE history a scope reaches is
   * listed host-side, and a view asks for the rows it shows: each
   * commit with its graph cell, where its joins and its child sit, and
   * the linear run it belongs to. A commit comes WITHOUT its changed
   * paths unless `files` asks for them: a list is drawn from its rows
   * under a moving scrollbar, and the paths are a diff a commit — they
   * are what a selection reads. What is asked (the scope,
   * the order, the sifts, the text, the folded runs) NAMES the list: there is
   * nothing to open or close, and two tabs that ask the same read one
   * list. `list` in the answer changes when the history was read anew —
   * rows held under another are dropped (`workspaceTreeLogHistory`
   * says when to ask again). A newer call under the same `key` ends
   * the older one (`superseded`). A host that predates the verb answers
   * it as not implemented (additive).
   */
  'oh.workspaceTree.logRows': {
    req: WorkspaceTreeLogAskWire & {
      /** The first row asked for. */
      from: number;
      /** How many rows — at most 400. */
      count: number;
      /** Each commit with its changed paths. */
      files?: boolean;
    };
    res: WorkspaceTreeLogRowsWire;
  };
  /**
   * Where a commit sits in the list an ask names — by its full hash,
   * the start of one, or a ref's name (`HEAD` for the checked-out
   * commit). `not-found`: the history holds no such commit;
   * `not-listed`: it does, and this list leaves it out.
   */
  'oh.workspaceTree.locateLogRow': {
    req: WorkspaceTreeLogAskWire & { target: string };
    res: WorkspaceTreeLocateLogRowWire;
  };
  /**
   * The log view's ref tree (§9, Phase 7 slice 2): local branches,
   * remote-tracking refs (as of the last background fetch — the panel
   * never touches the network), and tags. Pure read; `current` names
   * the checked-out branch for the ★ marker.
   */
  'oh.workspaceTree.listRefs': {
    req: { workspaceId: string };
    res: WorkspaceTreeRefsWire;
  };
  /**
   * The Commit tool window's changes rows (working tree vs HEAD,
   * porcelain): tracked changes, unversioned (`??`) files, and — when
   * `includeIgnored` — gitignored ones (read-only rows; `git add`
   * respects `.gitignore`, so they can never be committed). Pure read;
   * the window refetches on status frames.
   */
  'oh.workspaceTree.changes': {
    req: { workspaceId: string; includeIgnored?: boolean };
    res: WorkspaceTreeChangesWire;
  };
  /**
   * One file's HEAD-vs-WORKING-TREE diff — the Commit window's
   * double-click feed. Old side HEAD's blob (null when new/unversioned
   * or HEAD unborn), new side the on-disk bytes (null when deleted).
   * Same caps and typed flags as `fileDiff`.
   */
  'oh.workspaceTree.workingFileDiff': {
    req: { workspaceId: string; path: string };
    res: WorkspaceTreeFileDiffWire;
  };
  /**
   * The Commit window's user commit: the checked paths ride the same
   * throwaway temp-index pass as engine commits (the user's real index
   * is never read or written), hooks and signing run as configured.
   * `amend` is the USER-surface carve-out of the never-amend law —
   * refused typed on an unborn HEAD, a merge commit, or a HEAD already
   * reachable from its upstream (`amend-pushed`: amending published
   * history would need a force-push the engine never performs).
   * `signOff` adds the `Signed-off-by` trailer; `bypassHooks` is the
   * per-commit "Run Git hooks" inverse, seeded from the binding
   * setting and never written back. An empty `paths` array is only
   * meaningful with `amend` (message-only amend). `contents` is the
   * commit of PART of a file: for a path among `paths` the commit
   * records the text given, as git would store it at that path, in
   * place of the file on disk — which is not written, and keeps the
   * rest as a change. A text over the diff's size cap, or for a path
   * that is not among `paths`, refuses `invalid-paths`.
   */
  'oh.workspaceTree.userCommit': {
    req: {
      workspaceId: string;
      message: string;
      paths: string[];
      contents?: Array<{ path: string; text: string }>;
      amend?: boolean;
      signOff?: boolean;
      bypassHooks?: boolean;
    };
    res: WorkspaceTreeUserCommitWire;
  };
  /**
   * The Commit window's Add to .gitignore ▸ verbs: append the path's
   * root-anchored entry (`/<path>`) to the repo-root `.gitignore`
   * (shared, shows up as a change row itself) or to
   * `.git/info/exclude` (local-only, invisible to the tree). `added:
   * false` means the target already carried the entry — never a
   * duplicate line. A status frame follows, so the window refetches
   * and the row leaves Unversioned Files on its own.
   */
  'oh.workspaceTree.ignorePath': {
    req: { workspaceId: string; path: string; target: 'gitignore' | 'exclude' };
    res: WorkspaceTreeIgnoreWire;
  };
  /**
   * Stop Ignoring — the inverse of `ignorePath`: delete the path's
   * exact anchored entry from the target ignore file. Only exact
   * single-file entries are ever removed (the surface gates on the
   * row's `ignoreSource.removable`); `removed: false` means the entry
   * was not there. A status frame follows.
   */
  'oh.workspaceTree.unignorePath': {
    req: { workspaceId: string; path: string; target: 'gitignore' | 'exclude' };
    res: WorkspaceTreeUnignoreWire;
  };
  /**
   * The Commit window's Add to VCS verb over unversioned rows: the
   * paths become tracked as intent-to-add (`git add -N`) — the rows
   * move from Unversioned Files to Changes as added, no content is
   * staged, and the cadence keeps running (the user-index probe
   * ignores intent-to-add entries). A status frame follows.
   */
  'oh.workspaceTree.addToVcs': {
    req: { workspaceId: string; paths: string[] };
    res: WorkspaceTreeAddToVcsWire;
  };
  /**
   * The Commit window's Rollback Changes: each path's working change is
   * given up for what HEAD holds — a changed or deleted file is restored,
   * an added one leaves the index (and is deleted from disk with
   * `deleteAdded`), a renamed one returns under its old name; a path with
   * no change is left alone. The engine follows the files. Irreversible.
   * A status frame follows.
   */
  'oh.workspaceTree.rollbackPaths': {
    req: { workspaceId: string; paths: string[]; deleteAdded?: boolean };
    res: WorkspaceTreeRollbackPathsWire;
  };
  /**
   * A diff's Revert of one change: `text` is put in the
   * place of the working file at `path` if the file still reads as `was`,
   * the text the diff showed — else nothing is written and the answer is
   * `changed`. The file keeps its mode; the engine follows it. Neither
   * text is larger than a diff shows.
   */
  'oh.workspaceTree.replaceFileText': {
    req: { workspaceId: string; path: string; was: string; text: string };
    res: WorkspaceTreeReplaceFileTextWire;
  };
  /**
   * The Commit window's Delete… verb: remove the files from disk. A
   * tracked file then reads as deleted until committed; an unversioned
   * one is simply gone. Files only — a directory row hands in its
   * files. A status frame follows.
   */
  'oh.workspaceTree.deletePaths': {
    req: { workspaceId: string; paths: string[] };
    res: WorkspaceTreeDeletePathsWire;
  };
  /** The Git Remotes dialog's list: every configured remote with its fetch url and any separate push url. Pure read. */
  'oh.workspaceTree.listRemotes': {
    req: { workspaceId: string };
    res: WorkspaceTreeRemotesWire;
  };
  /**
   * Define Remote's check before a remote is written: whether a
   * repository answers at `url` (`git ls-remote`). Pure read — nothing
   * is written here or at the remote.
   */
  'oh.workspaceTree.checkRemoteUrl': {
    req: { workspaceId: string; url: string };
    res: WorkspaceTreeRemoteCheckWire;
  };
  /** Git Remotes ▸ Add: `git remote add <name> <url>`. A status frame follows. */
  'oh.workspaceTree.addRemote': {
    req: { workspaceId: string; name: string; url: string };
    res: WorkspaceTreeRemoteOpWire;
  };
  /**
   * Git Remotes ▸ Edit: rename the remote (`newName`) and/or set its
   * fetch url (`url`) — the rename lands first so the url rides the new
   * name; an absent field is left as it is. A status frame follows.
   */
  'oh.workspaceTree.updateRemote': {
    req: { workspaceId: string; name: string; newName?: string; url?: string };
    res: WorkspaceTreeRemoteOpWire;
  };
  /** Git Remotes ▸ Remove: `git remote remove <name>` — its remote-tracking refs go with it. A status frame follows. */
  'oh.workspaceTree.removeRemote': {
    req: { workspaceId: string; name: string };
    res: WorkspaceTreeRemoteOpWire;
  };
  /**
   * Jump to Source: the workspace entity a tree path belongs to — the
   * manifest itself or a sibling in an entity's directory — read from
   * the working tree so the surface can open its editor. The user's
   * own files (README, scripts) answer `not-an-entity`.
   */
  'oh.workspaceTree.entityAtPath': {
    req: { workspaceId: string; path: string };
    res: WorkspaceTreeEntityAtPathWire;
  };
  /**
   * The entities a commit's files belonged to, named from the commit's
   * own manifests — or, for a path the commit removes, its first
   * parent's — each with the collection and folders above it. What
   * names a changed file when the workspace no longer holds its entity.
   * Paths that belong to none are left out of the answer.
   */
  'oh.workspaceTree.entitiesAtCommit': {
    req: { workspaceId: string; sha: string; paths: string[] };
    res: WorkspaceTreeEntitiesAtCommitWire;
  };
  /**
   * One path's timeline (`--follow`, renames included) — the blame
   * answer: the newest entry is "who last touched this". Entries carry
   * no file lists (the diff isn't asked for).
   */
  'oh.workspaceTree.fileLog': {
    req: { workspaceId: string; path: string; limit?: number };
    res: WorkspaceTreeLogWire;
  };
  /**
   * One file's change in one commit (§9, Phase 7 slice 3): the old and
   * new blob contents as a pair — the Monaco diff pane's feed. `sha`
   * must be a full commit hash from `log`'s answer (never a revision
   * expression); the old side is the first parent's blob, or `base`'s
   * blob when that full commit hash rides along (the Push window's
   * range read: everything the push carries for one path). Binary
   * files and blobs over the size cap answer typed flags with no
   * contents.
   */
  'oh.workspaceTree.fileDiff': {
    req: { workspaceId: string; sha: string; path: string; base?: string };
    res: WorkspaceTreeFileDiffWire;
  };
  /**
   * A commit's change against EACH of its parents (first parent first,
   * each with its subject) and — for a merge — the files that differ
   * from every parent. What lists a merge's files: `log` entries carry
   * none for a merge. A pure read; `sha` is a FULL commit hash.
   */
  'oh.workspaceTree.commitParentChanges': {
    req: { workspaceId: string; sha: string };
    res: WorkspaceTreeCommitParentChangesWire;
  };
  /**
   * The log's GPG Signature column: which of `shas` (FULL commit
   * hashes, a log window's worth) carry a signature, and what git makes
   * of each. A pure read, apart from `log` because git's check is slow —
   * it looks a key up per signed commit; unsigned commits cost nothing
   * and are not listed.
   */
  'oh.workspaceTree.commitSignatures': {
    req: { workspaceId: string; shas: string[] };
    res: WorkspaceTreeCommitSignaturesWire;
  };
  /**
   * Every file of the checked-out commit's tree, by path — what the
   * log's Paths › Select in Tree… lists. A pure read, bounded
   * (`truncated` past the bound); an unborn HEAD answers none.
   */
  'oh.workspaceTree.treeFiles': {
    req: { workspaceId: string };
    res: WorkspaceTreeTreeFilesWire;
  };
  /**
   * The log's Create Patch…: the commits `shas` (FULL commit hashes,
   * in apply order — oldest first) as ONE mailbox-format patch text.
   * A pure read: the host writes nothing, the surface saves or copies
   * the text. A selection with nothing to write (a merge alone)
   * answers `empty`; a text over the size cap answers `too-large`.
   */
  'oh.workspaceTree.commitPatch': {
    req: { workspaceId: string; shas: string[] };
    res: WorkspaceTreeCommitPatchWire;
  };
  /**
   * The Console tab's read-only feed (§9): audit rows of every
   * state-changing git command the engine ran in this binding's repo,
   * oldest first. Host-side capped ring; reads never appear (the §7
   * audit law) and the engine never takes commands FROM this surface.
   */
  'oh.workspaceTree.gitConsole': {
    req: { workspaceId: string };
    res: WorkspaceTreeGitConsoleWire;
  };
  /**
   * Focus left the app (every window blurred) — the `on-blur` cadence
   * trigger. Fired by the host shell (desktop main observes its own
   * windows); bindings on other cadences ignore it.
   */
  'oh.workspaceTree.appBlur': {
    req: Record<string, never>;
    res: { ok: boolean };
  };
  /**
   * Focus returned to the app — throttled background-fetch trigger so
   * the ahead/behind affordance is fresh when the user looks (§3.2:
   * fetch is always on and non-mutating; pull stays explicit).
   */
  'oh.workspaceTree.appFocus': {
    req: Record<string, never>;
    res: { ok: boolean };
  };
}

export type WorkspaceTreeCommitCadence = 'off' | 'auto' | 'on-blur' | 'every-5m' | 'every-15m' | 'every-30m';

/**
 * Why a folder is not one the caller may bind a workspace to on this
 * host. Where a workspace's folder may stand is the host's word, and
 * only its operator chooses freely: anyone else binds beneath the one
 * folder the host declares (`outside-root` names it), and binds none
 * where the host declares no such folder (`no-root`). For every caller,
 * two bound folders never hold one another (`overlaps-binding`), and no
 * bound folder stands inside git's directory or the sidecar
 * (`reserved-name`).
 */
export type WorkspaceTreeFolderRefusalWire =
  | { why: 'outside-root'; root: string }
  | { why: 'no-root' | 'overlaps-binding' | 'reserved-name' };

export type WorkspaceTreeAdoptWire =
  | { ok: true; workspaceId: string; name: string; sweep: WorkspaceTreeSweepSummary | null }
  | { ok: false; reason: 'not-a-workspace' }
  | { ok: false; reason: 'folder-refused'; folder: WorkspaceTreeFolderRefusalWire }
  | { ok: false; reason: 'locked'; holder: { pid: number; hostId: string; acquiredAt: string } }
  | { ok: false; reason: 'uuid-collision'; treeWorkspaceUid: string }
  | { ok: false; reason: 'invalid-manifest'; message: string }
  | { ok: false; reason: 'create-failed' | 'bind-failed'; detail: string };

export type WorkspaceTreeCommitWire =
  | { ok: true; committed: boolean; sha?: string }
  | {
      ok: false;
      reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'stage-failed' | 'index-locked' | 'commit-failed';
      /** stderr/stdout of the failing git invocation — hook output lands here (§3.3). */
      detail?: string;
    };

/**
 * Why an integration found no merge base and treated EVERY foreign
 * file as changed (the git-sync plan §3.4): the histories share no
 * commit, or the clone is shallow and the common history sits behind
 * its boundary. Absent from a result that found a base.
 */
export type WorkspaceTreeHistoryNoteWire = 'unrelated' | 'shallow';

export type WorkspaceTreePullWire =
  | { ok: true; upToDate: true }
  | {
      ok: true;
      upToDate: false;
      sha: string;
      applied: number;
      history?: WorkspaceTreeHistoryNoteWire;
      /**
       * Tracked files outside the workspace documents that BOTH sides
       * changed: the local file stood and the foreign change to it was
       * not taken (never a textual merge). Absent when there were none.
       */
      keptLocal?: string[];
      /**
       * Files of the pull that held uncommitted work: that work was
       * committed first, under its own commit. Uncommitted work in any
       * other file is left as it was.
       */
      committedLocal?: string[];
      /** Parts of the foreign change that were not taken — the branch's side stands there. */
      skipped?: WorkspaceTreeApplyCommitSkipWire[];
    }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'op-in-progress'
        | 'no-upstream'
        | 'fetch-failed'
        | 'force-push'
        | 'foreign-invalid'
        | 'identity-mismatch'
        | 'local-changes'
        | 'conflicts'
        | 'resolution-invalid'
        | 'index-locked'
        | 'commit-failed';
      /** stderr of the failing git invocation / the offending marker or uid. `resolution-invalid`: why the answer was not taken. */
      detail?: string;
      /** `local-changes`: the files the pull would write that hold uncommitted work. */
      localChanges?: string[];
      /** `local-changes`: the message offered for the commit of that work. */
      suggestedMessage?: string;
      /** `conflicts`: the documents both sides changed, by their path in the foreign history, then the user's own files. */
      conflicts?: string[];
      /** `conflicts`: the files to answer — absent when their texts are too large to send. */
      resolve?: WorkspaceTreeApplyCommitResolveWire;
      /** `conflicts`: the files' texts are too large to send — the conflict cannot be answered here. */
      tooLarge?: true;
      /** `resolution-invalid`: the answered file that could not be taken. */
      file?: string;
    };

/**
 * Which tags a push sends with the branch: `all` every tag of the repo,
 * `branch` every tag on the pushed branch's own history — lightweight
 * and annotated alike.
 */
export type WorkspaceTreePushTagsScopeWire = 'all' | 'branch';

/** What became of the tags a push was asked to send. */
export interface WorkspaceTreePushedTagsWire {
  /** The tags the remote took. */
  sent: string[];
  /** The tags the remote holds at another object — never forced. */
  exists: string[];
  /** The tags could not be sent, or some were refused another way: git's own words. */
  failed?: string;
}

export type WorkspaceTreePushWire =
  | {
      ok: true;
      pushed: boolean;
      remoteSha: string;
      /** Present when the push asked for tags. */
      tags?: WorkspaceTreePushedTagsWire;
    }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'no-upstream'
        | 'force-push'
        | 'rejected'
        | 'no-permission'
        | 'push-failed';
      /** stderr of the failing git invocation — the honest §8.2 surface. */
      detail?: string;
    };

export type WorkspaceTreeForcePushResolveWire =
  | {
      ok: true;
      sha: string;
      rescueBranch: string | null;
      /** Files of the resolution that held uncommitted work: that work was committed first, on the pre-resolution head. */
      committedLocal?: string[];
    }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'op-in-progress'
        | 'no-upstream'
        | 'fetch-failed'
        | 'not-rewritten'
        | 'foreign-invalid'
        | 'identity-mismatch'
        | 'ref-update-failed'
        | 'index-locked'
        | 'commit-failed';
      detail?: string;
    };

export type WorkspaceTreeSwitchBranchWire =
  | { ok: true; branch: string; switched: boolean }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'op-in-progress'
        | 'unknown-branch'
        | 'dirty'
        | 'commit-failed'
        | 'stash-failed'
        | 'checkout-failed';
      detail?: string;
      /** Porcelain count when `reason` is `dirty` — the §6.2 prompt's feed. */
      dirtyFiles?: number;
    };

export type WorkspaceTreeCreateBranchWire =
  | { ok: true; branch: string; checkedOut: boolean }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'unknown-ref'
        | 'exists'
        | 'current-branch'
        | 'create-failed';
      detail?: string;
    };

export type WorkspaceTreeCreateTagWire =
  | { ok: true; name: string; sha: string }
  | {
      ok: false;
      reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'unknown-ref' | 'exists' | 'create-failed';
      detail?: string;
    };

export type WorkspaceTreeDeleteTagWire =
  | { ok: true; name: string; sha: string }
  | {
      ok: false;
      reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'unknown-tag' | 'delete-failed';
      detail?: string;
    };

export type WorkspaceTreePushTagWire =
  | { ok: true; name: string; remote: string; pushed: boolean }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'unknown-tag'
        | 'no-remote'
        | 'several-remotes'
        | 'exists'
        | 'push-failed';
      detail?: string;
    };

export type WorkspaceTreeDeleteBranchWire =
  | { ok: true; branch: string; sha: string }
  | {
      ok: false;
      reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'unknown-branch' | 'current-branch' | 'delete-failed';
      detail?: string;
    };

export type WorkspaceTreeUpdateBranchWire =
  | { ok: true; branch: string }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'unknown-branch'
        | 'current-branch'
        | 'no-upstream'
        | 'update-failed';
      detail?: string;
    };

export type WorkspaceTreeFetchWire =
  | { ok: true }
  | {
      ok: false;
      reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'no-remote' | 'fetch-failed';
      detail?: string;
    };

/** The Compare-with-Current answer — both exclusive sides, `log`-shaped entries. */
export type WorkspaceTreeCompareRefsWire =
  | {
      ok: true;
      current: string;
      ref: string;
      onlyInCurrent: WorkspaceTreeLogEntryWire[];
      onlyInRef: WorkspaceTreeLogEntryWire[];
    }
  | {
      ok: false;
      reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'detached-head' | 'unknown-ref' | 'compare-failed';
      detail?: string;
    };

/** One part of a picked or reverted change that was not taken. */
export interface WorkspaceTreeApplyCommitSkipWire {
  uid: string;
  /** The document's path in the commit. */
  path: string;
  /**
   * `missing` — the change edits an entity the branch no longer has;
   * `parent-missing` — it creates or moves one under a container the
   * branch does not have; `not-empty` — it deletes a container the
   * branch still keeps something in; `conflict-unshown` — both sides
   * changed the document where none of its files shows it, and the
   * branch's stands.
   */
  reason: 'missing' | 'parent-missing' | 'not-empty' | 'conflict-unshown';
}

/**
 * One file of a document a picked change and the branch both changed,
 * serialized the same way on every side — or one of the user's own
 * text files both changed, as each side holds it (the branch's side is
 * the working tree). A side that has no such file leaves its text
 * absent — `theirs` absent means the change removes it.
 */
export interface WorkspaceTreeApplyCommitConflictFileWire {
  /** The file's path on the branch. */
  path: string;
  /** The file where the change starts. */
  base?: string;
  /** The file where the change ends. */
  theirs?: string;
  /** The file as the branch holds it. */
  mine?: string;
}

/** What a `conflicts` refusal offers to be answered. */
export interface WorkspaceTreeApplyCommitResolveWire {
  /** Names exactly this reading of the files; handed back with the answers. */
  token: string;
  files: WorkspaceTreeApplyCommitConflictFileWire[];
}

/**
 * The answers to a `conflicts` refusal, with the token they were made
 * against. Either one per file — content that is empty, or whitespace
 * alone, means the file is gone — or one side for all of them: every
 * value both sides changed takes the incoming change's (`theirs`) or
 * stays as the branch holds it (`mine`), what only one side changed
 * stands on both, and one of the user's own files takes that side whole.
 */
export type WorkspaceTreeApplyCommitResolutionWire =
  | { token: string; files: { path: string; content: string }[] }
  | { token: string; side: 'theirs' | 'mine' };

export type WorkspaceTreeApplyCommitWire =
  | {
      ok: true;
      /** The new commit. */
      sha: string;
      skipped?: WorkspaceTreeApplyCommitSkipWire[];
      /** Own files both sides changed: the local file stood (see {@link WorkspaceTreeMergeBranchWire}). */
      keptLocal?: string[];
      /**
       * Files the commit's change wrote that held uncommitted work: that
       * work was committed first, under its own commit. Uncommitted work
       * in any other file is left as it was.
       */
      committedLocal?: string[];
    }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'op-in-progress'
        | 'unknown-commit'
        | 'unsupported-commit'
        | 'foreign-invalid'
        | 'identity-mismatch'
        | 'local-changes'
        | 'conflicts'
        | 'resolution-invalid'
        | 'empty'
        | 'index-locked'
        | 'commit-failed';
      /** `unsupported-commit`: `merge` or `root`. `resolution-invalid`: why the answer was not taken. */
      detail?: string;
      /** `local-changes`: the files the change would write that hold uncommitted work. */
      localChanges?: string[];
      /** `local-changes`: the message offered for the commit of that work. */
      suggestedMessage?: string;
      /** `conflicts`: the documents both sides changed, by their path in the commit, then the user's own files. */
      conflicts?: string[];
      /** `conflicts`: the files to answer — absent when there are too many bytes to send. */
      resolve?: WorkspaceTreeApplyCommitResolveWire;
      /** `conflicts`: the files' texts are too large to send — the conflict cannot be answered here. */
      tooLarge?: true;
      /** `resolution-invalid`: the answered file that could not be taken. */
      file?: string;
      skipped?: WorkspaceTreeApplyCommitSkipWire[];
      keptLocal?: string[];
    };

export type WorkspaceTreeMergeBranchWire =
  | { ok: true; upToDate: true }
  | {
      ok: true;
      upToDate: false;
      sha: string;
      applied: number;
      history?: WorkspaceTreeHistoryNoteWire;
      /**
       * Tracked files outside the workspace documents that BOTH sides
       * changed: the local file stood and the foreign change to it was
       * not taken (never a textual merge). Absent when there were none.
       */
      keptLocal?: string[];
      /**
       * Files of the merge that held uncommitted work: that work was
       * committed first, under its own commit. Uncommitted work in any
       * other file is left as it was.
       */
      committedLocal?: string[];
      /** Parts of the merged branch's change that were not taken — the current branch's side stands there. */
      skipped?: WorkspaceTreeApplyCommitSkipWire[];
    }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'op-in-progress'
        | 'unknown-ref'
        | 'self-merge'
        | 'detached-head'
        | 'foreign-invalid'
        | 'identity-mismatch'
        | 'local-changes'
        | 'conflicts'
        | 'resolution-invalid'
        | 'index-locked'
        | 'commit-failed';
      detail?: string;
      /** `local-changes`: the files the merge would write that hold uncommitted work. */
      localChanges?: string[];
      /** `local-changes`: the message offered for the commit of that work. */
      suggestedMessage?: string;
      /** `conflicts`: the documents both branches changed, by their path in the merged branch, then the user's own files. */
      conflicts?: string[];
      /** `conflicts`: the files to answer — absent when their texts are too large to send. */
      resolve?: WorkspaceTreeApplyCommitResolveWire;
      /** `conflicts`: the files' texts are too large to send — the conflict cannot be answered here. */
      tooLarge?: true;
      /** `resolution-invalid`: the answered file that could not be taken. */
      file?: string;
    };

/** One changed path in a history entry; rename/copy records report the new path. */
export interface WorkspaceTreeLogFileWire {
  /** Porcelain status letter (`A`/`M`/`D`/`T`/`R`/`C`). */
  status: string;
  path: string;
}

/** One commit in the §9 history view. */
export interface WorkspaceTreeLogEntryWire {
  sha: string;
  /** Parent shas in `%P` order (first parent first) — the log graph's edge
   *  feed; two or more mark a merge commit, none the root. */
  parents: string[];
  authorName: string;
  authorEmail: string;
  /** Author date, strict ISO-8601. */
  authoredAt: string;
  subject: string;
  /** `Co-Authored-By:` trailer values (`Name <email>`) — §23.6 attribution. */
  coAuthors: string[];
  /** Changed paths; empty on path-scoped (`fileLog`) entries. */
  files: WorkspaceTreeLogFileWire[];
  /** Reachable from HEAD — the log view's current-branch band (additive).
   *  Present on `log` entries; absent on `fileLog` and range entries. */
  onHead?: boolean;
}

export type WorkspaceTreeLogWire =
  | { ok: true; entries: WorkspaceTreeLogEntryWire[] }
  | {
      ok: false;
      reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'unknown-ref' | 'invalid-filter' | 'log-failed';
      detail?: string;
      /** `unknown-ref`: the scope's members the tree does not list (additive). */
      unknownRefs?: string[];
    };

/**
 * What a log asks to be listed — the list's name. The scope and the
 * row filters read as `log`'s; with neither `refs` nor `allRefs` the
 * checked-out commit's history is listed.
 */
export interface WorkspaceTreeLogAskWire {
  workspaceId: string;
  /** The surface that asks (a log tab) — its newer call ends its older one. */
  key?: string;
  refs?: string[];
  allRefs?: boolean;
  author?: string;
  authors?: string[];
  authorMe?: boolean;
  since?: string;
  until?: string;
  paths?: string[];
  /**
   * The text field: EVERY commit of the history that matches it — by
   * its subject, its author's name or its hash — is listed, and no
   * other. A bounded plain string; anything else, or a pattern that
   * does not compile, refuses `invalid-filter`.
   */
  text?: string;
  /** `text` is a pattern — it runs under a deadline (`search-timeout`). */
  regex?: boolean;
  matchCase?: boolean;
  /** Sort › Topologically, in place of the date order. */
  topoOrder?: boolean;
  noMerges?: boolean;
  firstParent?: boolean;
  /** Every linear run is folded — and `folds` names the ones opened again. */
  foldAll?: boolean;
  /** The folded runs (the opened ones under `foldAll`), each by the full hash of the first commit it hides. */
  folds?: string[];
  /**
   * The person asked for the log to be read again (Refresh): the host
   * looks at where the refs and the checked-out commit point before it
   * answers, as it does by itself after anything it moved.
   */
  refresh?: boolean;
}

/** One graph edge inside a row's cell, in lane coordinates. */
export interface WorkspaceTreeLogEdgeWire {
  from: number;
  to: number;
  /** A palette number. */
  color: number;
  /** Which half of the row the edge spans: `top` converges into the dot, `bottom` forks out of it, `pass` crosses the row. */
  span: 'top' | 'bottom' | 'pass';
  /** The row of the newer commit the edge descends from; -1 on a lane no commit opened. */
  child: number;
  /** The row of the older commit the edge reaches — at or past the list's `total` when it leaves the list. */
  parent: number;
  /** The edge passes over hidden commits — drawn as stubs, not a line. */
  collapsed: boolean;
  /** The linear run the edge is part of; absent where it is part of none. */
  run?: number;
}

/** One row's graph cell. */
export interface WorkspaceTreeLogCellWire {
  /** The commit dot's lane. */
  lane: number;
  /** A palette number. */
  color: number;
  /** Lanes occupied while the row renders. */
  laneCount: number;
  edges: WorkspaceTreeLogEdgeWire[];
}

/** A log row's commit, as `log` lists one — `onHead` included; `files` only where the read asked for them. */
export type WorkspaceTreeLogRowEntryWire = Omit<WorkspaceTreeLogEntryWire, 'files'> & {
  files?: WorkspaceTreeLogFileWire[];
};

/** One row of the log. */
export interface WorkspaceTreeLogRowWire {
  entry: WorkspaceTreeLogRowEntryWire;
  cell: WorkspaceTreeLogCellWire;
  /** The rows its joins lead to, the first parent's first — at or past the list's `total` when one leaves the list. */
  parents: number[];
  /** The nearest row above that is joined to it; -1 for none. */
  child: number;
  /** The linear run a pointer over the row lights and a press on its dot folds; absent where there is none. */
  run?: number;
}

/** A linear run some row or edge of the answer names. */
export interface WorkspaceTreeLogRunWire {
  run: number;
  /** The full hash of the first commit the run hides when folded — what `folds` names it by. */
  first: string;
  /** The row above its stretch and the row under it. */
  top: number;
  bottom: number;
  /** How many commits its stretch hides when folded. */
  hidden: number;
  folded: boolean;
}

type WorkspaceTreeLogListRefusalWire = {
  ok: false;
  /**
   * `log-timeout`: the history, its texts, or the walk that names a
   * filter's commits, ran out of time. `search-timeout`: the ask's
   * pattern ran past its deadline. `superseded`: a newer call took this
   * one's place.
   */
  reason:
    | 'not-bound'
    | 'git-unavailable'
    | 'not-a-repo'
    | 'unknown-ref'
    | 'invalid-filter'
    | 'log-failed'
    | 'log-timeout'
    | 'search-timeout'
    | 'superseded';
  detail?: string;
  /** `unknown-ref`: the scope's members the history does not hold. */
  unknownRefs?: string[];
};

export type WorkspaceTreeLogRowsWire =
  | {
      ok: true;
      /** Names the list the rows are of — another id means the history was read anew. */
      list: string;
      /** How many rows the list holds. */
      total: number;
      /** The most lanes any row of the list occupies. */
      widest: number;
      /** The rows asked for — fewer where the list ends. */
      rows: WorkspaceTreeLogRowWire[];
      /** The runs those rows and their edges name. */
      runs: WorkspaceTreeLogRunWire[];
    }
  | WorkspaceTreeLogListRefusalWire;

export type WorkspaceTreeLocateLogRowWire =
  | { ok: true; list: string; row: number }
  | WorkspaceTreeLogListRefusalWire
  | { ok: false; reason: 'not-found' | 'not-listed' };

export type WorkspaceTreeEntityKindWire =
  | 'rule'
  | 'request'
  | 'grpc'
  | 'websocket'
  | 'mqtt'
  | 'graphql'
  | 'template'
  | 'spec'
  | 'mock'
  | 'workflow'
  | 'live-variable'
  | 'collection'
  | 'folder'
  | 'environment'
  | 'workspace-variables'
  | 'vault'
  | 'spec-rules';

/** The entity a tree path belongs to — what Jump to Source opens. */
export interface WorkspaceTreeEntityRefWire {
  kind: WorkspaceTreeEntityKindWire;
  /** The collection tree of a collection or folder; null elsewhere. */
  tree: 'rules' | 'requests' | 'templates' | null;
  uid: string;
  name: string;
  /** An HTTP request's method. */
  method?: string;
}

export type WorkspaceTreeEntityAtPathWire =
  | { ok: true; entity: WorkspaceTreeEntityRefWire }
  | { ok: false; reason: 'not-bound' | 'unknown-path' | 'not-an-entity' | 'read-failed'; detail?: string };

/** One file of a commit with the entity it belonged to there. */
export interface WorkspaceTreeCommitEntityWire {
  path: string;
  entity: WorkspaceTreeEntityRefWire;
  /** The collection and the folders that held the entity, outermost first. */
  containers: WorkspaceTreeEntityRefWire[];
}

export type WorkspaceTreeEntitiesAtCommitWire =
  | { ok: true; entities: WorkspaceTreeCommitEntityWire[] }
  | { ok: false; reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'unknown-commit' | 'unknown-path' };

/** One ref in the log view's tree (Phase 7 slice 2), grouped by namespace. */
export interface WorkspaceTreeRefWire {
  /** Short name (`main`, `origin/main`, `v1.0`). */
  name: string;
  kind: 'local' | 'remote' | 'tag';
  /** Commit sha (annotated tags report the peeled commit). */
  sha: string;
}

export type WorkspaceTreeRefsWire =
  | { ok: true; refs: WorkspaceTreeRefWire[]; current: string | null }
  | { ok: false; reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'refs-failed'; detail?: string };

/** One configured remote — its fetch url and, when set apart, its push url. */
export interface WorkspaceTreeRemoteWire {
  name: string;
  url: string;
  pushUrl: string | null;
}

export type WorkspaceTreeRemotesWire =
  | { ok: true; remotes: WorkspaceTreeRemoteWire[] }
  | { ok: false; reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'list-failed'; detail?: string };

/**
 * A url's check: a repository answers there, or a typed refusal —
 * `invalid-url` from the host's own gate, `url-refused` for an address
 * that is not the caller's to name (anyone but the host's operator
 * names a network address: `https`, `http`, `ssh`, `git`), `unreachable`
 * with git's own words for why nothing answered.
 */
export type WorkspaceTreeRemoteCheckWire =
  | { ok: true }
  | {
      ok: false;
      reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'invalid-url' | 'url-refused' | 'unreachable';
      detail?: string;
    };

/**
 * One remote add / update / remove: it landed, or a typed refusal —
 * `invalid-name` / `invalid-url` from the host's own gates, `url-refused`
 * as on the check, `exists` / `unknown-remote` from the remote list,
 * `remote-failed` with git's stderr for the rest.
 */
export type WorkspaceTreeRemoteOpWire =
  | { ok: true }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'invalid-name'
        | 'invalid-url'
        | 'url-refused'
        | 'exists'
        | 'unknown-remote'
        | 'remote-failed';
      detail?: string;
    };

/** One state-changing git invocation in the Console tab's feed. */
export interface WorkspaceTreeGitConsoleRowWire {
  /** Host-global monotonic id — the ring appends in order, so a larger id is a later row. */
  seq: number;
  /** Invocation wall-clock, strict ISO-8601. */
  at: string;
  /** Git's global options before the subcommand — the host pins the repo (`--git-dir`, `--work-tree`) on every invocation. */
  options: readonly string[];
  /** The subcommand and its operands. */
  command: readonly string[];
  cwd: string;
  code: number;
  durationMs: number;
  /** Combined stdout+stderr, trimmed and capped host-side. */
  output: string;
}

export type WorkspaceTreeGitConsoleWire =
  | { ok: true; rows: WorkspaceTreeGitConsoleRowWire[] }
  | { ok: false; reason: 'not-bound' };

/** One file's old/new blob pair in one commit (Phase 7 slice 3) — the diff pane's feed. */
export interface WorkspaceTreeFileDiffPairWire {
  path: string;
  /** Old blob text; null when the commit added the file (or the blob is binary/over-cap). */
  oldContent: string | null;
  /** New blob text; null when the commit deleted the file (or the blob is binary/over-cap). */
  newContent: string | null;
  /** True when either side is binary — no text contents ride along. */
  binary: boolean;
  /** True when either side exceeds the size cap — no contents ride along. */
  tooLarge: boolean;
  /** Byte size per side; null on an absent side. */
  oldSize: number | null;
  newSize: number | null;
}

export type WorkspaceTreeFileDiffWire =
  | { ok: true; diff: WorkspaceTreeFileDiffPairWire }
  | {
      ok: false;
      reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'unknown-commit' | 'unknown-path' | 'diff-failed';
      detail?: string;
    };

/** One parent of a commit with what the commit holds differently from it. */
export interface WorkspaceTreeCommitParentWire {
  sha: string;
  subject: string;
  files: WorkspaceTreeLogFileWire[];
}

export type WorkspaceTreeCommitParentChangesWire =
  | {
      ok: true;
      /** One per parent, first parent first; none for the root commit. */
      parents: WorkspaceTreeCommitParentWire[];
      /** A merge's files that differ from every parent; empty for any other commit. */
      merged: WorkspaceTreeLogFileWire[];
    }
  | { ok: false; reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'unknown-commit' };

/**
 * One signed commit: `good` — git verified the signature; `unverified`
 * — it is signed and git could not vouch for it (an unknown or expired
 * key, nothing to check with, a signer the allowed list does not hold);
 * `bad` — the signature does not verify, or its key is revoked.
 */
export interface WorkspaceTreeCommitSignatureWire {
  sha: string;
  state: 'good' | 'unverified' | 'bad';
  /** Who signed, as git names them. */
  signer?: string;
  /** The key's id or fingerprint. */
  key?: string;
}

export type WorkspaceTreeCommitSignaturesWire =
  | {
      ok: true;
      /** The SIGNED commits among those asked about; a commit with no signature is absent. */
      signatures: WorkspaceTreeCommitSignatureWire[];
    }
  | { ok: false; reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'unknown-commit' };

export type WorkspaceTreeTreeFilesWire =
  | {
      ok: true;
      paths: string[];
      /** The tree holds more files than one answer lists. */
      truncated: boolean;
    }
  | { ok: false; reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'list-failed' };

export type WorkspaceTreeCommitPatchWire =
  | { ok: true; patch: string }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'unknown-commit'
        | 'empty'
        | 'too-large'
        | 'patch-failed';
      detail?: string;
    };

/**
 * Which ignore source matched one ignored row (`git check-ignore -v`):
 * the root `.gitignore`, `.git/info/exclude`, a nested `.gitignore`,
 * or the global excludesfile. `removable` gates Stop Ignoring — true
 * only when the match is an exact single-file entry in the root
 * `.gitignore` or `exclude` (a glob covering other files is never
 * offered for removal).
 */
export interface WorkspaceTreeIgnoreSourceWire {
  kind: 'gitignore' | 'exclude' | 'nested' | 'global';
  /** Ignore-file path as git reports it (repo-relative; absolute for the global excludesfile). */
  source: string;
  /** The matching pattern line, verbatim. */
  pattern: string;
  removable: boolean;
}

/** One row of the Commit tool window's changes tree — a porcelain entry. */
export interface WorkspaceTreeWorkingChangeWire {
  /** Repo-relative path where the file lives now. */
  path: string;
  /** Merged display letter (`A`/`M`/`D`/`T`/`R`/`C`; raw `?`/`!` on flag rows). */
  status: string;
  /** Porcelain `??` — the Unversioned Files group. */
  unversioned: boolean;
  /** Porcelain `!!` — present only when `includeIgnored` was asked; read-only rows. */
  ignored: boolean;
  /** Rename/copy origin (the old path) when the index carries one. */
  renamedFrom?: string;
  /** Ignored rows only: the attributing ignore source (best-effort — absent when unattributed). */
  ignoreSource?: WorkspaceTreeIgnoreSourceWire;
  /** The working-tree entry is a symbolic link (porcelain types only a tracked type change as `T`). */
  symlink?: boolean;
}

export type WorkspaceTreeChangesWire =
  | { ok: true; changes: WorkspaceTreeWorkingChangeWire[] }
  | { ok: false; reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'status-failed'; detail?: string };

export type WorkspaceTreeUserCommitWire =
  | { ok: true; committed: boolean; sha?: string }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'empty-message'
        | 'invalid-paths'
        | 'no-paths'
        | 'amend-unborn'
        | 'amend-merge'
        | 'amend-pushed'
        | 'stage-failed'
        | 'index-locked'
        | 'commit-failed';
      /** stderr/stdout of the failing git invocation — hook output lands here (§3.3). */
      detail?: string;
    };

export type WorkspaceTreeIgnoreWire =
  | { ok: true; added: boolean }
  | {
      ok: false;
      reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'unknown-path' | 'ignore-failed';
      detail?: string;
    };

export type WorkspaceTreeUnignoreWire =
  | { ok: true; removed: boolean }
  | {
      ok: false;
      reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'unknown-path' | 'ignore-failed';
      detail?: string;
    };

/** Add to VCS: every path is tracked as intent-to-add, or none is. */
export type WorkspaceTreeAddToVcsWire =
  | { ok: true }
  | {
      ok: false;
      reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'unknown-path' | 'add-failed';
      detail?: string;
    };

/** Rollback Changes: `rolledBack` counts the change rows put back as HEAD holds them. */
export type WorkspaceTreeRollbackPathsWire =
  | { ok: true; rolledBack: number }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'unknown-path'
        | 'op-in-progress'
        | 'index-locked'
        | 'rollback-failed';
      detail?: string;
    };

/** Replace a file's text: written, or — `changed` — the file no longer reads as the text it was to stand in for. */
export type WorkspaceTreeReplaceFileTextWire =
  | { ok: true }
  | {
      ok: false;
      reason:
        | 'not-bound'
        | 'git-unavailable'
        | 'not-a-repo'
        | 'unknown-path'
        | 'op-in-progress'
        | 'index-locked'
        | 'changed'
        | 'write-failed';
      detail?: string;
    };

/** Delete…: `deleted` counts the files removed before the first refusal, if any. */
export type WorkspaceTreeDeletePathsWire =
  | { ok: true; deleted: number }
  | { ok: false; reason: 'not-bound' | 'unknown-path' | 'delete-failed'; deleted: number; detail?: string };

/** A detected remote history rewrite (§16) — the trichotomy dialog's feed. */
export interface WorkspaceTreeForcePushStateWire {
  /** The rewritten remote head. */
  remoteSha: string;
  /** The last remote sha this engine integrated — no longer an ancestor. */
  lastSyncedSha: string;
}

export interface WorkspaceTreeGitStatusWire {
  bound: boolean;
  git: { available: true; version: string } | { available: false; reason: 'missing' | 'below-floor'; version?: string };
  repo: boolean;
  /** The checked-out branch (§6 — one active branch per binding); null when detached/unavailable. */
  branch: string | null;
  /** The commit HEAD resolves to; null when unborn/unavailable. With `branch` null it is the detached HEAD (§3.4). */
  headSha: string | null;
  /** Local branch names — rescue/fork branches appear here naturally. */
  branches: string[];
  /** Tag names — a minted or dropped tag moves the frame (the views refetch on frames). */
  tags: string[];
  /** `git status --porcelain` entry count — never an app ledger (§3.3); null when unreadable. */
  dirtyFiles: number | null;
  userIndexBusy: boolean;
  suggestedMessage: string;
  cadence: WorkspaceTreeCommitCadence;
  /** The explicit `--no-verify` setting (§3.3); false unless the user flipped it. */
  bypassHooks: boolean;
  /** Remote-tracking ref (`origin/main`); null when no upstream is configured. */
  upstream: string | null;
  /** Local commits the upstream lacks; null without an upstream. */
  ahead: number | null;
  /** Upstream commits the local branch lacks — the Pull affordance; null without an upstream. */
  behind: number | null;
  /** Opt-in auto-push after every engine commit (§3.2); false unless the user flipped it. */
  autoPushOnCommit: boolean;
  /** Non-null while a remote history rewrite is detected (§16) — holds pull/push. */
  forcePush: WorkspaceTreeForcePushStateWire | null;
  /** True for a `--depth` clone (§3.4): history views stop at the boundary and a pull past it treats every remote file as changed. */
  shallow: boolean;
  /**
   * The git operation the working tree is mid-way through (additive) —
   * one started outside the app; every pass holds while it stands.
   * Null, or absent from an older host, at rest.
   */
  operation?: WorkspaceTreeGitOperationWire | null;
  /**
   * Where every branch, remote branch and tag points, as one stamp
   * (additive) — it moves the frame for a ref that changes no name
   * above: a remote branch, a branch moved in place. Null with no repo;
   * absent from an older host.
   */
  refsStamp?: string | null;
  /**
   * The rows the Commit window lists, as one stamp (additive) — it moves
   * the frame for a change of the rows that leaves `dirtyFiles` where it
   * was: one file put back and another edited, a file added to a folder
   * the count already reads as one row. Null with no repo; absent from
   * an older host.
   */
  changesStamp?: string | null;
}

/** A git operation a person can be mid-way through. */
export type WorkspaceTreeGitOperationWire = 'rebase' | 'merge' | 'cherry-pick' | 'revert' | 'bisect';

export type WorkspaceTreeAbortOperationWire =
  | { ok: true; operation: WorkspaceTreeGitOperationWire }
  | {
      ok: false;
      reason: 'not-bound' | 'git-unavailable' | 'not-a-repo' | 'nothing-in-progress' | 'abort-failed';
      operation?: WorkspaceTreeGitOperationWire;
      /** `abort-failed`: git's own words. */
      detail?: string;
    };

/** One per-document read failure — the §13.3 quarantine seam's wire shape. */
export interface WorkspaceTreeIssueWire {
  path: string;
  message: string;
  /** The directory the document sits in, where it was skipped for holding no container of the workspace. */
  uncontainedIn?: string;
  /** The uid another file holds, where the document was skipped for it. */
  duplicateOf?: string;
}

export type WorkspaceTreeSweepSummary =
  | {
      ok: true;
      applied: number;
      changed: number;
      removed: number;
      issues: WorkspaceTreeIssueWire[];
      /** Container manifests found removed whose container stays, not empty — written again. */
      kept?: string[];
    }
  | { ok: false; reason: 'unreadable-manifest' | 'identity-mismatch'; issues: WorkspaceTreeIssueWire[] };
