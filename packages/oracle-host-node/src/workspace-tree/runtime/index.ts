/**
 * Workspace-tree runtime — composition root (the git-sync plan §10 Phase 2,
 * the S4 engine wiring). One instance per host process, installed by
 * the daemon spine. The behavior lives in the focused pass modules:
 *
 *   - `core.ts`      — OpenBinding + RuntimeCtx seam + constants
 *   - `snapshot.ts`  — workspace snapshot assembly + batch applicator
 *   - `status.ts`    — §9 status authority (compute/read/publish)
 *   - `watermark.ts` — §16 per-branch sync watermark + detector
 *   - `sweep.ts`     — rung-2 tree-wins sweep + op-hold + materialize
 *   - `commit.ts`    — commit pass + identity + cadence machinery
 *   - `sync.ts`      — fetch/pull/push/auto-push/§16 resolution
 *   - `branches.ts`  — switch/create/delete/update/merge (§6 + IDE bar)
 *   - `history.ts`   — log/refs/diff/compare/console reads (§9)
 *   - `lifecycle.ts` — binding open/close wiring
 *   - `lock.ts`      — the tree's lock, asked for again after every pass
 *   - `remade.ts`    — the follow of an engine re-made from its log
 *
 * This file owns what is genuinely global: the binding-record
 * registry, the audit-ring git runner, the availability probe, and the
 * `WorkspaceTreeRuntime` interface implementation delegating into the
 * passes through one shared `RuntimeCtx`.
 */

import { OH, type WorkspaceTreeBindingRecord } from '@openheaders/core/storage';
import { logger } from '@openheaders/core/utils';
import type { TreeIssue } from '@openheaders/core/workspace-tree';
import { hostStorage } from '@openheaders/oracle/storage';
import { hasRecentlyApplied, type OracleSyncBroadcastEvent } from '@openheaders/oracle/sync';
import {
  createWorkspace,
  deleteWorkspace,
  listWorkspaces,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import {
  createGitExec,
  createGitObjectBatches,
  createGitStream,
  type GitAvailability,
  type GitRunner,
  type IgnoreTarget,
  isSafeTreePath,
  isWorkspaceRepo,
  probeGitAvailability,
  pushHeadToNewBranch,
  type TagsPushScope,
} from '../../git';
import { bindWorkspaceTree, probeWorkspaceTree, reserveWorkspaceTreeForAdopt, unbindWorkspaceTree } from '../bind';
import type { ApplyCommitResolution } from '../change-answers';
import {
  isTreeFolderUnder,
  judgeTreeFolder,
  type TreeFolderAsker,
  type TreeFolderJudged,
  treeFolderGroundOf,
} from '../folder-ground';
import type { ForcePushChoice } from '../force-push';
import { createLogHistories } from '../history';
import type { SweepWorkspaceTreeResult } from '../sweep';
import type { SwitchDirtyAction } from '../switch';
import { createTurns } from '../turns';
import { holdAdoptedWorkspace, holdCollectionsTreeMakes } from './arrival';
import {
  runCreateBranch,
  runCreateTag,
  runDeleteBranch,
  runDeleteTag,
  runMergeBranch,
  runSwitchBranch,
  runUpdateBranch,
  syncLogBranch,
} from './branches';
import {
  applyCadenceTimers,
  contributorOf,
  drainIntents,
  enqueueAutoCommit,
  resolveContributors,
  runCommit,
  scheduleAutoCommit,
  syntheticIdentity,
} from './commit';
import {
  GIT_CONSOLE_CAP,
  GIT_CONSOLE_NOTICE_MS,
  LOG_HISTORY_IDLE_MS,
  LOG_HISTORY_MAX_LISTS,
  LOG_HISTORY_MAX_PATTERNS,
  LOG_HISTORY_PATTERN_DEADLINE_MS,
  LOG_HISTORY_READ_TIMEOUT_MS,
  LOG_HISTORY_TEXTS_TIMEOUT_MS,
  LOG_HISTORY_WALK_TIMEOUT_MS,
  LOG_ROWS_MAX_IN_FLIGHT,
  MAX_PENDING_INTENTS,
  type OpenBinding,
  type RuntimeCtx,
  SCOPE,
} from './core';
import { runEntitiesAtCommit } from './entities-at-commit';
import { runEntityAtPath } from './entity-at-path';
import {
  consoleRowIsOf,
  runCommitParentChanges,
  runCommitPatch,
  runCommitSignatures,
  runCompareRefs,
  runFileDiff,
  runFileLog,
  runGitConsole,
  runListRefs,
  runTreeFiles,
  runWorkspaceLog,
} from './history';
import { runIgnorePath, runUnignorePath } from './ignore';
import { closeBinding, openBinding } from './lifecycle';
import { keepTreeLock } from './lock';
import { runLocateLogRow, runLogRows } from './log-rows';
import { runAbortOperation } from './operation';
import { runApplyCommit } from './pick';
import { followRemade } from './remade';
import { runAddRemote, runCheckRemoteUrl, runListRemotes, runRemoveRemote, runUpdateRemote } from './remotes';
import { applyAll, buildSnapshot, workspaceEntity } from './snapshot';
import { notBoundStatus, publishGitStatus, readGitStatus } from './status';
import {
  appendIssues,
  armHoldRetry,
  bindingRows,
  heldByGitOperation,
  refreshIssuesFromDisk,
  runSweep,
  scheduleMaterialize,
} from './sweep';
import { enqueueFetch, maybeAutoPush, runFetchAll, runPull, runPush, runPushTag, runResolveForcePush } from './sync';
import type {
  AbortOperationRpcResult,
  AdoptWorkspaceTreeRpcResult,
  ApplyCommitRpcResult,
  BindWorkspaceTreeRpcResult,
  CommitLocalWork,
  CommitWorkspaceTreeRpcResult,
  CompareRefsRpcResult,
  CreateBranchOptions,
  CreateBranchRpcResult,
  CreateTagRpcResult,
  DeleteBranchRpcResult,
  DeleteTagRpcResult,
  FetchWorkspaceTreeRpcResult,
  GitConsoleRow,
  MergeBranchRpcResult,
  ProbeWorkspaceTreeRpcResult,
  PullWorkspaceTreeRpcResult,
  PushTagRpcResult,
  PushWorkspaceTreeRpcResult,
  ResolveForcePushRpcResult,
  SwitchBranchRpcResult,
  UpdateBranchRpcResult,
  WorkspaceTreeAddToVcsRpcResult,
  WorkspaceTreeChangesRpcResult,
  WorkspaceTreeCommitCadence,
  WorkspaceTreeCommitParentChangesRpcResult,
  WorkspaceTreeCommitPatchRpcResult,
  WorkspaceTreeCommitSignaturesRpcResult,
  WorkspaceTreeDeletePathsRpcResult,
  WorkspaceTreeEntitiesAtCommitRpcResult,
  WorkspaceTreeEntityAtPathRpcResult,
  WorkspaceTreeFileDiffRpcResult,
  WorkspaceTreeGitConsoleRpcResult,
  WorkspaceTreeGitStatusRpcResult,
  WorkspaceTreeIgnoreRpcResult,
  WorkspaceTreeLocateLogRowRpcResult,
  WorkspaceTreeLogFilters,
  WorkspaceTreeLogListAsk,
  WorkspaceTreeLogRowsRpcResult,
  WorkspaceTreeLogRpcResult,
  WorkspaceTreeRefsRpcResult,
  WorkspaceTreeRemoteCheckRpcResult,
  WorkspaceTreeRemoteOpRpcResult,
  WorkspaceTreeRemotePatch,
  WorkspaceTreeRemotesRpcResult,
  WorkspaceTreeReplaceFileTextRpcResult,
  WorkspaceTreeRollbackPathsRpcResult,
  WorkspaceTreeRuntime,
  WorkspaceTreeRuntimeOptions,
  WorkspaceTreeTreeFilesRpcResult,
  WorkspaceTreeUnignoreRpcResult,
  WorkspaceTreeUserCommitInput,
  WorkspaceTreeUserCommitRpcResult,
} from './types';
import { runListChanges, runUserCommit, runWorkingFileDiff, validateUserCommitInput } from './user-commit';
import { detectForcePush, recordWatermark, watermarkFor } from './watermark';
import {
  isReplaceableFileText,
  runAddToVcs,
  runDeletePaths,
  runReplaceFileText,
  runRollbackPaths,
} from './working-files';

export type {
  AdoptWorkspaceTreeRpcResult,
  ApplyCommitRpcResult,
  BindWorkspaceTreeRpcResult,
  CommitLocalWork,
  CommitWorkspaceTreeRpcResult,
  CompareRefsRpcResult,
  CreateBranchOptions,
  CreateBranchRpcResult,
  CreateTagRpcResult,
  DeleteBranchRpcResult,
  DeleteTagRpcResult,
  FetchWorkspaceTreeRpcResult,
  MergeBranchRpcResult,
  PullWorkspaceTreeRpcResult,
  PushTagRpcResult,
  PushWorkspaceTreeRpcResult,
  ResolveForcePushRpcResult,
  SwitchBranchRpcResult,
  UpdateBranchRpcResult,
  WorkspaceTreeAddToVcsRpcResult,
  WorkspaceTreeChangesRpcResult,
  WorkspaceTreeCommitCadence,
  WorkspaceTreeCommitPatchRpcResult,
  WorkspaceTreeCommitSignaturesRpcResult,
  WorkspaceTreeDeletePathsRpcResult,
  WorkspaceTreeFileDiffRpcResult,
  WorkspaceTreeGitConsoleRpcResult,
  WorkspaceTreeGitStatusRpcResult,
  WorkspaceTreeIgnoreRpcResult,
  WorkspaceTreeLocateLogRowRpcResult,
  WorkspaceTreeLogFilters,
  WorkspaceTreeLogListAsk,
  WorkspaceTreeLogRowsRpcResult,
  WorkspaceTreeLogRpcResult,
  WorkspaceTreeRefsRpcResult,
  WorkspaceTreeRemoteCheckRpcResult,
  WorkspaceTreeRemoteOpRpcResult,
  WorkspaceTreeRemotePatch,
  WorkspaceTreeRemotesRpcResult,
  WorkspaceTreeReplaceFileTextRpcResult,
  WorkspaceTreeRollbackPathsRpcResult,
  WorkspaceTreeRuntime,
  WorkspaceTreeRuntimeOptions,
  WorkspaceTreeTreeFilesRpcResult,
  WorkspaceTreeUnignoreRpcResult,
  WorkspaceTreeUserCommitInput,
  WorkspaceTreeUserCommitRpcResult,
} from './types';

export function createWorkspaceTreeRuntime(options: WorkspaceTreeRuntimeOptions): WorkspaceTreeRuntime {
  const open = new Map<string, OpenBinding>();
  let records: WorkspaceTreeBindingRecord[] = [];
  let disposed = false;

  // Read-only console feed (§9, IDE-log Console tab): the last N audit
  // rows of the REAL git plane, host-global, filtered per binding at
  // read time. Injected runners (tests, the fault suite) bypass
  // `createGitExec`, so their commands never reach the feed — the
  // console mirrors what actually ran on the user's repo.
  const consoleRows: GitConsoleRow[] = [];
  let consoleSeq = 0;
  const gitRun: GitRunner =
    options.gitRunner ??
    createGitExec({
      audit: (row) => {
        logger.info(SCOPE, `git ${[...row.options, ...row.command].join(' ')} → ${row.code} (${row.durationMs}ms)`);
        consoleSeq += 1;
        consoleRows.push({ seq: consoleSeq, ...row });
        if (consoleRows.length > GIT_CONSOLE_CAP) consoleRows.splice(0, consoleRows.length - GIT_CONSOLE_CAP);
        announceConsoleRow(row.cwd);
      },
    });

  // The feed's own signal: a row landed for a bound repo. A status frame follows only a pass that MOVED the
  // status, and a background fetch that brought nothing, or a check of a url, moves none — so the Console is
  // told of its rows directly, one notice per burst of them.
  const consoleNotices = new Map<string, NodeJS.Timeout>();
  const announceConsoleRow = (cwd: string): void => {
    const sink = options.onGitConsole;
    if (sink === undefined || disposed) return;
    for (const binding of open.values()) {
      const { rootDir, workspaceId } = binding.record;
      if (!consoleRowIsOf(rootDir, cwd) || consoleNotices.has(workspaceId)) continue;
      consoleNotices.set(
        workspaceId,
        setTimeout(() => {
          consoleNotices.delete(workspaceId);
          if (!disposed) sink(workspaceId, consoleSeq);
        }, GIT_CONSOLE_NOTICE_MS),
      );
    }
  };

  // Availability is a property of the machine, probed once per process
  // (missing git ⇒ the git plane disables itself loudly, §7 — bindings
  // and the tree plane keep working untouched).
  let gitAvailability: Promise<GitAvailability> | null = null;

  const persistRecords = async (): Promise<void> => {
    await hostStorage.set(OH.workspaceTreeBindings, records);
  };

  const logTurns = { rows: createTurns(LOG_ROWS_MAX_IN_FLIGHT), locate: createTurns(LOG_ROWS_MAX_IN_FLIGHT) };
  const gitStream = options.gitStreamRunner ?? createGitStream();
  const gitObjects = options.gitObjectBatches ?? createGitObjectBatches();
  const logHistories = createLogHistories({
    run: gitRun,
    stream: gitStream,
    objects: gitObjects,
    readTimeoutMs: LOG_HISTORY_READ_TIMEOUT_MS,
    walkTimeoutMs: LOG_HISTORY_WALK_TIMEOUT_MS,
    textsTimeoutMs: LOG_HISTORY_TEXTS_TIMEOUT_MS,
    patternDeadlineMs: LOG_HISTORY_PATTERN_DEADLINE_MS,
    maxPatterns: LOG_HISTORY_MAX_PATTERNS,
    idleMs: LOG_HISTORY_IDLE_MS,
    maxLists: LOG_HISTORY_MAX_LISTS,
    onMoved: (workspaceId) => {
      if (!disposed) options.onLogHistory?.(workspaceId);
    },
  });

  const ctx: RuntimeCtx = {
    options,
    open,
    gitRun,
    gitStream,
    gitObjects,
    logHistories,
    logTurns,
    consoleRows,
    ensureGitAvailability: (cwd) => {
      gitAvailability ??= probeGitAvailability(gitRun, cwd);
      return gitAvailability;
    },
    enqueue: (binding, op) => {
      binding.chain = binding.chain
        .then(op, op)
        .catch((err: unknown) => {
          logger.warn(SCOPE, `tree op failed for ${binding.record.rootDir}`, err);
        })
        .then(() => keepTreeLock(binding, options.hostId));
    },
    buildSnapshot,
    applyAll: async (binding, batches) => {
      await holdCollectionsTreeMakes(options, binding.record, batches);
      await applyAll(binding.service, batches);
    },
    /** Patch one binding's persisted record (cadence, toggles, the §16 watermark) and keep the open binding in step. */
    updateBindingRecord: async (workspaceId, patch) => {
      const record = records.find((entry) => entry.workspaceId === workspaceId);
      if (!record) return null;
      const next: WorkspaceTreeBindingRecord = { ...record, ...patch };
      records = records.map((entry) => (entry.workspaceId === workspaceId ? next : entry));
      await persistRecords();
      const binding = open.get(workspaceId);
      if (binding) binding.record = next;
      return next;
    },
    readGitStatus: (binding) => readGitStatus(ctx, binding),
    publishGitStatus: (binding) => publishGitStatus(ctx, binding),
    runSweep: (binding) => runSweep(ctx, binding),
    scheduleMaterialize: (binding) => scheduleMaterialize(ctx, binding),
    heldByGitOperation: (binding) => heldByGitOperation(ctx, binding),
    armHoldRetry: (binding) => armHoldRetry(ctx, binding),
    appendIssues,
    refreshIssuesFromDisk: (binding) => refreshIssuesFromDisk(ctx, binding),
    syntheticIdentity,
    drainIntents,
    resolveContributors: (binding) => resolveContributors(ctx, binding),
    runCommit: (binding, messageOverride) => runCommit(ctx, binding, messageOverride),
    scheduleAutoCommit: (binding) => scheduleAutoCommit(ctx, binding),
    applyCadenceTimers: (binding) => applyCadenceTimers(ctx, binding),
    enqueueAutoCommit: (binding, trigger) => enqueueAutoCommit(ctx, binding, trigger),
    watermarkFor,
    recordWatermark: (binding, sha) => recordWatermark(ctx, binding, sha),
    detectForcePush: (binding, branch, upstream) => detectForcePush(ctx, binding, branch, upstream),
    enqueueFetch: (binding, trigger) => enqueueFetch(ctx, binding, trigger),
    maybeAutoPush: (binding) => maybeAutoPush(ctx, binding),
    syncLogBranch: (binding) => syncLogBranch(ctx, binding),
  };

  /** Run a gesture pass on the binding's chain and answer its result. */
  const onChain = async <T>(binding: OpenBinding, fallback: T, pass: () => Promise<T>): Promise<T> => {
    let result: T = fallback;
    ctx.enqueue(binding, async () => {
      result = await pass();
    });
    await binding.chain;
    return result;
  };

  /** Uids of every workspace on this host via any source, minus the one being bound. */
  const knownWorkspaceUidsExcept = (workspaceId: string | null): string[] =>
    listWorkspaces()
      .map((ws) => ws.id)
      .filter((id) => id !== workspaceId);

  /** Whether the folder a caller named is theirs to bind, and the folder the bind is then made at. */
  const judgeFolder = (rootDir: string, asker: TreeFolderAsker): Promise<TreeFolderJudged> =>
    judgeTreeFolder({
      rootDir,
      ground: treeFolderGroundOf(asker, options.foldersRoot),
      boundFolders: records.map((record) => record.rootDir),
    });

  /**
   * Bind, the record saying how the folder came: bound to a workspace
   * made here, or adopted. The folder is one already judged, or the one
   * a caller named — judged once the workspace is known to be free.
   */
  const bindAs = async (
    workspaceId: string,
    folder: { judged: string } | { named: string; by: TreeFolderAsker },
    origin: Pick<WorkspaceTreeBindingRecord, 'adopted'>,
  ): Promise<BindWorkspaceTreeRpcResult> => {
    if (records.some((record) => record.workspaceId === workspaceId)) {
      return { ok: false, reason: 'already-bound' };
    }
    const workspace = await workspaceEntity(workspaceId);
    if (!workspace) return { ok: false, reason: 'unknown-workspace' };
    let rootDir: string;
    if ('judged' in folder) {
      rootDir = folder.judged;
    } else {
      const judged = await judgeFolder(folder.named, folder.by);
      if (!judged.ok) return { ok: false, reason: 'folder-refused', folder: judged.refusal };
      rootDir = judged.folder;
    }
    const bound = await bindWorkspaceTree({
      rootDir,
      workspace,
      knownWorkspaceUids: knownWorkspaceUidsExcept(workspaceId),
      hostId: options.hostId,
    });
    if (!bound.ok) return bound;

    const record: WorkspaceTreeBindingRecord = { workspaceId, rootDir, ...origin };
    records = [...records, record];
    await persistRecords();
    const binding = await openBinding(ctx, record);

    // The same open ritual as start(): tree wins first, then the
    // engine materializes what the tree lacks.
    let sweep: SweepWorkspaceTreeResult | null = null;
    ctx.enqueue(binding, async () => {
      sweep = await ctx.runSweep(binding);
      await binding.materializer.flush();
      await ctx.publishGitStatus(binding);
    });
    await binding.chain;
    return { ok: true, initialized: bound.initialized, sweep };
  };

  return {
    async start(): Promise<void> {
      records = (await hostStorage.get(OH.workspaceTreeBindings)) ?? [];
      for (const record of records) {
        const workspace = await workspaceEntity(record.workspaceId);
        if (!workspace) {
          logger.warn(SCOPE, `binding for unknown workspace ${record.workspaceId} skipped (${record.rootDir})`);
          continue;
        }
        // A binding kept from before stays bound wherever it stands: the
        // folder is asked about when it is named, and the host's operator
        // is told of each that a caller could not name today.
        const { foldersRoot } = options;
        if (foldersRoot !== undefined && !(await isTreeFolderUnder(foldersRoot, record.rootDir))) {
          logger.warn(
            SCOPE,
            `binding of workspace ${record.workspaceId} stands outside the folder for workspaces ` +
              `(${foldersRoot}) and is kept: ${record.rootDir}`,
          );
        }
        const bound = await bindWorkspaceTree({
          rootDir: record.rootDir,
          workspace,
          knownWorkspaceUids: knownWorkspaceUidsExcept(record.workspaceId),
          hostId: options.hostId,
        });
        if (!bound.ok) {
          logger.warn(SCOPE, `re-bind refused for ${record.rootDir}: ${bound.reason}`);
          continue;
        }
        try {
          const binding = await openBinding(ctx, record);
          // §11.2 MANDATORY cold-boot tree-wins sweep, then a materialize
          // pass so engine-side changes made while unbound land on disk.
          ctx.enqueue(binding, async () => {
            await ctx.runSweep(binding);
            await binding.materializer.flush();
            await ctx.publishGitStatus(binding);
          });
        } catch (err) {
          logger.warn(SCOPE, `binding open failed for ${record.rootDir}`, err);
        }
      }
    },

    onSyncEvent(event: OracleSyncBroadcastEvent): void {
      if (disposed) return;
      const binding = open.get(event.envelope.workspaceId);
      if (!binding) return;
      ctx.scheduleMaterialize(binding);
      const { body } = event.envelope;
      if (binding.intents.length < MAX_PENDING_INTENTS) {
        binding.intents.push({ kind: body.kind, entityType: body.type, entityId: body.id });
      }
      // §23.6: the ingest-stamped credential userId of a write that
      // arrived from another host (the operator's own work needs no entry).
      const contributor = contributorOf(event, hasRecentlyApplied);
      if (contributor !== undefined) binding.contributors.add(contributor);
      ctx.scheduleAutoCommit(binding);
    },

    onScopeRemade(workspaceId: string): void {
      if (disposed) return;
      const binding = open.get(workspaceId);
      if (binding) followRemade(ctx, binding);
    },

    bind: (workspaceId: string, rootDir: string, asker: TreeFolderAsker) =>
      bindAs(workspaceId, { named: rootDir, by: asker }, {}),

    async adopt(named: string, asker: TreeFolderAsker): Promise<AdoptWorkspaceTreeRpcResult> {
      const judged = await judgeFolder(named, asker);
      if (!judged.ok) return { ok: false, reason: 'folder-refused', folder: judged.refusal };
      const rootDir = judged.folder;
      const reserved = await reserveWorkspaceTreeForAdopt({
        rootDir,
        knownWorkspaceUids: knownWorkspaceUidsExcept(null),
        hostId: options.hostId,
      });
      if (!reserved.ok) return reserved;
      const { identity } = reserved;
      // The manifest uid IS the workspace id (the clone join key, §4);
      // tenancy is the host's home Org (§5) — the store's own default.
      // The workspace arrives whole, so it is held before it is minted
      // (`arrival.ts`); a mark that cannot be kept mints nothing.
      let workspaceId: string;
      try {
        await holdAdoptedWorkspace(options, identity.workspaceUid);
        const created = await createWorkspace({
          id: identity.workspaceUid,
          name: identity.name,
          ...(identity.description !== undefined ? { description: identity.description } : {}),
        });
        workspaceId = created.id;
      } catch (err) {
        await unbindWorkspaceTree(rootDir, options.hostId);
        return { ok: false, reason: 'create-failed', detail: err instanceof Error ? err.message : String(err) };
      }
      const bound = await bindAs(workspaceId, { judged: rootDir }, { adopted: true });
      if (!bound.ok) {
        await deleteWorkspace(workspaceId);
        await unbindWorkspaceTree(rootDir, options.hostId);
        return { ok: false, reason: 'bind-failed', detail: bound.reason };
      }
      logger.info(SCOPE, `adopted ${rootDir} as workspace ${workspaceId} "${identity.name}"`);
      return { ok: true, workspaceId, name: identity.name, sweep: bound.sweep };
    },

    async unbind(workspaceId: string): Promise<{ ok: boolean }> {
      const binding = open.get(workspaceId);
      if (binding) await closeBinding(ctx, binding);
      const record = records.find((entry) => entry.workspaceId === workspaceId);
      records = records.filter((entry) => entry.workspaceId !== workspaceId);
      await persistRecords();
      if (record) {
        await unbindWorkspaceTree(record.rootDir, options.hostId);
        options.onGitStatus?.(workspaceId, notBoundStatus());
      }
      return { ok: record !== undefined };
    },

    async probe(rootDir: string, asker: TreeFolderAsker): Promise<ProbeWorkspaceTreeRpcResult> {
      const judged = await judgeFolder(rootDir, asker);
      if (!judged.ok) return { present: false, refused: judged.refusal };
      return probeWorkspaceTree(judged.folder);
    },

    async commit(workspaceId: string, message?: string): Promise<CommitWorkspaceTreeRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<CommitWorkspaceTreeRpcResult>(
        binding,
        { ok: false, reason: 'commit-failed', detail: 'commit pass did not run' },
        async () => {
          const result = await ctx.runCommit(binding, message);
          if (result.ok && result.committed) await ctx.maybeAutoPush(binding);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async pull(
      workspaceId: string,
      commitLocal?: CommitLocalWork,
      resolution?: ApplyCommitResolution,
    ): Promise<PullWorkspaceTreeRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<PullWorkspaceTreeRpcResult>(
        binding,
        { ok: false, reason: 'fetch-failed', detail: 'pull pass did not run' },
        async () => {
          const result = await runPull(ctx, binding, commitLocal, resolution);
          if (result.ok && !result.upToDate) await ctx.maybeAutoPush(binding);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async push(workspaceId: string, tags?: TagsPushScope): Promise<PushWorkspaceTreeRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<PushWorkspaceTreeRpcResult>(
        binding,
        { ok: false, reason: 'push-failed', detail: 'push pass did not run' },
        async () => {
          const result = await runPush(ctx, binding, tags);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async pushNewBranch(workspaceId: string, branch: string): Promise<PushWorkspaceTreeRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<PushWorkspaceTreeRpcResult>(
        binding,
        { ok: false, reason: 'push-failed', detail: 'push pass did not run' },
        async () => {
          const availability = await ctx.ensureGitAvailability(binding.record.rootDir);
          if (!availability.available) return { ok: false, reason: 'git-unavailable' };
          if (!(await isWorkspaceRepo(gitRun, binding.record.rootDir))) return { ok: false, reason: 'not-a-repo' };
          const result = await pushHeadToNewBranch(gitRun, binding.record.rootDir, branch);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async setAutoPushOnCommit(workspaceId: string, autoPushOnCommit: boolean): Promise<{ ok: boolean }> {
      const next = await ctx.updateBindingRecord(workspaceId, { autoPushOnCommit });
      if (next === null) return { ok: false };
      const binding = open.get(workspaceId);
      if (binding) await ctx.publishGitStatus(binding);
      return { ok: true };
    },

    async resolveForcePush(workspaceId: string, choice: ForcePushChoice): Promise<ResolveForcePushRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<ResolveForcePushRpcResult>(
        binding,
        { ok: false, reason: 'fetch-failed', detail: 'resolution pass did not run' },
        async () => {
          const result = await runResolveForcePush(ctx, binding, choice);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async switchBranch(
      workspaceId: string,
      branch: string,
      dirtyAction?: SwitchDirtyAction,
    ): Promise<SwitchBranchRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<SwitchBranchRpcResult>(
        binding,
        { ok: false, reason: 'checkout-failed', detail: 'switch pass did not run' },
        async () => {
          const result = await runSwitchBranch(ctx, binding, branch, dirtyAction);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async createBranch(
      workspaceId: string,
      branch: string,
      createOptions?: CreateBranchOptions,
    ): Promise<CreateBranchRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<CreateBranchRpcResult>(
        binding,
        { ok: false, reason: 'create-failed', detail: 'create pass did not run' },
        async () => {
          const result = await runCreateBranch(ctx, binding, branch, createOptions);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async createTag(workspaceId: string, name: string, sha: string): Promise<CreateTagRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<CreateTagRpcResult>(
        binding,
        { ok: false, reason: 'create-failed', detail: 'tag pass did not run' },
        async () => {
          const result = await runCreateTag(ctx, binding, name, sha);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async deleteTag(workspaceId: string, name: string): Promise<DeleteTagRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<DeleteTagRpcResult>(
        binding,
        { ok: false, reason: 'delete-failed', detail: 'tag pass did not run' },
        async () => {
          const result = await runDeleteTag(ctx, binding, name);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async pushTag(workspaceId: string, name: string): Promise<PushTagRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<PushTagRpcResult>(
        binding,
        { ok: false, reason: 'push-failed', detail: 'tag pass did not run' },
        () => runPushTag(ctx, binding, name),
      );
    },

    async abortOperation(workspaceId: string): Promise<AbortOperationRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<AbortOperationRpcResult>(
        binding,
        { ok: false, reason: 'abort-failed', detail: 'abort pass did not run' },
        async () => {
          const result = await runAbortOperation(ctx, binding);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async deleteBranch(workspaceId: string, branch: string): Promise<DeleteBranchRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<DeleteBranchRpcResult>(
        binding,
        { ok: false, reason: 'delete-failed', detail: 'delete pass did not run' },
        async () => {
          const result = await runDeleteBranch(ctx, binding, branch);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async updateBranch(workspaceId: string, branch: string): Promise<UpdateBranchRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<UpdateBranchRpcResult>(
        binding,
        { ok: false, reason: 'update-failed', detail: 'update pass did not run' },
        async () => {
          const result = await runUpdateBranch(ctx, binding, branch);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async fetch(workspaceId: string): Promise<FetchWorkspaceTreeRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<FetchWorkspaceTreeRpcResult>(
        binding,
        { ok: false, reason: 'fetch-failed', detail: 'fetch pass did not run' },
        async () => {
          const result = await runFetchAll(ctx, binding);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async mergeBranch(
      workspaceId: string,
      ref: string,
      commitLocal?: CommitLocalWork,
      resolution?: ApplyCommitResolution,
    ): Promise<MergeBranchRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<MergeBranchRpcResult>(
        binding,
        { ok: false, reason: 'commit-failed', detail: 'merge pass did not run' },
        async () => {
          const result = await runMergeBranch(ctx, binding, ref, commitLocal, resolution);
          if (result.ok && !result.upToDate) await ctx.maybeAutoPush(binding);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async applyCommit(
      workspaceId: string,
      sha: string,
      mode: 'pick' | 'revert',
      resolution?: ApplyCommitResolution,
      commitLocal?: CommitLocalWork,
    ): Promise<ApplyCommitRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<ApplyCommitRpcResult>(
        binding,
        { ok: false, reason: 'commit-failed', detail: 'pick pass did not run' },
        async () => {
          const result = await runApplyCommit(ctx, binding, sha, mode, resolution, commitLocal);
          if (result.ok) await ctx.maybeAutoPush(binding);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    notifyAppFocus(): void {
      if (disposed) return;
      for (const binding of open.values()) ctx.enqueueFetch(binding, 'focus');
    },

    async gitStatus(workspaceId: string): Promise<WorkspaceTreeGitStatusRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return notBoundStatus();
      return ctx.readGitStatus(binding);
    },

    log(
      workspaceId: string,
      limit?: number,
      scope?: readonly string[],
      filters?: WorkspaceTreeLogFilters,
    ): Promise<WorkspaceTreeLogRpcResult> {
      return runWorkspaceLog(ctx, workspaceId, limit, scope, filters);
    },

    logRows(
      workspaceId: string,
      ask: WorkspaceTreeLogListAsk,
      from: number,
      count: number,
    ): Promise<WorkspaceTreeLogRowsRpcResult> {
      return runLogRows(ctx, workspaceId, ask, from, count);
    },

    locateLogRow(
      workspaceId: string,
      ask: WorkspaceTreeLogListAsk,
      target: string,
    ): Promise<WorkspaceTreeLocateLogRowRpcResult> {
      return runLocateLogRow(ctx, workspaceId, ask, target);
    },

    fileLog(workspaceId: string, filePath: string, limit?: number): Promise<WorkspaceTreeLogRpcResult> {
      return runFileLog(ctx, workspaceId, filePath, limit);
    },

    changes(workspaceId: string, includeIgnored?: boolean): Promise<WorkspaceTreeChangesRpcResult> {
      return runListChanges(ctx, workspaceId, includeIgnored);
    },

    workingFileDiff(workspaceId: string, filePath: string): Promise<WorkspaceTreeFileDiffRpcResult> {
      return runWorkingFileDiff(ctx, workspaceId, filePath);
    },

    async userCommit(
      workspaceId: string,
      input: WorkspaceTreeUserCommitInput,
    ): Promise<WorkspaceTreeUserCommitRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      const valid = validateUserCommitInput(input);
      if (!valid.ok) return { ok: false, reason: valid.reason };
      return onChain<WorkspaceTreeUserCommitRpcResult>(
        binding,
        { ok: false, reason: 'commit-failed', detail: 'commit pass did not run' },
        async () => {
          const result = await runUserCommit(ctx, binding, input);
          if (result.ok && result.committed) await ctx.maybeAutoPush(binding);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async ignorePath(
      workspaceId: string,
      filePath: string,
      target: IgnoreTarget,
    ): Promise<WorkspaceTreeIgnoreRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      if (!isSafeTreePath(filePath)) return { ok: false, reason: 'unknown-path' };
      return onChain<WorkspaceTreeIgnoreRpcResult>(
        binding,
        { ok: false, reason: 'ignore-failed', detail: 'ignore pass did not run' },
        async () => {
          const result = await runIgnorePath(ctx, binding, filePath, target);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async unignorePath(
      workspaceId: string,
      filePath: string,
      target: IgnoreTarget,
    ): Promise<WorkspaceTreeUnignoreRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      if (!isSafeTreePath(filePath)) return { ok: false, reason: 'unknown-path' };
      return onChain<WorkspaceTreeUnignoreRpcResult>(
        binding,
        { ok: false, reason: 'ignore-failed', detail: 'unignore pass did not run' },
        async () => {
          const result = await runUnignorePath(ctx, binding, filePath, target);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async addToVcs(workspaceId: string, paths: readonly string[]): Promise<WorkspaceTreeAddToVcsRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      if (paths.length === 0 || !paths.every(isSafeTreePath)) return { ok: false, reason: 'unknown-path' };
      return onChain<WorkspaceTreeAddToVcsRpcResult>(
        binding,
        { ok: false, reason: 'add-failed', detail: 'add to vcs pass did not run' },
        async () => {
          const result = await runAddToVcs(ctx, binding, paths);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async rollbackPaths(
      workspaceId: string,
      paths: readonly string[],
      deleteAdded: boolean,
    ): Promise<WorkspaceTreeRollbackPathsRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      if (paths.length === 0 || !paths.every(isSafeTreePath)) return { ok: false, reason: 'unknown-path' };
      return onChain<WorkspaceTreeRollbackPathsRpcResult>(
        binding,
        { ok: false, reason: 'rollback-failed', detail: 'rollback pass did not run' },
        async () => {
          const result = await runRollbackPaths(ctx, binding, paths, deleteAdded);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async replaceFileText(
      workspaceId: string,
      filePath: string,
      was: string,
      text: string,
    ): Promise<WorkspaceTreeReplaceFileTextRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      if (!isReplaceableFileText(filePath, was, text)) return { ok: false, reason: 'unknown-path' };
      return onChain<WorkspaceTreeReplaceFileTextRpcResult>(
        binding,
        { ok: false, reason: 'write-failed', detail: 'replace pass did not run' },
        async () => {
          const result = await runReplaceFileText(ctx, binding, filePath, was, text);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async deletePaths(workspaceId: string, paths: readonly string[]): Promise<WorkspaceTreeDeletePathsRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound', deleted: 0 };
      if (paths.length === 0 || !paths.every(isSafeTreePath)) return { ok: false, reason: 'unknown-path', deleted: 0 };
      return onChain<WorkspaceTreeDeletePathsRpcResult>(
        binding,
        { ok: false, reason: 'delete-failed', deleted: 0, detail: 'delete pass did not run' },
        async () => {
          const result = await runDeletePaths(binding, paths);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    listRefs(workspaceId: string): Promise<WorkspaceTreeRefsRpcResult> {
      return runListRefs(ctx, workspaceId);
    },

    compareRefs(workspaceId: string, ref: string): Promise<CompareRefsRpcResult> {
      return runCompareRefs(ctx, workspaceId, ref);
    },

    async listRemotes(workspaceId: string): Promise<WorkspaceTreeRemotesRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return runListRemotes(ctx, binding);
    },

    async checkRemoteUrl(
      workspaceId: string,
      url: string,
      asker: TreeFolderAsker,
    ): Promise<WorkspaceTreeRemoteCheckRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return runCheckRemoteUrl(ctx, binding, url, asker);
    },

    async addRemote(
      workspaceId: string,
      name: string,
      url: string,
      asker: TreeFolderAsker,
    ): Promise<WorkspaceTreeRemoteOpRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<WorkspaceTreeRemoteOpRpcResult>(
        binding,
        { ok: false, reason: 'remote-failed', detail: 'remote pass did not run' },
        async () => {
          const result = await runAddRemote(ctx, binding, name, url, asker);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async updateRemote(
      workspaceId: string,
      name: string,
      patch: WorkspaceTreeRemotePatch,
      asker: TreeFolderAsker,
    ): Promise<WorkspaceTreeRemoteOpRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<WorkspaceTreeRemoteOpRpcResult>(
        binding,
        { ok: false, reason: 'remote-failed', detail: 'remote pass did not run' },
        async () => {
          const result = await runUpdateRemote(ctx, binding, name, patch, asker);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    async removeRemote(workspaceId: string, name: string): Promise<WorkspaceTreeRemoteOpRpcResult> {
      const binding = open.get(workspaceId);
      if (!binding) return { ok: false, reason: 'not-bound' };
      return onChain<WorkspaceTreeRemoteOpRpcResult>(
        binding,
        { ok: false, reason: 'remote-failed', detail: 'remote pass did not run' },
        async () => {
          const result = await runRemoveRemote(ctx, binding, name);
          await ctx.publishGitStatus(binding);
          return result;
        },
      );
    },

    fileDiff(
      workspaceId: string,
      sha: string,
      filePath: string,
      base?: string,
    ): Promise<WorkspaceTreeFileDiffRpcResult> {
      return runFileDiff(ctx, workspaceId, sha, filePath, base);
    },

    commitPatch(workspaceId: string, shas: readonly string[]): Promise<WorkspaceTreeCommitPatchRpcResult> {
      return runCommitPatch(ctx, workspaceId, shas);
    },

    commitParentChanges(workspaceId: string, sha: string): Promise<WorkspaceTreeCommitParentChangesRpcResult> {
      return runCommitParentChanges(ctx, workspaceId, sha);
    },

    commitSignatures(workspaceId: string, shas: readonly string[]): Promise<WorkspaceTreeCommitSignaturesRpcResult> {
      return runCommitSignatures(ctx, workspaceId, shas);
    },

    treeFiles(workspaceId: string): Promise<WorkspaceTreeTreeFilesRpcResult> {
      return runTreeFiles(ctx, workspaceId);
    },

    entityAtPath(workspaceId: string, filePath: string): Promise<WorkspaceTreeEntityAtPathRpcResult> {
      return runEntityAtPath(ctx, workspaceId, filePath);
    },

    entitiesAtCommit(
      workspaceId: string,
      sha: string,
      paths: readonly string[],
    ): Promise<WorkspaceTreeEntitiesAtCommitRpcResult> {
      return runEntitiesAtCommit(ctx, workspaceId, sha, paths);
    },

    gitConsole(workspaceId: string): Promise<WorkspaceTreeGitConsoleRpcResult> {
      return runGitConsole(ctx, workspaceId);
    },

    async setCommitCadence(workspaceId: string, cadence: WorkspaceTreeCommitCadence): Promise<{ ok: boolean }> {
      const next = await ctx.updateBindingRecord(workspaceId, { commitCadence: cadence });
      if (next === null) return { ok: false };
      const binding = open.get(workspaceId);
      if (binding) {
        ctx.applyCadenceTimers(binding);
        await ctx.publishGitStatus(binding);
      }
      return { ok: true };
    },

    async setBypassHooks(workspaceId: string, bypassHooks: boolean): Promise<{ ok: boolean }> {
      const next = await ctx.updateBindingRecord(workspaceId, { bypassHooks });
      if (next === null) return { ok: false };
      const binding = open.get(workspaceId);
      if (binding) await ctx.publishGitStatus(binding);
      return { ok: true };
    },

    notifyAppBlur(): void {
      if (disposed) return;
      for (const binding of open.values()) {
        if ((binding.record.commitCadence ?? 'off') === 'on-blur') ctx.enqueueAutoCommit(binding, 'blur');
      }
    },

    list(): WorkspaceTreeBindingRecord[] {
      return [...records];
    },

    openCount(): number {
      return open.size;
    },

    issues(workspaceId: string): TreeIssue[] {
      const binding = open.get(workspaceId);
      return binding === undefined ? [] : bindingRows(binding);
    },

    headStamp(workspaceId: string): string | null {
      return open.get(workspaceId)?.logHead ?? null;
    },

    async dispose(): Promise<void> {
      disposed = true;
      logTurns.rows.endAll();
      logTurns.locate.endAll();
      logHistories.dispose();
      for (const timer of consoleNotices.values()) clearTimeout(timer);
      consoleNotices.clear();
      for (const binding of [...open.values()]) {
        await closeBinding(ctx, binding);
        await unbindWorkspaceTree(binding.record.rootDir, options.hostId);
      }
    },
  };
}
