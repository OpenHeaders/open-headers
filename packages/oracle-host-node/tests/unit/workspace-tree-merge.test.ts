/**
 * In-app branch merge on real tmp repos (the git-sync plan §6 / §10
 * Phase 6): the Phase 4 pull machinery pointed at a LOCAL ref — raw
 * `git merge` is never invoked, an un-diverged current branch
 * fast-forwards, genuine divergence records a two-parent commit with
 * `Co-Authored-By:` trailers, and zero conflict markers ever land.
 * Ends with the §6 teammate-isolation acceptance end-to-end.
 */

import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { MutatorContext } from '@openheaders/core/sync';
import type { EmissionBatch } from '@openheaders/core/sync-builders/mutations/workspace-import-emission';
import type { Collection, Rule, Workspace } from '@openheaders/core/types';
import type { WorkspaceTreeState } from '@openheaders/core/workspace-tree';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createGitExec, type GitRunner } from '../../src/git/git-exec';
import { commitWorkspaceTree, countDirtyFiles, ensureWorkspaceRepo } from '../../src/git/repo';
import type { ApplyCommitResolution } from '../../src/workspace-tree/change-answers';
import { WorkspaceTreeMaterializer } from '../../src/workspace-tree/materializer';
import { type MergeWorkspaceBranchResult, mergeWorkspaceBranch } from '../../src/workspace-tree/merge';
import type { LocalWorkDeps } from '../../src/workspace-tree/pass-writes';
import { listWorkspaceTree } from '../../src/workspace-tree/reader';
import { hashTreeContent, type MaterializedIndex, writeMaterializedIndex } from '../../src/workspace-tree/sidecar';
import { objects } from './_log-history-repo';

const ORG_ID = '019637a2-7b9a-7b9a-8b9a-1234567890ab';
const RULE_FILE = 'rules/api-colapi00/block-probes-aaaaaaaa/rule.yaml';

const IDENTITY_ENV = {
  GIT_AUTHOR_NAME: 'Probe Operator',
  GIT_AUTHOR_EMAIL: 'probe-operator@users.noreply.openheaders.io',
  GIT_COMMITTER_NAME: 'Probe Operator',
  GIT_COMMITTER_EMAIL: 'probe-operator@users.noreply.openheaders.io',
};
const RITA_ENV = {
  GIT_AUTHOR_NAME: 'Remote Rita',
  GIT_AUTHOR_EMAIL: 'rita@openheaders.io',
  GIT_COMMITTER_NAME: 'Remote Rita',
  GIT_COMMITTER_EMAIL: 'rita@openheaders.io',
};

function isolated(base: GitRunner): GitRunner {
  return (args, options) =>
    base(args, {
      ...options,
      env: { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', ...options.env },
    });
}

/** The collection the fixture's rules are in — a leaf is of the tree only inside a container. */
const API: Collection = {
  schemaVersion: 5,
  uid: 'colapi00',
  path: 'rules/api-colapi00',
  name: 'Api',
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
};

function makeWorkspace(): Workspace {
  return { schemaVersion: 5, uid: 'wsaaaaaa', name: 'Probe Workspace', orgId: ORG_ID };
}

function makeRule(uid: string, name: string): Rule {
  return {
    schemaVersion: 5,
    uid,
    path: `${API.path}/${name.toLowerCase().replace(/\s+/g, '-')}-${uid}`,
    name,
    type: 'block',
    enabled: true,
    conditions: [],
    action: {},
  } as Rule;
}

function emptyState(): WorkspaceTreeState {
  return {
    workspace: makeWorkspace(),
    rules: [],
    collections: [API],
    folders: [],
    requests: [],
    grpcRequests: [],
    websocketRequests: [],
    mqttRequests: [],
    graphqlRequests: [],
    requestCollections: [],
    requestFolders: [],
    templates: [],
    templateCollections: [],
    templateFolders: [],
    environments: [],
    workspaceVariables: null,
    vault: null,
    trustedRoots: null,
    specRules: null,
    specs: [],
    mocks: [],
    liveWorkflows: [],
    liveVariables: [],
  };
}

let tmpDir: string;
let local: string;
let state: WorkspaceTreeState;
let hlcMs: number;
let run: GitRunner;
let materializer: WorkspaceTreeMaterializer;

const nextCtx = (): MutatorContext => {
  hlcMs += 1_000;
  return {
    workspaceId: 'wsaaaaaa',
    orgId: ORG_ID,
    hlc: { physicalMs: hlcMs, logical: 0, nodeId: 'node-tree' },
    surfaceId: 'tree',
    deviceId: 'device-a',
  };
};

const raw = (dir: string, ...args: string[]) =>
  run(['--git-dir', path.join(dir, '.git'), '--work-tree', dir, ...args], { cwd: dir });

async function localEdit(dir: string, rel: string, edit: (content: string) => string): Promise<void> {
  const target = path.join(dir, ...rel.split('/'));
  await fs.mkdir(path.dirname(target), { recursive: true });
  let content = '';
  try {
    content = await fs.readFile(target, 'utf-8');
  } catch {
    // new file
  }
  await fs.writeFile(target, edit(content), 'utf-8');
}

let mayCommitLocalWork: boolean;
/** The path sets the pass asked to have committed first, in order. */
let localWorkCommits: string[][];

/** The pass's way to commit local work first — one commit of exactly the paths it names. */
function localWork(rootDir: string): LocalWorkDeps {
  return {
    mayCommitLocalWork,
    commitLocalWork: async ({ tree, paths, indexLock }) => {
      localWorkCommits.push(paths);
      const result = await commitWorkspaceTree({
        run,
        rootDir,
        message: 'Local work',
        identityEnv: IDENTITY_ENV,
        fromTree: tree,
        paths,
        indexLock,
      });
      return result.ok ? { ok: true } : { ok: false, detail: result.detail };
    },
  };
}

function doMerge(
  ref: string,
  applied: EmissionBatch[],
  onApply?: () => void,
  tree: { rootDir: string; materializer: WorkspaceTreeMaterializer } = { rootDir: local, materializer },
  resolution?: ApplyCommitResolution,
): Promise<MergeWorkspaceBranchResult> {
  return mergeWorkspaceBranch({
    run,
    objects,
    rootDir: tree.rootDir,
    ref,
    workspaceUid: 'wsaaaaaa',
    readSnapshot: async () => state,
    nextCtx,
    liveSetEntries: () => [],
    apply: async (batches) => {
      applied.push(...batches);
      onApply?.();
    },
    flush: () => tree.materializer.flush(),
    ...localWork(tree.rootDir),
    identityEnv: IDENTITY_ENV,
    bypassHooks: false,
    ...(resolution !== undefined ? { resolution } : {}),
  });
}

/**
 * Emulate the checkout-reconcile the runtime performs after a branch
 * switch (rung-2 sweep): the tree is truth, so the baseline follows
 * the checked-out bytes. Without this, the materializer's off-baseline
 * guard rightly refuses to touch a tree it did not write.
 */
async function rebaseline(dir: string): Promise<void> {
  const index: MaterializedIndex = {};
  for (const file of (await listWorkspaceTree(dir)).files) {
    index[file.path] = hashTreeContent(file.content);
  }
  await writeMaterializedIndex(dir, index);
}

async function assertNoConflictMarkers(dir: string): Promise<void> {
  const files = await fs.readdir(path.join(dir, 'rules'), { recursive: true });
  for (const entry of files) {
    const target = path.join(dir, 'rules', String(entry));
    const stat = await fs.stat(target);
    if (!stat.isFile()) continue;
    expect(await fs.readFile(target, 'utf-8')).not.toContain('<<<<<<<');
  }
}

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-merge-'));
  local = path.join(tmpDir, 'local');
  state = emptyState();
  state.rules = [makeRule('aaaaaaaa', 'Block probes')];
  hlcMs = 1_000;
  run = isolated(createGitExec());
  mayCommitLocalWork = true;
  localWorkCommits = [];

  await fs.mkdir(local, { recursive: true });
  materializer = new WorkspaceTreeMaterializer({ rootDir: local, readSnapshot: async () => ({ state }) });
  await fs.writeFile(path.join(local, '.gitignore'), '.oh/\n*.secret.yaml\n', 'utf-8');
  await materializer.flush();
  await ensureWorkspaceRepo(run, local);
  await raw(local, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  const initial = await commitWorkspaceTree({
    run,
    rootDir: local,
    message: 'Initial tree',
    identityEnv: IDENTITY_ENV,
  });
  if (!initial.ok || !initial.committed) throw new Error('initial commit failed');
});

afterEach(async () => {
  materializer.dispose();
  await fs.rm(tmpDir, { recursive: true, force: true });
});

/** Commit an edit on a branch under Rita's identity and return to main. */
async function branchEdit(branch: string, message: string): Promise<string> {
  await raw(local, 'checkout', '-q', '-b', branch);
  await localEdit(local, RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (branch)'));
  const committed = await commitWorkspaceTree({ run, rootDir: local, message, identityEnv: RITA_ENV });
  if (!committed.ok || !committed.committed) throw new Error('branch commit failed');
  await raw(local, 'checkout', '-q', 'main');
  return committed.sha;
}

describe('mergeWorkspaceBranch', () => {
  it('an un-diverged current branch fast-forwards to the merged ref — no merge bubble', async () => {
    const branchSha = await branchEdit('local-test', 'Rename on branch');

    const applied: EmissionBatch[] = [];
    const result = await doMerge('local-test', applied, () => {
      state.rules = [{ ...state.rules[0], name: 'Block probes (branch)' } as Rule];
    });
    expect(result).toMatchObject({ ok: true, upToDate: false, sha: branchSha });

    expect(applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body))).toContainEqual({
      kind: 'setField',
      type: 'rule',
      id: 'aaaaaaaa',
      path: 'name',
      value: 'Block probes (branch)',
    });
    const head = await raw(local, 'rev-parse', 'HEAD');
    expect(head.stdout.trim()).toBe(branchSha);
    expect(await countDirtyFiles(run, local)).toBe(0);
    await assertNoConflictMarkers(local);
  });

  it('a diverged merge records a two-parent commit with Co-Authored-By trailers', async () => {
    const branchSha = await branchEdit('local-test', 'Rename on branch');

    // Diverge main: a second rule lands here only.
    state.rules = [...state.rules, makeRule('bbbbbbbb', 'Allow health')];
    await materializer.flush();
    const mainCommit = await commitWorkspaceTree({
      run,
      rootDir: local,
      message: 'Add health rule',
      identityEnv: IDENTITY_ENV,
    });
    if (!mainCommit.ok || !mainCommit.committed) throw new Error('main divergence commit failed');

    const applied: EmissionBatch[] = [];
    const result = await doMerge('local-test', applied, () => {
      state.rules = [{ ...state.rules[0], name: 'Block probes (branch)' } as Rule, state.rules[1]];
    });
    expect(result).toMatchObject({ ok: true, upToDate: false });

    const p1 = await raw(local, 'rev-parse', 'HEAD^1');
    const p2 = await raw(local, 'rev-parse', 'HEAD^2');
    expect(p1.stdout.trim()).toBe(mainCommit.sha);
    expect(p2.stdout.trim()).toBe(branchSha);
    const body = await raw(local, 'log', '-1', '--format=%B');
    expect(body.stdout).toContain("Merge branch 'local-test'");
    expect(body.stdout).toContain('Co-Authored-By: Remote Rita <rita@openheaders.io>');
    // Both sides present in the merged tree.
    const ruleBytes = await fs.readFile(path.join(local, ...RULE_FILE.split('/')), 'utf-8');
    expect(ruleBytes).toContain('name: Block probes (branch)');
    const listing = await raw(local, 'ls-tree', '-r', '--name-only', 'HEAD');
    expect(listing.stdout).toContain('allow-health-bbbbbbbb');
    expect(await countDirtyFiles(run, local)).toBe(0);
    await assertNoConflictMarkers(local);
  });

  it('uncommitted work stays uncommitted across a merge — in a document the merge writes too, answered where both changed one value', async () => {
    const branchSha = await branchEdit('local-test', 'Rename on branch');
    await fs.writeFile(path.join(local, 'scratch.txt'), 'unversioned\n', 'utf-8');
    const status = async (): Promise<string> =>
      (await raw(local, 'status', '--porcelain', '--untracked-files=all')).stdout;

    // Local work in the very document the branch renamed.
    state.rules = [{ ...state.rules[0], name: 'Local name' } as Rule];
    await materializer.flush();
    const before = await status();

    // No question about committing it first — the two names are asked, with nothing written.
    mayCommitLocalWork = false;
    const applied: EmissionBatch[] = [];
    const asked = await doMerge('local-test', applied);
    expect(asked).toMatchObject({ ok: false, reason: 'conflicts', conflicts: [RULE_FILE] });
    if (asked.ok || asked.resolve === undefined) throw new Error('expected files to answer');
    expect(asked.resolve.files[0].mine).toContain('name: Local name');
    expect(applied).toHaveLength(0);
    expect(await status()).toBe(before);

    // Answered with this branch's side: the merge records the other branch's name, the work stays.
    const result = await doMerge('local-test', applied, undefined, undefined, {
      token: asked.resolve.token,
      files: [{ path: RULE_FILE, content: asked.resolve.files[0].mine ?? '' }],
    });
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect(result).not.toHaveProperty('committedLocal');
    expect(localWorkCommits).toEqual([]);
    expect((await raw(local, 'rev-parse', 'HEAD')).stdout.trim()).toBe(branchSha);
    expect(await fs.readFile(path.join(local, ...RULE_FILE.split('/')), 'utf-8')).toContain('name: Local name');
    expect(await status()).toBe(before);
  });

  it('merging an already-contained ref is a clean up-to-date no-op', async () => {
    await raw(local, 'branch', 'stale', 'HEAD');
    const applied: EmissionBatch[] = [];
    const result = await doMerge('stale', applied);
    expect(result).toEqual({ ok: true, upToDate: true });
    expect(applied).toHaveLength(0);
  });

  it('a merge with no common commit lands and names the history as unrelated (§3.4)', async () => {
    // An orphan branch: the same workspace, a root of its own.
    await raw(local, 'checkout', '-q', '--orphan', 'other');
    await localEdit(local, RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (other)'));
    const committed = await commitWorkspaceTree({ run, rootDir: local, message: 'Other root', identityEnv: RITA_ENV });
    if (!committed.ok || !committed.committed) throw new Error('orphan commit failed');
    await raw(local, 'checkout', '-q', 'main');
    await rebaseline(local);

    const applied: EmissionBatch[] = [];
    const result = await doMerge('other', applied, () => {
      state.rules = [{ ...state.rules[0], name: 'Block probes (other)' } as Rule];
    });
    expect(result).toMatchObject({ ok: true, upToDate: false, history: 'unrelated' });
    expect(applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body))).toContainEqual({
      kind: 'setField',
      type: 'rule',
      id: 'aaaaaaaa',
      path: 'name',
      value: 'Block probes (other)',
    });
    const parents = await raw(local, 'log', '-1', '--format=%P');
    expect(parents.stdout.trim().split(/\s+/)).toHaveLength(2);
    await assertNoConflictMarkers(local);
  });

  it('a merge from a shallow clone whose fork point sits behind the boundary names the history as shallow (§3.4)', async () => {
    const branchSha = await branchEdit('feature', 'Rename on feature');
    // Diverge main so the fork point is strictly older than the
    // shallow boundary.
    state.rules = [...state.rules, makeRule('bbbbbbbb', 'Allow health')];
    await materializer.flush();
    const mainCommit = await commitWorkspaceTree({
      run,
      rootDir: local,
      message: 'Add health rule',
      identityEnv: IDENTITY_ENV,
    });
    if (!mainCommit.ok || !mainCommit.committed) throw new Error('main divergence commit failed');

    const bare = path.join(tmpDir, 'remote.git');
    await run(['init', '--bare', bare], { cwd: tmpDir });
    await run(['--git-dir', bare, 'symbolic-ref', 'HEAD', 'refs/heads/main'], { cwd: tmpDir });
    await raw(local, 'remote', 'add', 'origin', bare);
    await raw(local, 'push', '--quiet', 'origin', 'main', 'feature');

    const shallow = path.join(tmpDir, 'shallow');
    const cloned = await run(['clone', '--quiet', '--depth', '1', `file://${bare}`, shallow], { cwd: tmpDir });
    expect(cloned.code).toBe(0);
    // `--depth` implies `--single-branch`: fetch the feature ref by refspec.
    await raw(shallow, 'fetch', '--quiet', 'origin', '+refs/heads/feature:refs/remotes/origin/feature');
    await rebaseline(shallow);
    const shallowMaterializer = new WorkspaceTreeMaterializer({
      rootDir: shallow,
      readSnapshot: async () => ({ state }),
    });
    try {
      const applied: EmissionBatch[] = [];
      const result = await doMerge(
        'origin/feature',
        applied,
        () => {
          state.rules = [{ ...state.rules[0], name: 'Block probes (branch)' } as Rule, state.rules[1]];
        },
        { rootDir: shallow, materializer: shallowMaterializer },
      );
      expect(result).toMatchObject({ ok: true, upToDate: false, history: 'shallow' });
      const parents = await raw(shallow, 'log', '-1', '--format=%P');
      expect(parents.stdout.trim().split(/\s+/)).toEqual([mainCommit.sha, branchSha]);
      // No base ⇒ every foreign file classified as changed, nothing
      // removed: main's own rule survives beside the renamed one.
      const listing = await raw(shallow, 'ls-tree', '-r', '--name-only', 'HEAD');
      expect(listing.stdout).toContain('allow-health-bbbbbbbb');
      const ruleBytes = await fs.readFile(path.join(shallow, ...RULE_FILE.split('/')), 'utf-8');
      expect(ruleBytes).toContain('name: Block probes (branch)');
      await assertNoConflictMarkers(shallow);
    } finally {
      shallowMaterializer.dispose();
    }
  });

  it('refuses an unknown ref and a self-merge', async () => {
    expect(await doMerge('no-such-branch', [])).toMatchObject({ ok: false, reason: 'unknown-ref' });
    expect(await doMerge('main', [])).toMatchObject({ ok: false, reason: 'self-merge' });
  });

  it('refuses a ref whose tree claims another workspace identity', async () => {
    await raw(local, 'checkout', '-q', '-b', 'impostor');
    await localEdit(local, 'workspace.yaml', (content) => content.replace('wsaaaaaa', 'wszzzzzz'));
    const committed = await commitWorkspaceTree({
      run,
      rootDir: local,
      message: 'Claim another identity',
      identityEnv: RITA_ENV,
    });
    if (!committed.ok || !committed.committed) throw new Error('impostor commit failed');
    await raw(local, 'checkout', '-q', 'main');

    expect(await doMerge('impostor', [])).toMatchObject({ ok: false, reason: 'identity-mismatch', detail: 'wszzzzzz' });
  });

  it('the §6 teammate scenario end-to-end: isolated branch, pull main in on demand, merge back clean', async () => {
    // A shared remote + a teammate clone.
    const bare = path.join(tmpDir, 'remote.git');
    const peer = path.join(tmpDir, 'peer');
    await run(['init', '--bare', bare], { cwd: tmpDir });
    await run(['--git-dir', bare, 'symbolic-ref', 'HEAD', 'refs/heads/main'], { cwd: tmpDir });
    await raw(local, 'remote', 'add', 'origin', bare);
    await raw(local, 'push', '--quiet', '-u', 'origin', 'main');
    await run(['clone', '--quiet', bare, peer], { cwd: tmpDir });

    // Branch off main and edit in isolation (engine commit on the branch).
    await raw(local, 'checkout', '-q', '-b', 'local-test');
    state.rules = [{ ...state.rules[0], name: 'Block probes (mine)' } as Rule];
    await materializer.flush();
    const branchCommit = await commitWorkspaceTree({
      run,
      rootDir: local,
      message: 'My branch edit',
      identityEnv: IDENTITY_ENV,
    });
    if (!branchCommit.ok || !branchCommit.committed) throw new Error('branch commit failed');

    // The teammate pushes to main — the branch must not see it yet.
    const peerState = emptyState();
    peerState.rules = [makeRule('aaaaaaaa', 'Block probes'), makeRule('bbbbbbbb', 'Allow health')];
    const peerMaterializer = new WorkspaceTreeMaterializer({
      rootDir: peer,
      readSnapshot: async () => ({ state: peerState }),
    });
    await peerMaterializer.flush();
    peerMaterializer.dispose();
    const peerCommit = await commitWorkspaceTree({
      run,
      rootDir: peer,
      message: 'Teammate adds health rule',
      identityEnv: RITA_ENV,
    });
    if (!peerCommit.ok || !peerCommit.committed) throw new Error('peer commit failed');
    const pushed = await raw(peer, 'push', '--quiet', 'origin', 'main');
    if (pushed.code !== 0) throw new Error(`peer push failed: ${pushed.stderr}`);

    await raw(local, 'fetch', '--quiet', 'origin');
    const branchTip = await raw(local, 'rev-parse', 'refs/heads/local-test');
    expect(branchTip.stdout.trim()).toBe(branchCommit.sha);

    // Pull main into the branch on demand = merge origin/main here.
    const applied: EmissionBatch[] = [];
    const pulledIn = await doMerge('origin/main', applied, () => {
      state.rules = [state.rules[0], makeRule('bbbbbbbb', 'Allow health')];
    });
    expect(pulledIn).toMatchObject({ ok: true, upToDate: false });
    const mergeParents = await raw(local, 'log', '-1', '--format=%P');
    expect(mergeParents.stdout.trim().split(/\s+/)).toEqual([branchCommit.sha, peerCommit.sha]);
    await assertNoConflictMarkers(local);

    // Merge back: switch to main and reconcile tree-wins (the switch
    // pass's sweep — tree is truth, engine and baseline follow), then
    // merge the branch — main has no commits of its own, so this is a
    // clean fast-forward.
    await raw(local, 'checkout', '-q', 'main');
    state = emptyState();
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await rebaseline(local);
    const mergedBack = await doMerge('local-test', [], () => {
      state.rules = [
        { ...makeRule('aaaaaaaa', 'Block probes'), name: 'Block probes (mine)' } as Rule,
        makeRule('bbbbbbbb', 'Allow health'),
      ];
    });
    expect(mergedBack).toMatchObject({ ok: true, upToDate: false });
    const mainTip = await raw(local, 'rev-parse', 'HEAD');
    const branchTipAfter = await raw(local, 'rev-parse', 'refs/heads/local-test');
    expect(mainTip.stdout.trim()).toBe(branchTipAfter.stdout.trim());

    // The merged history is a clean two-parent story: exactly one
    // merge commit, both line edits present.
    const merges = await raw(local, 'log', '--merges', '--format=%H');
    expect(merges.stdout.trim().split('\n').filter(Boolean)).toHaveLength(1);
    const ruleBytes = await fs.readFile(path.join(local, ...RULE_FILE.split('/')), 'utf-8');
    expect(ruleBytes).toContain('name: Block probes (mine)');
    const listing = await raw(local, 'ls-tree', '-r', '--name-only', 'HEAD');
    expect(listing.stdout).toContain('allow-health-bbbbbbbb');
    expect(await countDirtyFiles(run, local)).toBe(0);
    await assertNoConflictMarkers(local);
  });
});
