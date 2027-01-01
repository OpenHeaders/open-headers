/**
 * `oh.workspaceTree.*` RPC dispatch — the one verb→runtime mapping,
 * shared by every admission posture that fronts the runtime: the
 * daemon spine's local `dispatchRpc` (the caller is the operator by
 * construction) and the admin console's gated wire channel
 * (`oh.daemon.workspaceTree.dispatch`, `daemon.admin`-gated in the
 * peer plane). One implementation, so a verb change can never drift
 * between the local and remote Git surfaces.
 *
 * Refusals return typed reasons the Git card renders as its dialogs;
 * verbs this host does not implement (e.g. the desktop-only native
 * `pickFolder`) answer the uniform `__error` shape so callers degrade
 * with intent.
 */

import type { CommitResolution } from '@openheaders/core/workspace-tree';
import type { ApplyCommitResolution } from './change-answers';
import type { TreeFolderAsker } from './folder-ground';
import type {
  CommitLocalWork,
  WorkspaceTreeCommitCadence,
  WorkspaceTreeLogFilters,
  WorkspaceTreeLogListAsk,
  WorkspaceTreeRuntime,
} from './runtime';

const COMMIT_CADENCE_VALUES: WorkspaceTreeCommitCadence[] = [
  'off',
  'auto',
  'on-blur',
  'every-5m',
  'every-15m',
  'every-30m',
];

export function parseCommitCadence(value: unknown): WorkspaceTreeCommitCadence {
  return COMMIT_CADENCE_VALUES.find((cadence) => cadence === value) ?? 'off';
}

/** True when `type` names a workspace-tree channel this dispatcher owns. */
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The files a resolution may carry — far above any real conflict, well below a flood. */
const APPLY_COMMIT_MAX_RESOLUTION_FILES = 2_000;

/**
 * The `resolution` of an applyCommit, pull or mergeBranch call:
 * undefined when the caller sent none, null when what it sent is not
 * one.
 */
function readApplyCommitResolution(value: unknown): ApplyCommitResolution | undefined | null {
  if (value === undefined) return undefined;
  if (!isRecord(value)) return null;
  const { token, files, side } = value;
  if (typeof token !== 'string') return null;
  // One side for every file, in place of an answer per file.
  if (files === undefined) return side === 'theirs' || side === 'mine' ? { token, side } : null;
  if (side !== undefined || !Array.isArray(files) || files.length > APPLY_COMMIT_MAX_RESOLUTION_FILES) {
    return null;
  }
  const answers: CommitResolution[] = [];
  for (const entry of files) {
    if (!isRecord(entry) || typeof entry.path !== 'string' || typeof entry.content !== 'string') return null;
    answers.push({ path: entry.path, content: entry.content });
  }
  return { token, files: answers };
}

/**
 * The `commitLocal` of a pull, mergeBranch or applyCommit call — the
 * person's word that uncommitted work in the files the pass writes is
 * committed first: undefined when the caller sent none, null when it
 * carries no message.
 */
function readCommitLocalWork(value: unknown): CommitLocalWork | undefined | null {
  if (value === undefined) return undefined;
  if (!isRecord(value) || typeof value.message !== 'string') return null;
  const message = value.message.trim();
  return message.length === 0 ? null : { message };
}

/**
 * The scope of a log call — its `ref`, or its `refs` walked together:
 * undefined when the caller sent neither, null when `refs` is no list
 * of names or rides beside a `ref`.
 */
function readLogScope(ref: unknown, refs: unknown): string[] | undefined | null {
  const one = typeof ref === 'string' && ref.length > 0 ? ref : undefined;
  if (refs === undefined) return one === undefined ? undefined : [one];
  if (one !== undefined || !Array.isArray(refs)) return null;
  return refs.every((name): name is string => typeof name === 'string' && name.length > 0) ? refs : null;
}

/** The row filters of a log call — each field as the runtime's validation takes it, the rest left out. */
function readLogFilters(message: Record<string, unknown>): WorkspaceTreeLogFilters {
  return {
    ...(typeof message.author === 'string' && message.author.length > 0 ? { author: message.author } : {}),
    ...(Array.isArray(message.authors) && message.authors.every((name): name is string => typeof name === 'string')
      ? { authors: message.authors }
      : {}),
    ...(message.authorMe === true ? { authorMe: true } : {}),
    ...(typeof message.since === 'string' && message.since.length > 0 ? { since: message.since } : {}),
    ...(typeof message.until === 'string' && message.until.length > 0 ? { until: message.until } : {}),
    ...(Array.isArray(message.paths) && message.paths.every((path): path is string => typeof path === 'string')
      ? { paths: message.paths }
      : {}),
    ...(message.noMerges === true ? { noMerges: true } : {}),
    ...(message.firstParent === true ? { firstParent: true } : {}),
    ...(message.topoOrder === true ? { topoOrder: true } : {}),
    ...(message.allRefs === true ? { allRefs: true } : {}),
  };
}

/**
 * What a `logRows` or `locateLogRow` call asks to be listed — its scope,
 * its row filters, its text and its folded runs, each as the runtime's
 * validation takes it: null for a `key`, `refs`, `text` or `folds` that
 * is no such shape.
 */
function readLogListAsk(message: Record<string, unknown>): WorkspaceTreeLogListAsk | null {
  const scope = readLogScope(undefined, message.refs);
  if (scope === null) return null;
  if (message.key !== undefined && typeof message.key !== 'string') return null;
  const { text } = message;
  if (text !== undefined && typeof text !== 'string') return null;
  const { folds } = message;
  if (folds !== undefined && !(Array.isArray(folds) && folds.every((sha): sha is string => typeof sha === 'string'))) {
    return null;
  }
  return {
    ...(message.key !== undefined ? { key: message.key } : {}),
    ...(scope !== undefined ? { scope } : {}),
    filters: readLogFilters(message),
    ...(text !== undefined ? { text } : {}),
    ...(message.regex === true ? { regex: true } : {}),
    ...(message.matchCase === true ? { matchCase: true } : {}),
    ...(message.foldAll === true ? { foldAll: true } : {}),
    ...(folds !== undefined ? { folds } : {}),
    ...(message.refresh === true ? { refresh: true } : {}),
    ...(message.files === true ? { files: true } : {}),
  };
}

export function ownsWorkspaceTreeRpc(type: unknown): type is string {
  return typeof type === 'string' && type.startsWith('oh.workspaceTree.');
}

/**
 * `asker` is who the door says is calling. The verbs that take a folder
 * of the host from the caller — bind, adopt, probe — hand it on: where
 * a workspace's folder may stand is asked of it (`folder-ground.ts`).
 * So do the verbs that take a remote's url — the check, add, update:
 * which addresses a caller may name is asked of it too
 * (`git/remote-address.ts`).
 */
export async function dispatchWorkspaceTreeRpc(
  runtime: WorkspaceTreeRuntime | null,
  type: string,
  message: Record<string, unknown>,
  asker: TreeFolderAsker,
): Promise<unknown> {
  // Workspace-tree bindings (the git-sync plan §9 — the settings Git card's
  // host side); refusals return typed reasons the card renders as its
  // four dialogs.
  if (type === 'oh.workspaceTree.bind') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const rootDir = typeof message.rootDir === 'string' ? message.rootDir : '';
    if (!workspaceId || !rootDir || runtime === null) {
      return { ok: false, reason: 'unknown-workspace' };
    }
    return await runtime.bind(workspaceId, rootDir, asker);
  }
  if (type === 'oh.workspaceTree.unbind') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false };
    return await runtime.unbind(workspaceId);
  }
  // Gap K (§3.5 / §5): open a foreign tree as a NEW local workspace —
  // a write (the workspace record is minted), typed refusals.
  if (type === 'oh.workspaceTree.adopt') {
    const rootDir = typeof message.rootDir === 'string' ? message.rootDir : '';
    if (!rootDir || runtime === null) return { ok: false, reason: 'not-a-workspace' };
    return await runtime.adopt(rootDir, asker);
  }
  if (type === 'oh.workspaceTree.probe') {
    const rootDir = typeof message.rootDir === 'string' ? message.rootDir : '';
    if (!rootDir || runtime === null) return { present: false };
    return await runtime.probe(rootDir, asker);
  }
  if (type === 'oh.workspaceTree.list') {
    const bindings = runtime?.list() ?? [];
    return {
      bindings: bindings.map((record) => ({
        ...record,
        issues: runtime?.issues(record.workspaceId) ?? [],
      })),
    };
  }
  // Phase 3 git plane (the git-sync plan §9/§10): the explicit Commit
  // gesture, the git slot feed, and the cadence toggle. The runtime
  // serializes commit passes on the per-binding chain (§8 single
  // actor).
  if (type === 'oh.workspaceTree.commit') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    const commitMessage = typeof message.message === 'string' ? message.message : undefined;
    return await runtime.commit(workspaceId, commitMessage);
  }
  if (type === 'oh.workspaceTree.gitStatus') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) {
      return {
        bound: false,
        git: { available: false, reason: 'missing' },
        repo: false,
        branch: null,
        headSha: null,
        branches: [],
        tags: [],
        refsStamp: null,
        dirtyFiles: null,
        changesStamp: null,
        userIndexBusy: false,
        suggestedMessage: '',
        cadence: 'off',
        bypassHooks: false,
        upstream: null,
        ahead: null,
        behind: null,
        autoPushOnCommit: false,
        forcePush: null,
        shallow: false,
        operation: null,
      };
    }
    return await runtime.gitStatus(workspaceId);
  }
  // Phase 4 pull (§11.4): fetch → mutator merge → two-parent commit,
  // serialized on the same per-binding chain.
  if (type === 'oh.workspaceTree.pull') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    const resolution = readApplyCommitResolution(message.resolution);
    if (resolution === null) return { ok: false, reason: 'resolution-invalid', detail: 'malformed resolution' };
    const commitLocal = readCommitLocalWork(message.commitLocal);
    if (commitLocal === null) return { ok: false, reason: 'commit-failed', detail: 'empty commit message' };
    return await runtime.pull(workspaceId, commitLocal, resolution);
  }
  // Phase 5 push + safety (§3.2 / §16 / §8.2): the explicit Push
  // gesture, the read-only-remote new-branch affordance, the
  // auto-push opt-in, and the force-push trichotomy resolution.
  if (type === 'oh.workspaceTree.push') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    const tags = message.tags === 'all' || message.tags === 'branch' ? message.tags : undefined;
    return await runtime.push(workspaceId, tags);
  }
  if (type === 'oh.workspaceTree.pushNewBranch') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const branch = typeof message.branch === 'string' ? message.branch.trim() : '';
    if (!workspaceId || !branch || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.pushNewBranch(workspaceId, branch);
  }
  if (type === 'oh.workspaceTree.setAutoPushOnCommit') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false };
    return await runtime.setAutoPushOnCommit(workspaceId, message.autoPushOnCommit === true);
  }
  if (type === 'oh.workspaceTree.resolveForcePush') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const choice = message.choice;
    if (!workspaceId || runtime === null || (choice !== 'abandon' && choice !== 'rescue' && choice !== 'reapply')) {
      return { ok: false, reason: 'not-bound' };
    }
    return await runtime.resolveForcePush(workspaceId, choice);
  }
  if (type === 'oh.workspaceTree.setCommitCadence') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const cadence = parseCommitCadence(message.cadence);
    if (!workspaceId || runtime === null) return { ok: false };
    return await runtime.setCommitCadence(workspaceId, cadence);
  }
  if (type === 'oh.workspaceTree.setBypassHooks') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false };
    return await runtime.setBypassHooks(workspaceId, message.bypassHooks === true);
  }
  // Phase 6 branches (§6): switch/create/merge gestures — reached only
  // through an operator-posture dispatch plane (local caller, or the
  // `daemon.admin`-gated wire channel), which IS the §6 admin gating.
  if (type === 'oh.workspaceTree.switchBranch') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const branch = typeof message.branch === 'string' ? message.branch.trim() : '';
    const dirtyAction = message.dirtyAction;
    if (!workspaceId || !branch || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.switchBranch(
      workspaceId,
      branch,
      dirtyAction === 'commit' || dirtyAction === 'stash' || dirtyAction === 'discard' ? dirtyAction : undefined,
    );
  }
  if (type === 'oh.workspaceTree.createBranch') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const branch = typeof message.branch === 'string' ? message.branch.trim() : '';
    if (!workspaceId || !branch || runtime === null) return { ok: false, reason: 'not-bound' };
    const from = typeof message.from === 'string' && message.from.length > 0 ? message.from : undefined;
    return await runtime.createBranch(workspaceId, branch, {
      ...(from !== undefined ? { from } : {}),
      checkout: message.checkout !== false,
      overwrite: message.overwrite === true,
    });
  }
  if (type === 'oh.workspaceTree.createTag') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const name = typeof message.name === 'string' ? message.name.trim() : '';
    const sha = typeof message.sha === 'string' ? message.sha : '';
    if (!workspaceId || !name || !sha || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.createTag(workspaceId, name, sha);
  }
  if (type === 'oh.workspaceTree.deleteTag') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const name = typeof message.name === 'string' ? message.name.trim() : '';
    if (!workspaceId || !name || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.deleteTag(workspaceId, name);
  }
  if (type === 'oh.workspaceTree.pushTag') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const name = typeof message.name === 'string' ? message.name.trim() : '';
    if (!workspaceId || !name || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.pushTag(workspaceId, name);
  }
  if (type === 'oh.workspaceTree.abortOperation') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.abortOperation(workspaceId);
  }
  if (type === 'oh.workspaceTree.deleteBranch') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const branch = typeof message.branch === 'string' ? message.branch.trim() : '';
    if (!workspaceId || !branch || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.deleteBranch(workspaceId, branch);
  }
  if (type === 'oh.workspaceTree.updateBranch') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const branch = typeof message.branch === 'string' ? message.branch.trim() : '';
    if (!workspaceId || !branch || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.updateBranch(workspaceId, branch);
  }
  if (type === 'oh.workspaceTree.fetch') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.fetch(workspaceId);
  }
  if (type === 'oh.workspaceTree.mergeBranch') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const ref = typeof message.ref === 'string' ? message.ref.trim() : '';
    if (!workspaceId || !ref || runtime === null) return { ok: false, reason: 'not-bound' };
    const resolution = readApplyCommitResolution(message.resolution);
    if (resolution === null) return { ok: false, reason: 'resolution-invalid', detail: 'malformed resolution' };
    const commitLocal = readCommitLocalWork(message.commitLocal);
    if (commitLocal === null) return { ok: false, reason: 'commit-failed', detail: 'empty commit message' };
    return await runtime.mergeBranch(workspaceId, ref, commitLocal, resolution);
  }
  if (type === 'oh.workspaceTree.applyCommit') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const sha = typeof message.sha === 'string' ? message.sha : '';
    const mode = message.mode === 'pick' || message.mode === 'revert' ? message.mode : null;
    if (!workspaceId || !sha || mode === null || runtime === null) return { ok: false, reason: 'not-bound' };
    const resolution = readApplyCommitResolution(message.resolution);
    if (resolution === null) return { ok: false, reason: 'resolution-invalid', detail: 'malformed resolution' };
    const commitLocal = readCommitLocalWork(message.commitLocal);
    if (commitLocal === null) return { ok: false, reason: 'commit-failed', detail: 'empty commit message' };
    return await runtime.applyCommit(workspaceId, sha, mode, resolution, commitLocal);
  }
  // Phase 7 history view (§9 / the data-plane topologies design §7.1): pure
  // repo reads — the workspace timeline and the per-path blame answer.
  if (type === 'oh.workspaceTree.log') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    const scope = readLogScope(message.ref, message.refs);
    if (scope === null) return { ok: false, reason: 'invalid-filter' };
    return await runtime.log(
      workspaceId,
      typeof message.limit === 'number' ? message.limit : undefined,
      scope,
      readLogFilters(message),
    );
  }
  // The log over a whole history: a stretch of the rows an ask names,
  // and a commit's place among them. What is no ask refuses here; the
  // runtime refuses what is no list.
  if (type === 'oh.workspaceTree.logRows') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    const ask = readLogListAsk(message);
    if (ask === null || typeof message.from !== 'number' || typeof message.count !== 'number') {
      return { ok: false, reason: 'invalid-filter' };
    }
    return await runtime.logRows(workspaceId, ask, message.from, message.count);
  }
  if (type === 'oh.workspaceTree.locateLogRow') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    const ask = readLogListAsk(message);
    if (ask === null || typeof message.target !== 'string') return { ok: false, reason: 'invalid-filter' };
    return await runtime.locateLogRow(workspaceId, ask, message.target);
  }
  if (type === 'oh.workspaceTree.listRefs') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.listRefs(workspaceId);
  }
  if (type === 'oh.workspaceTree.compareRefs') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const ref = typeof message.ref === 'string' ? message.ref.trim() : '';
    if (!workspaceId || !ref || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.compareRefs(workspaceId, ref);
  }
  if (type === 'oh.workspaceTree.fileDiff') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const sha = typeof message.sha === 'string' ? message.sha : '';
    const filePath = typeof message.path === 'string' ? message.path : '';
    const base = typeof message.base === 'string' ? message.base : undefined;
    if (!workspaceId || !sha || !filePath || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.fileDiff(workspaceId, sha, filePath, base);
  }
  if (type === 'oh.workspaceTree.commitPatch') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const shas = Array.isArray(message.shas)
      ? message.shas.filter((sha): sha is string => typeof sha === 'string')
      : [];
    if (!workspaceId || shas.length === 0 || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.commitPatch(workspaceId, shas);
  }
  if (type === 'oh.workspaceTree.commitParentChanges') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const sha = typeof message.sha === 'string' ? message.sha : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.commitParentChanges(workspaceId, sha);
  }
  if (type === 'oh.workspaceTree.commitSignatures') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    const shas =
      Array.isArray(message.shas) && message.shas.every((sha): sha is string => typeof sha === 'string')
        ? message.shas
        : null;
    if (shas === null) return { ok: false, reason: 'unknown-commit' };
    return await runtime.commitSignatures(workspaceId, shas);
  }
  if (type === 'oh.workspaceTree.treeFiles') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.treeFiles(workspaceId);
  }
  // Commit tool window (§9): the changes-tree read, the working-tree
  // diff, and the user-driven pathspec commit (Amend carve-out with
  // typed refusals; the user's real index is never touched).
  if (type === 'oh.workspaceTree.changes') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.changes(workspaceId, message.includeIgnored === true);
  }
  if (type === 'oh.workspaceTree.workingFileDiff') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const filePath = typeof message.path === 'string' ? message.path : '';
    if (!workspaceId || !filePath || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.workingFileDiff(workspaceId, filePath);
  }
  if (type === 'oh.workspaceTree.userCommit') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const commitMessage = typeof message.message === 'string' ? message.message : '';
    const paths =
      Array.isArray(message.paths) && message.paths.every((path): path is string => typeof path === 'string')
        ? message.paths
        : null;
    if (!workspaceId || paths === null || runtime === null) return { ok: false, reason: 'not-bound' };
    // A text that does not read is refused whole: without it the commit would record more of the file than was chosen.
    const given: unknown[] = Array.isArray(message.contents) ? message.contents : [];
    const contents = given.filter(
      (content): content is { path: string; text: string } =>
        typeof content === 'object' &&
        content !== null &&
        'path' in content &&
        typeof content.path === 'string' &&
        'text' in content &&
        typeof content.text === 'string',
    );
    if ((message.contents !== undefined && !Array.isArray(message.contents)) || contents.length !== given.length) {
      return { ok: false, reason: 'invalid-paths' };
    }
    return await runtime.userCommit(workspaceId, {
      message: commitMessage,
      paths,
      ...(contents.length > 0 ? { contents: contents.map(({ path, text }) => ({ path, text })) } : {}),
      ...(message.amend === true ? { amend: true } : {}),
      ...(message.signOff === true ? { signOff: true } : {}),
      ...(message.bypassHooks === true ? { bypassHooks: true } : {}),
    });
  }
  if (type === 'oh.workspaceTree.ignorePath') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const filePath = typeof message.path === 'string' ? message.path : '';
    const target = message.target;
    if (!workspaceId || !filePath || runtime === null || (target !== 'gitignore' && target !== 'exclude')) {
      return { ok: false, reason: 'not-bound' };
    }
    return await runtime.ignorePath(workspaceId, filePath, target);
  }
  if (type === 'oh.workspaceTree.unignorePath') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const filePath = typeof message.path === 'string' ? message.path : '';
    const target = message.target;
    if (!workspaceId || !filePath || runtime === null || (target !== 'gitignore' && target !== 'exclude')) {
      return { ok: false, reason: 'not-bound' };
    }
    return await runtime.unignorePath(workspaceId, filePath, target);
  }
  if (type === 'oh.workspaceTree.addToVcs' || type === 'oh.workspaceTree.deletePaths') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const paths = Array.isArray(message.paths) ? message.paths.filter((entry) => typeof entry === 'string') : [];
    if (!workspaceId || paths.length === 0 || runtime === null) {
      return type === 'oh.workspaceTree.deletePaths'
        ? { ok: false, reason: 'not-bound', deleted: 0 }
        : { ok: false, reason: 'not-bound' };
    }
    if (type === 'oh.workspaceTree.addToVcs') return await runtime.addToVcs(workspaceId, paths);
    return await runtime.deletePaths(workspaceId, paths);
  }
  if (type === 'oh.workspaceTree.rollbackPaths') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const paths = Array.isArray(message.paths) ? message.paths.filter((entry) => typeof entry === 'string') : [];
    if (!workspaceId || paths.length === 0 || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.rollbackPaths(workspaceId, paths, message.deleteAdded === true);
  }
  if (type === 'oh.workspaceTree.replaceFileText') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const filePath = typeof message.path === 'string' ? message.path : '';
    const { was, text } = message;
    if (!workspaceId || !filePath || runtime === null) return { ok: false, reason: 'not-bound' };
    // A text that does not read is no text to compare the file with, nor one to write.
    if (typeof was !== 'string' || typeof text !== 'string') return { ok: false, reason: 'unknown-path' };
    return await runtime.replaceFileText(workspaceId, filePath, was, text);
  }
  if (type === 'oh.workspaceTree.listRemotes') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.listRemotes(workspaceId);
  }
  if (type === 'oh.workspaceTree.checkRemoteUrl') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const url = typeof message.url === 'string' ? message.url : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.checkRemoteUrl(workspaceId, url, asker);
  }
  if (type === 'oh.workspaceTree.addRemote') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const name = typeof message.name === 'string' ? message.name : '';
    const url = typeof message.url === 'string' ? message.url : '';
    if (!workspaceId || !name || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.addRemote(workspaceId, name, url, asker);
  }
  if (type === 'oh.workspaceTree.updateRemote') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const name = typeof message.name === 'string' ? message.name : '';
    if (!workspaceId || !name || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.updateRemote(
      workspaceId,
      name,
      {
        ...(typeof message.newName === 'string' ? { name: message.newName } : {}),
        ...(typeof message.url === 'string' ? { url: message.url } : {}),
      },
      asker,
    );
  }
  if (type === 'oh.workspaceTree.removeRemote') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const name = typeof message.name === 'string' ? message.name : '';
    if (!workspaceId || !name || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.removeRemote(workspaceId, name);
  }
  if (type === 'oh.workspaceTree.fileLog') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const filePath = typeof message.path === 'string' ? message.path : '';
    if (!workspaceId || !filePath || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.fileLog(workspaceId, filePath, typeof message.limit === 'number' ? message.limit : undefined);
  }
  if (type === 'oh.workspaceTree.entityAtPath') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const filePath = typeof message.path === 'string' ? message.path : '';
    if (!workspaceId || !filePath || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.entityAtPath(workspaceId, filePath);
  }
  if (type === 'oh.workspaceTree.entitiesAtCommit') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    const sha = typeof message.sha === 'string' ? message.sha : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    const paths = Array.isArray(message.paths) ? message.paths : [];
    if (!paths.every((path): path is string => typeof path === 'string')) return { ok: false, reason: 'unknown-path' };
    return await runtime.entitiesAtCommit(workspaceId, sha, paths);
  }
  if (type === 'oh.workspaceTree.gitConsole') {
    const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : '';
    if (!workspaceId || runtime === null) return { ok: false, reason: 'not-bound' };
    return await runtime.gitConsole(workspaceId);
  }
  if (type === 'oh.workspaceTree.appBlur') {
    runtime?.notifyAppBlur();
    return { ok: runtime !== null };
  }
  if (type === 'oh.workspaceTree.appFocus') {
    runtime?.notifyAppFocus();
    return { ok: runtime !== null };
  }
  return { __error: `host: RPC '${type}' is not implemented` };
}
