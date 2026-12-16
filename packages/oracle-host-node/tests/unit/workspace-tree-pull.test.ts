/**
 * Pull pass on real tmp repos + a bare "remote" (the git-sync plan §10
 * Phase 4; §11.4 as ratified S6): foreign commits converge through the
 * mutator seam as virtual batches, the engine-written tree is recorded
 * as a TWO-PARENT merge commit with `Co-Authored-By:` trailers, and
 * `git merge` is never invoked. Also pins the §3.3 in-progress-op
 * refusal, the identity guard, the no-upstream refusal, and the §13.3
 * quarantine posture for schema-invalid foreign documents — and for a
 * foreign document file too large to read, which lands by checkout. The last
 * describe pins the files no entity stands behind: the peer's change
 * to one lands on disk before the pull is recorded, a file both sides
 * changed keeps its local bytes and is named, and a request's body and
 * script ride the foreign read with their manifest. The secret-rows
 * describe pins the gitignored half of an environment: a peer's edit
 * to another variable leaves the local secret rows alone, and a secret
 * row the peer added, renamed or removed follows the committed
 * template with the local value kept. The uncommitted-work describe
 * pins what the pull records: its own files and no other — work
 * elsewhere stays uncommitted across a fast-forward and a merge, work
 * in a document the pull writes stays uncommitted too (the commit holds
 * the document without it), and work the commit cannot be read without
 * — an own file, a document the branch's commits and the peer both
 * changed in one value — is asked about and committed first, alone.
 * The change-over-the-branch describe pins the merge itself: the
 * foreign history's change is laid over the branch value by value — an
 * edit of each side to one document keeps both, a value both changed is
 * asked about with nothing written and recorded as answered.
 */

import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { MutatorContext } from '@openheaders/core/sync';
import type { EmissionBatch } from '@openheaders/core/sync-builders/mutations/workspace-import-emission';
import type { Collection, Request, Rule, Spec, Variable, Workspace } from '@openheaders/core/types';
import { SPEC_RULES_FILE, TREE_FILE_MAX_BYTES, type WorkspaceTreeState } from '@openheaders/core/workspace-tree';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createGitExec, type GitRunner } from '../../src/git/git-exec';
import { commitWorkspaceTree, countDirtyFiles, ensureWorkspaceRepo, resolveUpstream } from '../../src/git/repo';
import type { ApplyCommitResolution, ApplyCommitResolve } from '../../src/workspace-tree/change-answers';
import { TREE_HELD_DETAIL, WorkspaceTreeMaterializer } from '../../src/workspace-tree/materializer';
import type { LocalWorkDeps } from '../../src/workspace-tree/pass-writes';
import { type PullWorkspaceTreeResult, pullWorkspaceTree } from '../../src/workspace-tree/pull';
import { readQuarantineIndex } from '../../src/workspace-tree/sidecar';
import { countedObjects, objects } from './_log-history-repo';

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
let peer: string;
let bare: string;
let state: WorkspaceTreeState;
let hlcMs: number;
let run: GitRunner;
let materializer: WorkspaceTreeMaterializer;
/** The gits `doPull` reads its commits through. */
let batches: ReturnType<typeof countedObjects>;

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

async function peerEdit(rel: string, edit: (content: string) => string): Promise<void> {
  const target = path.join(peer, ...rel.split('/'));
  await fs.mkdir(path.dirname(target), { recursive: true });
  let content = '';
  try {
    content = await fs.readFile(target, 'utf-8');
  } catch {
    // new file
  }
  await fs.writeFile(target, edit(content), 'utf-8');
}

async function peerCommitPush(message: string): Promise<string> {
  const result = await commitWorkspaceTree({ run, rootDir: peer, message, identityEnv: RITA_ENV });
  if (!result.ok || !result.committed) throw new Error('peer commit failed');
  const pushed = await raw(peer, 'push', '--quiet', 'origin', 'main');
  if (pushed.code !== 0) throw new Error(`peer push failed: ${pushed.stderr}`);
  return result.sha;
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

function doPull(
  applied: EmissionBatch[],
  onApply?: () => void,
  lastSyncedRemoteSha?: string,
  resolution?: ApplyCommitResolution,
): Promise<PullWorkspaceTreeResult> {
  return pullWorkspaceTree({
    run,
    objects: batches.open,
    rootDir: local,
    workspaceUid: 'wsaaaaaa',
    readSnapshot: async () => state,
    nextCtx,
    liveSetEntries: () => [],
    apply: async (emitted) => {
      applied.push(...emitted);
      onApply?.();
    },
    flush: () => materializer.flush(),
    ...localWork(local),
    identityEnv: IDENTITY_ENV,
    bypassHooks: false,
    ...(lastSyncedRemoteSha !== undefined ? { lastSyncedRemoteSha } : {}),
    ...(resolution !== undefined ? { resolution } : {}),
  });
}

/** The files a pull refused `conflicts` with, and the token to answer them under. */
function filesToAnswer(result: PullWorkspaceTreeResult): ApplyCommitResolve {
  if (result.ok || result.reason !== 'conflicts' || result.resolve === undefined) {
    throw new Error(`expected files to answer, got ${JSON.stringify(result)}`);
  }
  return result.resolve;
}

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-pull-'));
  local = path.join(tmpDir, 'local');
  peer = path.join(tmpDir, 'peer');
  bare = path.join(tmpDir, 'remote.git');
  state = emptyState();
  state.rules = [makeRule('aaaaaaaa', 'Block probes')];
  hlcMs = 1_000;
  batches = countedObjects();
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
  await run(['init', '--bare', bare], { cwd: tmpDir });
  await run(['--git-dir', bare, 'symbolic-ref', 'HEAD', 'refs/heads/main'], { cwd: tmpDir });
  await raw(local, 'remote', 'add', 'origin', bare);
  await raw(local, 'push', '--quiet', '-u', 'origin', 'main');
  await run(['clone', '--quiet', bare, peer], { cwd: tmpDir });
});

afterEach(async () => {
  materializer.dispose();
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('pullWorkspaceTree', () => {
  it('reads the foreign head, the merge base and HEAD through one git, and lets it go before anything is applied', async () => {
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    await peerCommitPush('Rename rule');

    const heldAtApply: number[] = [];
    const result = await doPull([], () => {
      heldAtApply.push(batches.held());
      state.rules = [{ ...state.rules[0], name: 'Block probes (peer)' } as Rule];
    });
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect([batches.opened(), heldAtApply, batches.held()]).toEqual([1, [0], 0]);
  });

  it('an un-diverged pull converges through the mutators and fast-forwards — no merge bubble', async () => {
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    const foreignSha = await peerCommitPush('Rename rule');

    const applied: EmissionBatch[] = [];
    const result = await doPull(applied, () => {
      state.rules = [{ ...state.rules[0], name: 'Block probes (peer)' } as Rule];
    });
    expect(result).toMatchObject({ ok: true, upToDate: false, sha: foreignSha });

    expect(applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body))).toContainEqual({
      kind: 'setField',
      type: 'rule',
      id: 'aaaaaaaa',
      path: 'name',
      value: 'Block probes (peer)',
    });

    // Plain-git pull semantics: HEAD IS the foreign head, no new commit.
    const head = await raw(local, 'rev-parse', 'HEAD');
    expect(head.stdout.trim()).toBe(foreignSha);

    const onDisk = await fs.readFile(path.join(local, ...RULE_FILE.split('/')), 'utf-8');
    expect(onDisk).toContain('name: Block probes (peer)');
    expect(await countDirtyFiles(run, local)).toBe(0);
    expect((await resolveUpstream(run, local))?.behind).toBe(0);
  });

  it('an index another git process is writing refuses the pull before anything is written — it goes through once free', async () => {
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    const foreignSha = await peerCommitPush('Rename rule');
    const headBefore = (await raw(local, 'rev-parse', 'HEAD')).stdout.trim();
    const lock = path.join(local, '.git', 'index.lock');
    await fs.writeFile(lock, '', { flag: 'wx' });

    const applied: EmissionBatch[] = [];
    const refused = await doPull(applied);
    expect(refused).toMatchObject({ ok: false, reason: 'index-locked' });
    expect(applied).toHaveLength(0);
    expect((await raw(local, 'rev-parse', 'HEAD')).stdout.trim()).toBe(headBefore);
    expect(await fs.readFile(path.join(local, ...RULE_FILE.split('/')), 'utf-8')).not.toContain('(peer)');
    await fs.rm(lock);

    const result = await doPull(applied, () => {
      state.rules = [{ ...state.rules[0], name: 'Block probes (peer)' } as Rule];
    });
    expect(result).toMatchObject({ ok: true, upToDate: false, sha: foreignSha });
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it('a diverged pull records a two-parent merge with Co-Authored-By trailers', async () => {
    // Local divergence: a commit here that never reached the remote
    // (the shape the runtime's pre-pull local commit produces).
    await fs.writeFile(path.join(local, 'NOTES.md'), '# local notes\n', 'utf-8');
    const localCommit = await commitWorkspaceTree({
      run,
      rootDir: local,
      message: 'Local notes',
      identityEnv: IDENTITY_ENV,
    });
    if (!localCommit.ok || !localCommit.committed) throw new Error('local divergence commit failed');

    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    const foreignSha = await peerCommitPush('Rename rule');

    const applied: EmissionBatch[] = [];
    const result = await doPull(applied, () => {
      state.rules = [{ ...state.rules[0], name: 'Block probes (peer)' } as Rule];
    });
    expect(result).toMatchObject({ ok: true, upToDate: false });

    const p1 = await raw(local, 'rev-parse', 'HEAD^1');
    const p2 = await raw(local, 'rev-parse', 'HEAD^2');
    expect(p1.stdout.trim()).toBe(localCommit.sha);
    expect(p2.stdout.trim()).toBe(foreignSha);
    const body = await raw(local, 'log', '-1', '--format=%B');
    expect(body.stdout).toContain('Merge origin/main');
    expect(body.stdout).toContain('Co-Authored-By: Remote Rita <rita@openheaders.io>');
    expect(await countDirtyFiles(run, local)).toBe(0);
    expect((await resolveUpstream(run, local))?.behind).toBe(0);
  });

  it('a second pull with nothing new is a clean no-op', async () => {
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    await peerCommitPush('Rename rule');
    const applied: EmissionBatch[] = [];
    await doPull(applied, () => {
      state.rules = [{ ...state.rules[0], name: 'Block probes (peer)' } as Rule];
    });

    const again: EmissionBatch[] = [];
    const result = await doPull(again);
    expect(result).toMatchObject({ ok: true, upToDate: true, issues: [] });
    expect(again).toHaveLength(0);
  });

  it('a foreign deletion tombstones and the merged tree drops the file', async () => {
    await fs.rm(path.join(peer, 'rules'), { recursive: true });
    await peerCommitPush('Delete rule');

    const applied: EmissionBatch[] = [];
    const result = await doPull(applied, () => {
      state.rules = [];
    });
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect(applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body))).toContainEqual(
      expect.objectContaining({ kind: 'delete', type: 'rule', id: 'aaaaaaaa' }),
    );
    await expect(fs.access(path.join(local, ...RULE_FILE.split('/')))).rejects.toThrow();
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it('a schema-invalid foreign document quarantines: engine untouched, foreign bytes on disk, issue reported', async () => {
    await peerEdit(RULE_FILE, () => 'schemaVersion: 5\nuid: [broken\n');
    await peerCommitPush('Break the rule file');

    const applied: EmissionBatch[] = [];
    const result = await doPull(applied);
    expect(result).toMatchObject({ ok: true, upToDate: false });
    if (!result.ok || result.upToDate) return;
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].path).toBe(RULE_FILE);
    expect(applied).toHaveLength(0);
    expect(state.rules[0].name).toBe('Block probes');

    const onDisk = await fs.readFile(path.join(local, ...RULE_FILE.split('/')), 'utf-8');
    expect(onDisk).toBe('schemaVersion: 5\nuid: [broken\n');

    // Off-baseline: the materializer's rung-2 guard keeps protecting
    // the quarantined bytes on every later flush.
    await materializer.flush();
    await expect(fs.readFile(path.join(local, ...RULE_FILE.split('/')), 'utf-8')).resolves.toBe(
      'schemaVersion: 5\nuid: [broken\n',
    );
  });

  it('a foreign fix heals the quarantine: bytes land on disk, issue clears, tree ends clean', async () => {
    await peerEdit(RULE_FILE, () => 'schemaVersion: 5\nuid: [broken\n');
    await peerCommitPush('Break the rule file');
    const broken = await doPull([]);
    expect(broken).toMatchObject({ ok: true, upToDate: false });

    // The peer restores a valid document (with a fresh edit riding it).
    await raw(peer, 'checkout', 'HEAD~1', '--', RULE_FILE);
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (fixed)'));
    await peerCommitPush('Fix the rule file');

    const applied: EmissionBatch[] = [];
    const result = await doPull(applied, () => {
      state.rules = [{ ...state.rules[0], name: 'Block probes (fixed)' } as Rule];
    });
    expect(result).toMatchObject({ ok: true, upToDate: false, issues: [] });
    expect(applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body))).toContainEqual(
      expect.objectContaining({ kind: 'setField', type: 'rule', id: 'aaaaaaaa', path: 'name' }),
    );

    // The healed foreign truth supersedes the engine's own quarantine
    // write — the fixed bytes reach the disk (without the quarantine
    // record the rung-2 guard would protect the broken bytes forever).
    const onDisk = await fs.readFile(path.join(local, ...RULE_FILE.split('/')), 'utf-8');
    expect(onDisk).toContain('name: Block probes (fixed)');
    expect(onDisk).not.toContain('[broken');
    expect(await countDirtyFiles(run, local)).toBe(0);

    // Re-adopted into the baseline: later flushes treat the file as
    // engine-owned again (no stale write-guard residue).
    await materializer.flush();
    await expect(fs.readFile(path.join(local, ...RULE_FILE.split('/')), 'utf-8')).resolves.toContain(
      'name: Block probes (fixed)',
    );
  });

  describe('a link the foreign side left where a quarantined document lands', () => {
    const BROKEN = 'schemaVersion: 5\nuid: [broken\n';
    const OWNERS = 'as its owner left it\n';
    const PEERS = 'the peer’s bytes\n';
    let outside: string;
    const victim = (): Promise<string> => fs.readFile(path.join(outside, 'victim.txt'), 'utf-8');
    const kindOf = async (rel: string): Promise<'link' | 'file' | 'directory' | 'nothing'> => {
      const entry = await fs.lstat(path.join(local, ...rel.split('/'))).catch(() => null);
      if (entry === null) return 'nothing';
      return entry.isSymbolicLink() ? 'link' : entry.isDirectory() ? 'directory' : 'file';
    };

    beforeEach(async () => {
      outside = path.join(tmpDir, 'outside');
      await fs.mkdir(outside);
      await fs.writeFile(path.join(outside, 'victim.txt'), OWNERS, 'utf-8');
    });

    it('at the file: nothing is written outside the folder — the foreign file takes the link’s place, recorded', async () => {
      await fs.mkdir(path.join(peer, 'notes'));
      await fs.symlink(path.join(outside, 'victim.txt'), path.join(peer, 'notes', 'evil'));
      await peerCommitPush('Notes');
      expect(await doPull([])).toMatchObject({ ok: true, upToDate: false });
      expect(await kindOf('notes/evil')).toBe('link');

      await fs.rm(path.join(peer, 'notes', 'evil'));
      await peerEdit('notes/evil', () => PEERS);
      await peerEdit('notes/rule.yaml', () => BROKEN);
      await peerCommitPush('A rule beside it');
      expect(await doPull([])).toMatchObject({ ok: true, upToDate: false });

      expect(await victim()).toBe(OWNERS);
      expect(await kindOf('notes/evil')).toBe('file');
      expect(await fs.readFile(path.join(local, 'notes', 'evil'), 'utf-8')).toBe(PEERS);
      expect(Object.keys(await readQuarantineIndex(local)).sort()).toEqual(['notes/evil', 'notes/rule.yaml']);
      expect(await countDirtyFiles(run, local)).toBe(0);
    });

    it('at its directory: nothing is written outside the folder — a directory takes the link’s place', async () => {
      await fs.symlink(outside, path.join(peer, 'notes'));
      await peerCommitPush('Notes');
      expect(await doPull([])).toMatchObject({ ok: true, upToDate: false });
      expect(await kindOf('notes')).toBe('link');

      await fs.rm(path.join(peer, 'notes'));
      await peerEdit('notes/victim.txt', () => PEERS);
      await peerEdit('notes/rule.yaml', () => BROKEN);
      await peerCommitPush('A rule in it');
      expect(await doPull([])).toMatchObject({ ok: true, upToDate: false });

      expect(await victim()).toBe(OWNERS);
      expect(await fs.readdir(outside)).toEqual(['victim.txt']);
      expect(await kindOf('notes')).toBe('directory');
      expect(await fs.readFile(path.join(local, 'notes', 'victim.txt'), 'utf-8')).toBe(PEERS);
      expect(await countDirtyFiles(run, local)).toBe(0);
    });

    it('a link the foreign commit itself holds at such a path lands as a link — not read through, not recorded', async () => {
      await fs.mkdir(path.join(peer, 'notes'));
      await fs.symlink(path.join(outside, 'victim.txt'), path.join(peer, 'notes', 'evil'));
      await peerEdit('notes/rule.yaml', () => BROKEN);
      await peerCommitPush('A link beside a rule');
      expect(await doPull([])).toMatchObject({ ok: true, upToDate: false });

      expect(await kindOf('notes/evil')).toBe('link');
      expect(await victim()).toBe(OWNERS);
      expect(Object.keys(await readQuarantineIndex(local))).toEqual(['notes/rule.yaml']);
    });
  });

  it('a file of the user’s own beside a quarantined root document is not the quarantine’s to land: the local file stands', async () => {
    // Not text, so both sides' change of it is not a file to answer: the own-files rule keeps the local one.
    await peerEdit('logo.bin', () => 'base\0');
    await peerCommitPush('A logo');
    expect(await doPull([])).toMatchObject({ ok: true, upToDate: false });

    await fs.writeFile(path.join(local, 'logo.bin'), 'mine\0', 'utf-8');
    await peerEdit('logo.bin', () => 'theirs\0');
    await peerEdit('workspace-vars.yaml', () => '[broken\n');
    await peerCommitPush('The logo, and a root document that does not read');
    const result = await doPull([]);

    expect(result).toMatchObject({ ok: true, upToDate: false, keptLocal: ['logo.bin'] });
    expect(await fs.readFile(path.join(local, 'logo.bin'), 'utf-8')).toBe('mine\0');
    expect(await fs.readFile(path.join(local, 'workspace-vars.yaml'), 'utf-8')).toBe('[broken\n');
  });

  describe('a foreign document file too large to read', () => {
    const SPEC_FILE = 'specs/pets-ssssssss/spec.yaml';
    const SPEC_INDEX = 'specs/pets-ssssssss/index.yaml';
    const SPEC_YAML =
      'schemaVersion: 5\nuid: ssssssss\nname: Pets\nformat: openapi-3.1\nrootFileUid: ffffffff\nfiles:\n  - uid: ffffffff\n    fileName: index.yaml\n';
    const SMALL = 'openapi: 3.1.0\n';
    const SPEC: Spec = {
      schemaVersion: 5,
      uid: 'ssssssss',
      path: 'specs/pets-ssssssss',
      name: 'Pets',
      format: 'openapi-3.1',
      rootFileUid: 'ffffffff',
      files: [{ uid: 'ffffffff', fileName: 'index.yaml', content: SMALL }],
    };
    const ROWS = [
      { path: SPEC_INDEX, message: 'larger than 16 MB — skipped' },
      { path: SPEC_FILE, message: '"index.yaml" was not read — skipped' },
    ];
    const inLocal = (rel: string): string => path.join(local, ...rel.split('/'));
    const renameTheRule = (): void => {
      state.rules = [{ ...state.rules[0], name: 'Block probes (peer)' } as Rule];
    };

    /** The peer adds a spec whose file is one byte over the limit and renames the rule, in one push. */
    async function peerPushesTheLargeSpec(): Promise<string> {
      await peerEdit(SPEC_FILE, () => SPEC_YAML);
      await peerEdit(SPEC_INDEX, () => '#'.repeat(TREE_FILE_MAX_BYTES + 1));
      await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
      return peerCommitPush('Add a spec with a large file, rename the rule');
    }

    it('its document is skipped with a row at the file, the file lands as the peer wrote it, and the rest of the pull is taken', async () => {
      const foreignSha = await peerPushesTheLargeSpec();

      const applied: EmissionBatch[] = [];
      const result = await doPull(applied, renameTheRule);
      expect(result).toMatchObject({ ok: true, upToDate: false, sha: foreignSha, issues: ROWS });

      const bodies = applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body));
      expect(bodies).toContainEqual(expect.objectContaining({ type: 'rule', id: 'aaaaaaaa', path: 'name' }));
      expect(bodies.filter((body) => body.type === 'spec')).toEqual([]);

      // The pull recorded nothing over the peer's file: the branch is the peer's head, the tree clean.
      expect((await fs.stat(inLocal(SPEC_INDEX))).size).toBe(TREE_FILE_MAX_BYTES + 1);
      expect((await raw(local, 'rev-parse', 'HEAD')).stdout.trim()).toBe(foreignSha);
      expect(await countDirtyFiles(run, local)).toBe(0);
    });

    it('a later, smaller file takes its place: the document is taken in and the tree ends clean', async () => {
      await peerPushesTheLargeSpec();
      expect(await doPull([], renameTheRule)).toMatchObject({ ok: true, upToDate: false });

      await peerEdit(SPEC_INDEX, () => SMALL);
      await peerCommitPush('The spec file small again');
      const applied: EmissionBatch[] = [];
      const result = await doPull(applied, () => {
        state.specs = [SPEC];
      });
      expect(result).toMatchObject({ ok: true, upToDate: false, issues: [] });
      expect(applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body))).toContainEqual(
        expect.objectContaining({ kind: 'create', type: 'spec', id: 'ssssssss' }),
      );

      // The file that landed by checkout was recorded as the pass's own, so the flush may write over it.
      await expect(fs.readFile(inLocal(SPEC_INDEX), 'utf-8')).resolves.toBe(SMALL);
      expect(await countDirtyFiles(run, local)).toBe(0);
    });

    it('a landing git refuses fails the pull — the branch is not moved over a file left at its local bytes', async () => {
      await peerPushesTheLargeSpec();
      const head = (await raw(local, 'rev-parse', 'HEAD')).stdout.trim();
      const git = run;
      run = (args, options) =>
        args.includes('checkout')
          ? Promise.resolve({ code: 1, stdout: '', stderr: 'checkout refused', spawnFailed: false, timedOut: false })
          : git(args, options);

      expect(await doPull([], renameTheRule)).toMatchObject({
        ok: false,
        reason: 'commit-failed',
        detail: 'checkout refused',
      });
      expect((await raw(local, 'rev-parse', 'HEAD')).stdout.trim()).toBe(head);
    });

    it('while the branch’s own commit holds such a file, uncommitted work in a document the pull writes is asked about, not carried', async () => {
      await peerPushesTheLargeSpec();
      expect(await doPull([], renameTheRule)).toMatchObject({ ok: true, upToDate: false });

      await peerEdit(RULE_FILE, (content) => content.replace('enabled: true', 'enabled: false'));
      await peerCommitPush('Disable the rule');
      state.rules = [{ ...state.rules[0], name: 'Block probes (mine)' } as Rule];
      await materializer.flush();
      mayCommitLocalWork = false;

      // HEAD's own tree does not read whole, so no document is recorded without its uncommitted work.
      expect(await doPull([])).toMatchObject({ ok: false, reason: 'local-changes', localChanges: [RULE_FILE] });
    });
  });

  it('a foreign leaf under a new collection whose manifest does not read quarantines with it; the manifest fixed, both are taken in', async () => {
    const manifest = 'rules/fresh-colnew00/_collection.yaml';
    const leaf = 'rules/fresh-colnew00/hand-made-cccccccc/rule.yaml';
    const leafYaml =
      'schemaVersion: 5\nuid: cccccccc\nname: Hand made\ntype: block\nenabled: true\nconditions: []\naction: {}\n';
    await peerEdit(manifest, () => 'schemaVersion: 5\nuid: [broken\n');
    await peerEdit(leaf, () => leafYaml);
    await peerCommitPush('A collection that does not read');

    const applied: EmissionBatch[] = [];
    const first = await doPull(applied);
    expect(first).toMatchObject({
      ok: true,
      upToDate: false,
      issues: [
        { path: manifest },
        { path: leaf, message: 'rule inside no collection or folder of the workspace — skipped' },
      ],
    });
    expect(applied).toEqual([]);
    await expect(fs.readFile(path.join(local, ...leaf.split('/')), 'utf-8')).resolves.toBe(leafYaml);
    expect(await countDirtyFiles(run, local)).toBe(0);

    // The peer fixes the manifest and nothing else: the leaf did not
    // change, and is the change's all the same — the workspace can hold
    // it now.
    await peerEdit(manifest, () => 'schemaVersion: 5\nuid: colnew00\nname: Fresh\nvariables: []\n');
    await peerCommitPush('Fix the collection');
    const fresh: Collection = { ...API, uid: 'colnew00', path: 'rules/fresh-colnew00', name: 'Fresh' };
    const read: EmissionBatch[] = [];
    const second = await doPull(read, () => {
      state.collections = [API, fresh];
      state.rules = [
        ...state.rules,
        { ...makeRule('cccccccc', 'Hand made'), path: `${fresh.path}/hand-made-cccccccc` },
      ];
    });
    expect(second).toMatchObject({ ok: true, upToDate: false, issues: [] });
    const bodies = read.flatMap((entry) => entry.batch.mutations.map((m) => m.body));
    expect(bodies).toContainEqual(expect.objectContaining({ kind: 'create', type: 'collection', id: 'colnew00' }));
    expect(bodies).toContainEqual(expect.objectContaining({ kind: 'create', type: 'rule', id: 'cccccccc' }));
    expect(bodies).toContainEqual(
      expect.objectContaining({
        kind: 'addToSet',
        type: 'collection',
        id: 'colnew00',
        path: 'items',
        itemId: 'cccccccc',
      }),
    );

    await materializer.flush();
    await expect(fs.readFile(path.join(local, ...leaf.split('/')), 'utf-8')).resolves.toContain('uid: cccccccc');
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it('a foreign rule under a held collection whose manifest the peer broke is taken in on it, and the branch keeps its file', async () => {
    const manifest = `${API.path}/_collection.yaml`;
    const leaf = `${API.path}/hand-made-cccccccc/rule.yaml`;
    const leafYaml =
      'schemaVersion: 5\nuid: cccccccc\nname: Hand made\ntype: block\nenabled: true\nconditions: []\naction: {}\n';
    await peerEdit(manifest, () => 'schemaVersion: 5\nuid: [broken\n');
    await peerEdit(leaf, () => leafYaml);
    await peerCommitPush('Break the manifest, add a rule');

    const applied: EmissionBatch[] = [];
    const result = await doPull(applied, () => {
      state.rules = [...state.rules, makeRule('cccccccc', 'Hand made')];
    });
    expect(result).toMatchObject({ ok: true, upToDate: false, issues: [{ path: manifest }] });
    if (!result.ok || result.upToDate) return;
    expect(result.skipped).toBeUndefined();
    const bodies = applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body));
    expect(bodies).toContainEqual(expect.objectContaining({ kind: 'create', type: 'rule', id: 'cccccccc' }));
    expect(bodies).toContainEqual(
      expect.objectContaining({ kind: 'addToSet', type: 'collection', id: API.uid, path: 'items', itemId: 'cccccccc' }),
    );

    // Nothing the pull recorded deletes the peer's rule.
    const head = await raw(local, 'ls-tree', '-r', '--name-only', 'HEAD');
    expect(head.stdout.split('\n')).toContain(leaf);
    await expect(fs.readFile(path.join(local, ...leaf.split('/')), 'utf-8')).resolves.toContain('uid: cccccccc');
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it('a rewritten remote head refuses the pull with force-push (§16 — the trichotomy resolves it)', async () => {
    // First sync: the peer's edit integrates and its sha becomes the
    // watermark the runtime would persist.
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    const firstSha = await peerCommitPush('Rename rule');
    const applied: EmissionBatch[] = [];
    await doPull(applied, () => {
      state.rules = [{ ...state.rules[0], name: 'Block probes (peer)' } as Rule];
    });

    // The peer rewrites history: rewind to the initial commit, land a
    // different edit, force-push.
    const baseSha = (await raw(peer, 'rev-parse', 'HEAD~1')).stdout.trim();
    await raw(peer, 'update-ref', 'HEAD', baseSha);
    await raw(peer, 'read-tree', 'HEAD');
    await raw(peer, 'checkout-index', '-a', '-f');
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Rewritten'));
    const rewriteCommit = await commitWorkspaceTree({
      run,
      rootDir: peer,
      message: 'Rewritten history',
      identityEnv: RITA_ENV,
    });
    if (!rewriteCommit.ok || !rewriteCommit.committed) throw new Error('rewrite commit failed');
    await raw(peer, 'push', '--quiet', '--force', 'origin', 'main');

    const again: EmissionBatch[] = [];
    const result = await doPull(again, undefined, firstSha);
    expect(result).toMatchObject({ ok: false, reason: 'force-push' });
    expect(again).toHaveLength(0);
    expect(state.rules[0].name).toBe('Block probes (peer)');
  });

  it('a foreign tree claiming another workspace uid is refused', async () => {
    await peerEdit('workspace.yaml', (content) => content.replace('uid: wsaaaaaa', 'uid: wsother1'));
    await peerCommitPush('Steal the tree');

    const applied: EmissionBatch[] = [];
    const result = await doPull(applied);
    expect(result).toMatchObject({ ok: false, reason: 'identity-mismatch' });
    expect(applied).toHaveLength(0);
  });

  it('an in-progress git operation holds the pull (§3.3)', async () => {
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    await peerCommitPush('Rename rule');
    await fs.writeFile(path.join(local, '.git', 'MERGE_HEAD'), 'deadbeef\n', 'utf-8');

    const applied: EmissionBatch[] = [];
    const result = await doPull(applied);
    expect(result).toMatchObject({ ok: false, reason: 'op-in-progress', detail: 'MERGE_HEAD' });
    expect(applied).toHaveLength(0);
    await fs.rm(path.join(local, '.git', 'MERGE_HEAD'));
  });

  it('a repo without an upstream refuses without touching the network', async () => {
    const lone = path.join(tmpDir, 'lone');
    await fs.mkdir(lone, { recursive: true });
    await ensureWorkspaceRepo(run, lone);
    const result = await pullWorkspaceTree({
      run,
      objects,
      rootDir: lone,
      workspaceUid: 'wsaaaaaa',
      readSnapshot: async () => state,
      nextCtx,
      liveSetEntries: () => [],
      apply: async () => undefined,
      flush: async () => ({ written: [], deleted: [], refused: new Map() }),
      ...localWork(lone),
      identityEnv: IDENTITY_ENV,
      bypassHooks: false,
    });
    expect(result).toEqual({ ok: false, reason: 'no-upstream', issues: [] });
  });

  it('a first flush git’s writing held refuses the pull like a busy index, with nothing written', async () => {
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    await peerCommitPush('Rename rule');
    const headBefore = (await raw(local, 'rev-parse', 'HEAD')).stdout.trim();

    const applied: EmissionBatch[] = [];
    const result = await pullWorkspaceTree({
      run,
      objects,
      rootDir: local,
      workspaceUid: 'wsaaaaaa',
      readSnapshot: async () => state,
      nextCtx,
      liveSetEntries: () => [],
      apply: async (batches) => {
        applied.push(...batches);
      },
      flush: async () => ({ held: 1, written: [], deleted: [], refused: new Map() }),
      ...localWork(local),
      identityEnv: IDENTITY_ENV,
      bypassHooks: false,
    });
    expect(result).toMatchObject({ ok: false, reason: 'index-locked', detail: TREE_HELD_DETAIL });
    expect(applied).toHaveLength(0);
    expect((await raw(local, 'rev-parse', 'HEAD')).stdout.trim()).toBe(headBefore);
    expect(await fs.readFile(path.join(local, ...RULE_FILE.split('/')), 'utf-8')).toContain('name: Block probes\n');
  });
});

describe("pullWorkspaceTree — the user's own files and a document's siblings", () => {
  const onLocal = (rel: string): string => path.join(local, ...rel.split('/'));

  async function commitLocal(message: string): Promise<string> {
    const result = await commitWorkspaceTree({ run, rootDir: local, message, identityEnv: IDENTITY_ENV });
    if (!result.ok || !result.committed) throw new Error(`local commit failed: ${message}`);
    return result.sha;
  }

  /** Files both clones hold before the peer moves on. */
  async function shareOwnFiles(files: Record<string, string>): Promise<void> {
    for (const [rel, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(onLocal(rel)), { recursive: true });
      await fs.writeFile(onLocal(rel), content, 'utf-8');
    }
    await commitLocal('Own files');
    await raw(local, 'push', '--quiet', 'origin', 'main');
    const pulled = await raw(peer, 'pull', '--quiet', 'origin', 'main');
    if (pulled.code !== 0) throw new Error(`peer pull failed: ${pulled.stderr}`);
  }

  it("a fast-forward pull lands the peer's added, edited and deleted own files — nothing is committed on top", async () => {
    await shareOwnFiles({ 'docs/guide.md': '# guide\n', 'scripts/run.sh': 'echo run\n' });
    await peerEdit('README.md', () => '# peer readme\n');
    await peerEdit('docs/guide.md', () => '# guide (peer)\n');
    await fs.rm(path.join(peer, 'scripts'), { recursive: true });
    const foreignSha = await peerCommitPush('Docs');

    const result = await doPull([]);
    expect(result).toMatchObject({ ok: true, upToDate: false, sha: foreignSha });
    expect(result).not.toHaveProperty('keptLocal');

    expect((await raw(local, 'rev-parse', 'HEAD')).stdout.trim()).toBe(foreignSha);
    expect(await fs.readFile(onLocal('README.md'), 'utf-8')).toBe('# peer readme\n');
    expect(await fs.readFile(onLocal('docs/guide.md'), 'utf-8')).toBe('# guide (peer)\n');
    await expect(fs.access(onLocal('scripts'))).rejects.toThrow();
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it("a diverged pull records the peer's own file in the merge beside the local one", async () => {
    await fs.writeFile(onLocal('NOTES.md'), '# local notes\n', 'utf-8');
    await commitLocal('Local notes');
    await peerEdit('README.md', () => '# peer readme\n');
    const foreignSha = await peerCommitPush('Add readme');

    const result = await doPull([]);
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect((await raw(local, 'rev-parse', 'HEAD^2')).stdout.trim()).toBe(foreignSha);
    expect((await raw(local, 'show', 'HEAD:README.md')).stdout).toBe('# peer readme\n');
    expect((await raw(local, 'show', 'HEAD:NOTES.md')).stdout).toBe('# local notes\n');
    expect(await fs.readFile(onLocal('README.md'), 'utf-8')).toBe('# peer readme\n');
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it('an own text file both sides changed is asked about with nothing written; the answer is recorded and the rest lands', async () => {
    await shareOwnFiles({ 'docs/guide.md': '# guide\n' });
    await fs.writeFile(onLocal('docs/guide.md'), '# guide (local)\n', 'utf-8');
    const localSha = await commitLocal('Local guide');
    await peerEdit('docs/guide.md', () => '# guide (peer)\n');
    await peerEdit('README.md', () => '# peer readme\n');
    await peerCommitPush('Peer guide + readme');

    const first = await doPull([]);
    expect(first).toMatchObject({ ok: false, reason: 'conflicts', conflicts: ['docs/guide.md'] });
    const resolve = filesToAnswer(first);
    expect(resolve.files).toEqual([
      { path: 'docs/guide.md', base: '# guide\n', theirs: '# guide (peer)\n', mine: '# guide (local)\n' },
    ]);
    expect((await raw(local, 'rev-parse', 'HEAD')).stdout.trim()).toBe(localSha);
    await expect(fs.access(onLocal('README.md'))).rejects.toThrow();

    const result = await doPull([], undefined, undefined, {
      token: resolve.token,
      files: [{ path: 'docs/guide.md', content: '# guide (both)\n' }],
    });
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect(result).not.toHaveProperty('keptLocal');
    expect(await fs.readFile(onLocal('docs/guide.md'), 'utf-8')).toBe('# guide (both)\n');
    expect((await raw(local, 'show', 'HEAD:docs/guide.md')).stdout).toBe('# guide (both)\n');
    expect((await raw(local, 'show', 'HEAD:README.md')).stdout).toBe('# peer readme\n');
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it('one side for all takes an own text file whole from that side', async () => {
    await shareOwnFiles({ 'docs/guide.md': '# guide\n' });
    await fs.writeFile(onLocal('docs/guide.md'), '# guide (local)\n', 'utf-8');
    await commitLocal('Local guide');
    await peerEdit('docs/guide.md', () => '# guide (peer)\n');
    await peerCommitPush('Peer guide');

    const resolve = filesToAnswer(await doPull([]));
    const result = await doPull([], undefined, undefined, { token: resolve.token, side: 'theirs' });
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect(result).not.toHaveProperty('keptLocal');
    expect(await fs.readFile(onLocal('docs/guide.md'), 'utf-8')).toBe('# guide (peer)\n');
    expect((await raw(local, 'show', 'HEAD:docs/guide.md')).stdout).toBe('# guide (peer)\n');
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it('an own file both sides changed that is not text keeps the local bytes and is named', async () => {
    const bytes = (tail: number): Buffer => Buffer.from([0x89, 0x50, 0x00, 0x01, tail]);
    await fs.writeFile(onLocal('logo.bin'), bytes(1));
    await commitLocal('Logo');
    await raw(local, 'push', '--quiet', 'origin', 'main');
    await raw(peer, 'pull', '--quiet', 'origin', 'main');
    await fs.writeFile(onLocal('logo.bin'), bytes(2));
    await commitLocal('Local logo');
    await fs.writeFile(path.join(peer, 'logo.bin'), bytes(3));
    await peerCommitPush('Peer logo');

    const result = await doPull([]);
    expect(result).toMatchObject({ ok: true, upToDate: false, keptLocal: ['logo.bin'] });
    expect(await fs.readFile(onLocal('logo.bin'))).toEqual(bytes(2));
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it('an uncommitted local file where the peer adds one is asked about — the answer stands on disk', async () => {
    await fs.writeFile(onLocal('README.md'), '# mine\n', 'utf-8');
    await peerEdit('README.md', () => '# peer readme\n');
    await peerCommitPush('Add readme');

    const resolve = filesToAnswer(await doPull([]));
    expect(resolve.files).toEqual([{ path: 'README.md', theirs: '# peer readme\n', mine: '# mine\n' }]);
    expect(await fs.readFile(onLocal('README.md'), 'utf-8')).toBe('# mine\n');

    const result = await doPull([], undefined, undefined, {
      token: resolve.token,
      files: [{ path: 'README.md', content: '# mine\n' }],
    });
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect(result).not.toHaveProperty('keptLocal');
    expect(await fs.readFile(onLocal('README.md'), 'utf-8')).toBe('# mine\n');
  });

  it("a peer's edit to a request leaves the body and the script beside it alone", { timeout: 15_000 }, async () => {
    const collection: Collection = {
      schemaVersion: 5,
      uid: 'rco0000a',
      path: 'requests/api-rco0000a',
      name: 'API',
      variables: [],
      pinnedEnvironmentIds: [],
      defaultEnvironmentId: null,
    };
    const request = {
      schemaVersion: 5,
      uid: 'req00001',
      path: 'requests/api-rco0000a/ping-req00001',
      name: 'Ping',
      method: 'POST',
      url: 'https://api.openheaders.io/ping',
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'json', content: '{"probe":true}\n' },
      preRequestScript: 'console.log(1);\n',
    } as unknown as Request;
    const requestDir = 'requests/api-rco0000a/ping-req00001';
    state.requestCollections = [collection];
    state.requests = [request];
    await materializer.flush();
    await shareOwnFiles({});
    expect(await fs.readFile(onLocal(`${requestDir}/body.json`), 'utf-8')).toBe('{"probe":true}\n');

    await peerEdit(`${requestDir}/request.yaml`, (content) => content.replace('name: Ping', 'name: Ping (peer)'));
    const foreignSha = await peerCommitPush('Rename request');

    const applied: EmissionBatch[] = [];
    const result = await doPull(applied, () => {
      state.requests = [{ ...request, name: 'Ping (peer)' }];
    });
    // The rename alone — a read without the siblings would also clear the body and the script.
    expect(applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body))).toEqual([
      { kind: 'setField', type: 'request', id: 'req00001', path: 'name', value: 'Ping (peer)' },
    ]);
    expect(result).toMatchObject({ ok: true, upToDate: false, sha: foreignSha });
    expect(await fs.readFile(onLocal(`${requestDir}/body.json`), 'utf-8')).toBe('{"probe":true}\n');
    expect(await fs.readFile(onLocal(`${requestDir}/pre-request.js`), 'utf-8')).toBe('console.log(1);\n');
    expect(await countDirtyFiles(run, local)).toBe(0);

    // The body the peer changes is the request's file still: the engine's to take and to write, never landed
    // as a file of the user's own — here the engine is left as it was, so the file is too.
    await peerEdit(`${requestDir}/body.json`, () => '{"probe":false}\n');
    await peerCommitPush('The body');
    expect(await doPull([])).toMatchObject({ ok: true, upToDate: false });
    expect(await fs.readFile(onLocal(`${requestDir}/body.json`), 'utf-8')).toBe('{"probe":true}\n');

    // And the script the peer deletes: the branch's own reading answers for it, so it is no file of the user's to remove.
    await fs.rm(path.join(peer, ...`${requestDir}/pre-request.js`.split('/')));
    await peerCommitPush('No script');
    expect(await doPull([])).toMatchObject({ ok: true, upToDate: false });
    expect(await fs.readFile(onLocal(`${requestDir}/pre-request.js`), 'utf-8')).toBe('console.log(1);\n');
  });

  describe('a file of the user’s own kept in an entity’s directory, which no document reads', () => {
    const COLLECTION_NOTE = 'rules/api-colapi00/notes.md';
    const RULE_NOTE = 'rules/api-colapi00/block-probes-aaaaaaaa/notes.md';

    it('the peer’s added one lands and is in the commit as the peer has it — a fast-forward records nothing on top', async () => {
      await peerEdit(COLLECTION_NOTE, () => 'the peer’s\n');
      await peerEdit(RULE_NOTE, () => 'the peer’s, in a rule\n');
      const foreignSha = await peerCommitPush('Notes');

      expect(await doPull([])).toMatchObject({ ok: true, upToDate: false, sha: foreignSha });
      expect((await raw(local, 'rev-parse', 'HEAD')).stdout.trim()).toBe(foreignSha);
      expect(await fs.readFile(onLocal(COLLECTION_NOTE), 'utf-8')).toBe('the peer’s\n');
      expect(await fs.readFile(onLocal(RULE_NOTE), 'utf-8')).toBe('the peer’s, in a rule\n');
      expect(await countDirtyFiles(run, local)).toBe(0);
    });

    it('a diverged pull records it in the merge: nothing is deleted against the peer’s head', async () => {
      await fs.writeFile(onLocal('NOTES.md'), '# local notes\n', 'utf-8');
      await commitLocal('Local notes');
      await peerEdit(COLLECTION_NOTE, () => 'the peer’s\n');
      const foreignSha = await peerCommitPush('A note');

      expect(await doPull([])).toMatchObject({ ok: true, upToDate: false });
      expect((await raw(local, 'diff', '--name-status', foreignSha, 'HEAD')).stdout).toBe('A\tNOTES.md\n');
      expect(await fs.readFile(onLocal(COLLECTION_NOTE), 'utf-8')).toBe('the peer’s\n');
    });

    it('one both sides hold follows the peer: its edit lands, and its deletion takes the file away', async () => {
      await shareOwnFiles({ [COLLECTION_NOTE]: 'ours\n', [RULE_NOTE]: 'ours, in a rule\n' });
      await peerEdit(COLLECTION_NOTE, () => 'the peer’s edit\n');
      await fs.rm(path.join(peer, ...RULE_NOTE.split('/')));
      const foreignSha = await peerCommitPush('Notes changed');

      const result = await doPull([]);
      expect(result).toMatchObject({ ok: true, upToDate: false, sha: foreignSha });
      expect(result).not.toHaveProperty('keptLocal');
      expect(await fs.readFile(onLocal(COLLECTION_NOTE), 'utf-8')).toBe('the peer’s edit\n');
      await expect(fs.access(onLocal(RULE_NOTE))).rejects.toThrow();
      expect(await countDirtyFiles(run, local)).toBe(0);
    });

    it('a script the peer adds beside the collection’s manifest is the collection’s: the engine’s to take and to write, never landed as a file of the user’s own', async () => {
      const script = 'rules/api-colapi00/pre-request.js';
      await peerEdit(script, () => 'console.log(1);\n');
      await peerCommitPush('A script');

      // The engine is left as it was, so nothing writes the file.
      expect(await doPull([])).toMatchObject({ ok: true, upToDate: false });
      await expect(fs.access(onLocal(script))).rejects.toThrow();
    });

    it('one both sides changed is asked about with nothing written', async () => {
      await shareOwnFiles({ [COLLECTION_NOTE]: 'ours\n' });
      await fs.writeFile(onLocal(COLLECTION_NOTE), 'mine\n', 'utf-8');
      const localSha = await commitLocal('My note');
      await peerEdit(COLLECTION_NOTE, () => 'the peer’s edit\n');
      await peerCommitPush('The peer’s note');

      expect(filesToAnswer(await doPull([])).files).toEqual([
        { path: COLLECTION_NOTE, base: 'ours\n', theirs: 'the peer’s edit\n', mine: 'mine\n' },
      ]);
      expect((await raw(local, 'rev-parse', 'HEAD')).stdout.trim()).toBe(localSha);
      expect(await fs.readFile(onLocal(COLLECTION_NOTE), 'utf-8')).toBe('mine\n');
    });

    describe('the peer adds one beside a rule whose directory is a link here', () => {
      const RULE_DIR = 'rules/api-colapi00/block-probes-aaaaaaaa';

      /** The peer's note beside the rule, and its rename of the rule — a batch the engine would take. */
      async function thePeerWritesTheNote(): Promise<void> {
        await peerEdit(RULE_NOTE, () => 'the peer’s, in a rule\n');
        await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
      }

      /** The rule's directory moved out of the folder and a link put at its name: the pull is refused with nothing done. */
      async function expectThePullRefused(): Promise<void> {
        const head = (await raw(local, 'rev-parse', 'HEAD')).stdout;
        const moved = path.join(tmpDir, 'moved');
        await fs.rename(onLocal(RULE_DIR), moved);
        await fs.symlink(moved, onLocal(RULE_DIR));

        const applied: EmissionBatch[] = [];
        expect(await doPull(applied)).toMatchObject({
          ok: false,
          reason: 'foreign-invalid',
          detail: `"${RULE_DIR}/" is a link, on the way to "${RULE_NOTE}"`,
        });
        expect(applied).toEqual([]);
        expect((await raw(local, 'rev-parse', 'HEAD')).stdout).toBe(head);
        expect((await fs.lstat(onLocal(RULE_DIR))).isSymbolicLink()).toBe(true);
        expect(await fs.readdir(moved)).toEqual(['rule.yaml']);
      }

      it('the pull refuses before anything is written, naming the link and the note', async () => {
        await thePeerWritesTheNote();
        await peerCommitPush('A note');
        await expectThePullRefused();
      });

      it('so does a pull of a history that shares no commit with the branch, which reads no file to answer', async () => {
        await raw(peer, 'checkout', '-q', '--orphan', 'other');
        await thePeerWritesTheNote();
        const root = await commitWorkspaceTree({ run, rootDir: peer, message: 'Another root', identityEnv: RITA_ENV });
        if (!root.ok || !root.committed) throw new Error('orphan commit failed');
        const pushed = await raw(peer, 'push', '--quiet', '--force', 'origin', 'other:main');
        if (pushed.code !== 0) throw new Error(`peer push failed: ${pushed.stderr}`);
        await expectThePullRefused();
      });
    });
  });
});

/** The pull is refused `foreign-invalid` in `detail` with nothing done: no batch, the branch where it was. */
async function expectRefusedWithNothingDone(detail: string): Promise<void> {
  const head = (await raw(local, 'rev-parse', 'HEAD')).stdout;
  const applied: EmissionBatch[] = [];
  expect(await doPull(applied)).toMatchObject({ ok: false, reason: 'foreign-invalid', detail });
  expect(applied).toEqual([]);
  expect((await raw(local, 'rev-parse', 'HEAD')).stdout).toBe(head);
}

describe('pullWorkspaceTree — what stands in the way of a quarantined document is asked before anything is written', () => {
  const onLocal = (rel: string): string => path.join(local, ...rel.split('/'));
  const RULE_DIR = 'rules/api-colapi00/block-probes-aaaaaaaa';
  const BROKEN = 'schemaVersion: 5\nuid: [broken\n';

  async function thePeerBreaksTheRule(): Promise<void> {
    await peerEdit(RULE_FILE, () => BROKEN);
    await peerCommitPush('Break the rule file');
  }

  it('a link put here at the rule’s directory, the folder moved out: refused, naming the link and the file — git would take the link away', async () => {
    const moved = path.join(tmpDir, 'moved');
    await fs.rename(onLocal(RULE_DIR), moved);
    await fs.symlink(moved, onLocal(RULE_DIR));
    await thePeerBreaksTheRule();

    await expectRefusedWithNothingDone(`"${RULE_DIR}/" is a link, on the way to "${RULE_FILE}"`);
    expect((await fs.lstat(onLocal(RULE_DIR))).isSymbolicLink()).toBe(true);
    expect(await fs.readFile(path.join(moved, 'rule.yaml'), 'utf-8')).toContain('name: Block probes\n');
  });

  it('a link put here at the rule’s own file refuses the same, naming the file', async () => {
    const moved = path.join(tmpDir, 'moved-rule.yaml');
    await fs.rename(onLocal(RULE_FILE), moved);
    await fs.symlink(moved, onLocal(RULE_FILE));
    await thePeerBreaksTheRule();

    await expectRefusedWithNothingDone(`"${RULE_FILE}" is a link`);
    expect((await fs.lstat(onLocal(RULE_FILE))).isSymbolicLink()).toBe(true);
    expect(await fs.readFile(moved, 'utf-8')).toContain('name: Block probes\n');
  });

  it('a link put here where both sides hold a FILE is the person’s, not the entry both hold: the folder the peer made of it is not landed over the link', async () => {
    await fs.writeFile(onLocal('notes'), 'a file\n', 'utf-8');
    const shared = await commitWorkspaceTree({ run, rootDir: local, message: 'A file', identityEnv: IDENTITY_ENV });
    if (!shared.ok || !shared.committed) throw new Error('local commit failed');
    await raw(local, 'push', '--quiet', 'origin', 'main');
    const pulled = await raw(peer, 'pull', '--quiet', 'origin', 'main');
    if (pulled.code !== 0) throw new Error(`peer pull failed: ${pulled.stderr}`);
    await fs.rm(onLocal('notes'));
    await fs.symlink(path.join(tmpDir, 'elsewhere'), onLocal('notes'));
    await fs.rm(path.join(peer, 'notes'));
    await peerEdit('notes/rule.yaml', () => BROKEN);
    await peerCommitPush('A rule where the file was');

    await expectRefusedWithNothingDone('"notes/" is a link, on the way to "notes/rule.yaml"');
    expect((await fs.lstat(onLocal('notes'))).isSymbolicLink()).toBe(true);
  });

  it('a document the peer’s head holds at a path no tree can hold — in the sidecar — refuses the pull: nothing is checked out there', async () => {
    const inSidecar = '.oh/rule.yaml';
    await peerEdit(inSidecar, () => BROKEN);
    await raw(peer, 'add', '--force', '--', inSidecar);
    const committed = await run(
      ['--git-dir', path.join(peer, '.git'), '--work-tree', peer, 'commit', '--quiet', '-m', 'A rule in the sidecar'],
      { cwd: peer, env: RITA_ENV },
    );
    if (committed.code !== 0) throw new Error(`peer commit failed: ${committed.stderr}`);
    const pushed = await raw(peer, 'push', '--quiet', 'origin', 'main');
    if (pushed.code !== 0) throw new Error(`peer push failed: ${pushed.stderr}`);

    await expectRefusedWithNothingDone(`".oh" cannot be part of the path "${inSidecar}"`);
    await expect(fs.access(onLocal(inSidecar))).rejects.toThrow();
  });
});

describe('pullWorkspaceTree — a file or a link of the branch’s own where the peer’s document would stand', () => {
  const onLocal = (rel: string): string => path.join(local, ...rel.split('/'));
  const DELAY_DIR = 'rules/api-colapi00/delay-probes-bbbbbbbb';
  const DELAY_FILE = `${DELAY_DIR}/rule.yaml`;
  const DELAY_YAML =
    'schemaVersion: 5\nuid: bbbbbbbb\nname: Delay probes\ntype: block\nenabled: true\nconditions: []\naction: {}\n';
  const A_LINK = `"${DELAY_DIR}/" is a link, on the way to "${DELAY_FILE}"`;

  async function commitLocal(message: string): Promise<void> {
    const result = await commitWorkspaceTree({ run, rootDir: local, message, identityEnv: IDENTITY_ENV });
    if (!result.ok || !result.committed) throw new Error(`local commit failed: ${message}`);
  }

  /** What the branch holds reaches the peer's clone: both sides hold it from here. */
  async function shareWithThePeer(): Promise<void> {
    await raw(local, 'push', '--quiet', 'origin', 'main');
    const pulled = await raw(peer, 'pull', '--quiet', 'origin', 'main');
    if (pulled.code !== 0) throw new Error(`peer pull failed: ${pulled.stderr}`);
  }

  const linkTheRulesDirectory = (to: string): Promise<void> => fs.symlink(path.join(tmpDir, to), onLocal(DELAY_DIR));

  /** The peer takes away what it holds at the rule's directory and commits the rule there. */
  async function thePeerCommitsTheRule(): Promise<string> {
    await fs.rm(path.join(peer, ...DELAY_DIR.split('/')), { force: true });
    await peerEdit(DELAY_FILE, () => DELAY_YAML);
    return peerCommitPush('A rule');
  }

  it('a link committed here where no rule stood, and the peer adds a rule beneath that name: refused before anything is written, naming the link and the rule', async () => {
    await linkTheRulesDirectory('elsewhere');
    await commitLocal('A link');
    await thePeerCommitsTheRule();

    await expectRefusedWithNothingDone(A_LINK);
    expect((await fs.lstat(onLocal(DELAY_DIR))).isSymbolicLink()).toBe(true);
  });

  it('a file committed here at that name refuses the same, said as no directory', async () => {
    await fs.writeFile(onLocal(DELAY_DIR), 'a file\n', 'utf-8');
    await commitLocal('A file');
    await thePeerCommitsTheRule();

    await expectRefusedWithNothingDone(`"${DELAY_DIR}/" is not a directory, on the way to "${DELAY_FILE}"`);
    expect(await fs.readFile(onLocal(DELAY_DIR), 'utf-8')).toBe('a file\n');
  });

  it('a rule’s own file committed here as a link, and the peer edits the rule: refused, naming the file', async () => {
    const moved = path.join(tmpDir, 'moved-rule.yaml');
    await fs.rename(onLocal(RULE_FILE), moved);
    await fs.symlink(moved, onLocal(RULE_FILE));
    await commitLocal('The rule’s file a link');
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    await peerCommitPush('Rename rule');

    await expectRefusedWithNothingDone(`"${RULE_FILE}" is a link`);
    expect((await fs.lstat(onLocal(RULE_FILE))).isSymbolicLink()).toBe(true);
    expect(await fs.readFile(moved, 'utf-8')).toContain('name: Block probes\n');
  });

  it('a history that shares no commit with the branch shares no entry: the branch’s link refuses its rule too', async () => {
    await linkTheRulesDirectory('elsewhere');
    await commitLocal('A link');
    await raw(peer, 'checkout', '-q', '--orphan', 'other');
    await peerEdit(DELAY_FILE, () => DELAY_YAML);
    const root = await commitWorkspaceTree({ run, rootDir: peer, message: 'Another root', identityEnv: RITA_ENV });
    if (!root.ok || !root.committed) throw new Error('orphan commit failed');
    const pushed = await raw(peer, 'push', '--quiet', '--force', 'origin', 'other:main');
    if (pushed.code !== 0) throw new Error(`peer push failed: ${pushed.stderr}`);

    await expectRefusedWithNothingDone(A_LINK);
  });

  describe('a link both sides hold, which the peer makes the rule’s folder', () => {
    beforeEach(async () => {
      await linkTheRulesDirectory('elsewhere');
      await commitLocal('A link');
      await shareWithThePeer();
    });

    it('is the peer’s to replace: the pull takes the rule, its commit holds the rule’s file and the link is gone', async () => {
      const foreignSha = await thePeerCommitsTheRule();

      const applied: EmissionBatch[] = [];
      const result = await doPull(applied, () => {
        state.rules = [...state.rules, makeRule('bbbbbbbb', 'Delay probes')];
      });
      expect(result).toMatchObject({ ok: true, upToDate: false });
      expect(applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body))).toContainEqual(
        expect.objectContaining({ kind: 'create', type: 'rule', id: 'bbbbbbbb' }),
      );

      // Nothing the pull recorded deletes the peer's rule, though the flush was refused at the link.
      expect((await raw(local, 'diff', '--name-status', foreignSha, 'HEAD')).stdout).not.toContain(DELAY_DIR);
      expect((await raw(local, 'ls-tree', '-r', '--name-only', 'HEAD')).stdout.split('\n')).toContain(DELAY_FILE);
      expect((await fs.lstat(onLocal(DELAY_DIR)).catch(() => null))?.isSymbolicLink() ?? false).toBe(false);

      await materializer.flush();
      expect(await fs.readFile(onLocal(DELAY_FILE), 'utf-8')).toContain('uid: bbbbbbbb');
      expect(await countDirtyFiles(run, local)).toBe(0);
    });

    it('and that the branch pointed elsewhere since is the branch’s own: refused', async () => {
      await fs.rm(onLocal(DELAY_DIR));
      await linkTheRulesDirectory('somewhere-else');
      await commitLocal('The link, pointed elsewhere');
      await thePeerCommitsTheRule();

      await expectRefusedWithNothingDone(A_LINK);
    });
  });

  it('a file of the user’s own the branch made a link and the peer edited is not refused: the link stands, named as kept', async () => {
    await fs.writeFile(onLocal('README.md'), '# readme\n', 'utf-8');
    await commitLocal('A readme');
    await shareWithThePeer();
    await fs.rm(onLocal('README.md'));
    await fs.symlink(path.join(tmpDir, 'elsewhere.md'), onLocal('README.md'));
    await commitLocal('The readme a link');
    await peerEdit('README.md', () => '# readme (peer)\n');
    await peerCommitPush('Peer readme');

    expect(await doPull([])).toMatchObject({ ok: true, upToDate: false, keptLocal: ['README.md'] });
    expect((await fs.lstat(onLocal('README.md'))).isSymbolicLink()).toBe(true);
  });
});

describe('pullWorkspaceTree — uncommitted work', () => {
  const onLocal = (rel: string): string => path.join(local, ...rel.split('/'));
  const out = async (...args: string[]): Promise<string> => (await raw(local, ...args)).stdout;
  const porcelain = (): Promise<string> => out('status', '--porcelain', '--untracked-files=all');
  const filesOf = async (commit: string): Promise<string[]> =>
    (await out('diff-tree', '--no-commit-id', '--name-only', '-r', `${commit}^1`, commit)).split('\n').filter(Boolean);
  const renameOnApply = (): void => {
    state.rules = [{ ...state.rules[0], name: 'Block probes (peer)' } as Rule];
  };

  /** Own files both clones hold, then local work no commit has: an edit to one, an unversioned file. */
  beforeEach(async () => {
    await fs.writeFile(onLocal('NOTES.md'), '# notes\n', 'utf-8');
    await fs.writeFile(onLocal('SHARED.md'), '# shared\nbase line\n', 'utf-8');
    const seeded = await commitWorkspaceTree({ run, rootDir: local, message: 'Own files', identityEnv: IDENTITY_ENV });
    if (!seeded.ok || !seeded.committed) throw new Error('own files commit failed');
    await raw(local, 'push', '--quiet', 'origin', 'main');
    const pulled = await raw(peer, 'pull', '--quiet', 'origin', 'main');
    if (pulled.code !== 0) throw new Error(`peer pull failed: ${pulled.stderr}`);
    await fs.writeFile(onLocal('NOTES.md'), '# notes\nnot committed\n', 'utf-8');
    await fs.writeFile(onLocal('scratch.txt'), 'unversioned\n', 'utf-8');
  });

  it('work the pull does not touch stays uncommitted and the branch fast-forwards under it', async () => {
    const before = await porcelain();
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    const foreignSha = await peerCommitPush('Rename rule');

    mayCommitLocalWork = false;
    const result = await doPull([], renameOnApply);
    expect(result).toMatchObject({ ok: true, upToDate: false, sha: foreignSha });
    expect(result).not.toHaveProperty('committedLocal');
    expect(localWorkCommits).toEqual([]);

    expect((await out('rev-parse', 'HEAD')).trim()).toBe(foreignSha);
    expect(await porcelain()).toBe(before);
    expect(await fs.readFile(onLocal('NOTES.md'), 'utf-8')).toBe('# notes\nnot committed\n');
    expect(await fs.readFile(onLocal(RULE_FILE), 'utf-8')).toContain('name: Block probes (peer)');
  });

  it("a diverged pull's merge commit carries the pull's files and no other", async () => {
    await fs.writeFile(onLocal('LOCAL.md'), '# committed here\n', 'utf-8');
    const localCommit = await commitWorkspaceTree({
      run,
      rootDir: local,
      message: 'Local file',
      identityEnv: IDENTITY_ENV,
      paths: ['LOCAL.md'],
    });
    if (!localCommit.ok || !localCommit.committed) throw new Error('local commit failed');
    const before = await porcelain();
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    await peerEdit('PEER.md', () => '# peer\n');
    const foreignSha = await peerCommitPush('Rename rule, add a file');

    mayCommitLocalWork = false;
    const result = await doPull([], renameOnApply);
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect(localWorkCommits).toEqual([]);

    expect((await out('rev-parse', 'HEAD^1')).trim()).toBe(localCommit.sha);
    expect((await out('rev-parse', 'HEAD^2')).trim()).toBe(foreignSha);
    expect(await filesOf('HEAD')).toEqual(['PEER.md', RULE_FILE]);
    expect(await porcelain()).toBe(before);
  });

  it("work in a document beside the peer's edit to another value stays uncommitted across a fast-forward", async () => {
    state.rules = [{ ...state.rules[0], name: 'Local name' } as Rule];
    await materializer.flush();
    const before = await porcelain();
    await peerEdit(RULE_FILE, (content) => content.replace('enabled: true', 'enabled: false'));
    const foreignSha = await peerCommitPush('Disable rule');

    mayCommitLocalWork = false;
    const applied: EmissionBatch[] = [];
    const result = await doPull(applied, () => {
      state.rules = [{ ...state.rules[0], enabled: false } as Rule];
    });
    expect(result).toMatchObject({ ok: true, upToDate: false, sha: foreignSha });
    expect(result).not.toHaveProperty('committedLocal');
    expect(localWorkCommits).toEqual([]);

    // The branch is the peer's head; the working file holds both edits, the person's still uncommitted.
    expect((await out('rev-parse', 'HEAD')).trim()).toBe(foreignSha);
    const onDisk = await fs.readFile(onLocal(RULE_FILE), 'utf-8');
    expect(onDisk).toContain('name: Local name');
    expect(onDisk).toContain('enabled: false');
    expect(await porcelain()).toBe(before);
    expect(await out('diff', '--unified=0', 'HEAD', '--', RULE_FILE)).toContain('+name: Local name');
    expect(await out('diff', '--unified=0', 'HEAD', '--', RULE_FILE)).not.toContain('enabled');
  });

  it('a diverged pull records the document without the uncommitted work it holds, which stays', async () => {
    await fs.writeFile(onLocal('LOCAL.md'), '# committed here\n', 'utf-8');
    const localCommit = await commitWorkspaceTree({
      run,
      rootDir: local,
      message: 'Local file',
      identityEnv: IDENTITY_ENV,
      paths: ['LOCAL.md'],
    });
    if (!localCommit.ok || !localCommit.committed) throw new Error('local commit failed');
    state.rules = [{ ...state.rules[0], name: 'Local name' } as Rule];
    await materializer.flush();
    const before = await porcelain();
    await peerEdit(RULE_FILE, (content) => content.replace('enabled: true', 'enabled: false'));
    const foreignSha = await peerCommitPush('Disable rule');

    mayCommitLocalWork = false;
    const result = await doPull([], () => {
      state.rules = [{ ...state.rules[0], enabled: false } as Rule];
    });
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect(result).not.toHaveProperty('committedLocal');
    expect(localWorkCommits).toEqual([]);

    // The merge holds the peer's edit over what the branch had committed — not the uncommitted name.
    expect((await out('rev-parse', 'HEAD^1')).trim()).toBe(localCommit.sha);
    expect((await out('rev-parse', 'HEAD^2')).trim()).toBe(foreignSha);
    expect(await filesOf('HEAD')).toEqual([RULE_FILE]);
    const merged = await out('show', `HEAD:${RULE_FILE}`);
    expect(merged).toContain('name: Block probes\n');
    expect(merged).toContain('enabled: false');
    const onDisk = await fs.readFile(onLocal(RULE_FILE), 'utf-8');
    expect(onDisk).toContain('name: Local name');
    expect(onDisk).toContain('enabled: false');
    expect(await porcelain()).toBe(before);
  });

  it('work in a document that changed the value the peer changed is answered, not committed: the branch takes the peer’s', async () => {
    state.rules = [{ ...state.rules[0], name: 'Local name' } as Rule];
    await materializer.flush();
    const before = await porcelain();
    const headBefore = (await out('rev-parse', 'HEAD')).trim();
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    const foreignSha = await peerCommitPush('Rename rule');

    // No question about committing it first — the two names are what is asked, with nothing written.
    mayCommitLocalWork = false;
    const applied: EmissionBatch[] = [];
    const resolve = filesToAnswer(await doPull(applied, renameOnApply));
    expect(resolve.files.map((file) => file.path)).toEqual([RULE_FILE]);
    expect(resolve.files[0].mine).toContain('name: Local name');
    expect(applied).toHaveLength(0);
    expect((await out('rev-parse', 'HEAD')).trim()).toBe(headBefore);
    expect(await porcelain()).toBe(before);

    // Answered with the branch's side: the work is kept and is still uncommitted.
    const kept = await doPull(applied, undefined, undefined, {
      token: resolve.token,
      files: [{ path: RULE_FILE, content: resolve.files[0].mine ?? '' }],
    });
    expect(kept).toMatchObject({ ok: true, upToDate: false, sha: foreignSha });
    expect(kept).not.toHaveProperty('committedLocal');
    expect(localWorkCommits).toEqual([]);
    expect(applied).toHaveLength(0);
    expect((await out('rev-parse', 'HEAD')).trim()).toBe(foreignSha);
    expect(await out('show', `HEAD:${RULE_FILE}`)).toContain('name: Block probes (peer)');
    expect(await fs.readFile(onLocal(RULE_FILE), 'utf-8')).toContain('name: Local name');
    expect(await porcelain()).toBe(before);
  });

  it('answered with the peer’s side, the uncommitted value gives way and the row leaves', async () => {
    state.rules = [{ ...state.rules[0], name: 'Local name' } as Rule];
    await materializer.flush();
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    const foreignSha = await peerCommitPush('Rename rule');

    mayCommitLocalWork = false;
    const resolve = filesToAnswer(await doPull([]));
    const result = await doPull([], renameOnApply, undefined, {
      token: resolve.token,
      files: [{ path: RULE_FILE, content: resolve.files[0].theirs ?? '' }],
    });
    expect(result).toMatchObject({ ok: true, upToDate: false, sha: foreignSha });
    expect(localWorkCommits).toEqual([]);
    expect(await fs.readFile(onLocal(RULE_FILE), 'utf-8')).toContain('name: Block probes (peer)');
    expect(await porcelain()).toBe(' M NOTES.md\n?? scratch.txt\n');
  });

  it('work in a document where the branch’s own commit and the peer changed one value is committed first, on the word', async () => {
    state.rules = [{ ...state.rules[0], name: 'Committed name' } as Rule];
    await materializer.flush();
    const renamed = await commitWorkspaceTree({
      run,
      rootDir: local,
      message: 'Rename',
      identityEnv: IDENTITY_ENV,
      paths: [RULE_FILE],
    });
    if (!renamed.ok || !renamed.committed) throw new Error('local rename commit failed');
    state.rules = [{ ...state.rules[0], enabled: false } as Rule];
    await materializer.flush();
    const before = await porcelain();
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    const foreignSha = await peerCommitPush('Rename rule');

    // The merge has to record the person's answer to the two names — the work beside it goes in first.
    mayCommitLocalWork = false;
    const applied: EmissionBatch[] = [];
    expect(await doPull(applied, renameOnApply)).toEqual({
      ok: false,
      reason: 'local-changes',
      localChanges: [RULE_FILE],
      issues: [],
    });
    expect(applied).toHaveLength(0);
    expect(await porcelain()).toBe(before);

    mayCommitLocalWork = true;
    const resolve = filesToAnswer(await doPull(applied, renameOnApply));
    expect(localWorkCommits).toEqual([]);
    const result = await doPull(applied, renameOnApply, undefined, {
      token: resolve.token,
      files: [{ path: RULE_FILE, content: resolve.files[0].theirs ?? '' }],
    });
    expect(result).toMatchObject({ ok: true, upToDate: false, committedLocal: [RULE_FILE] });
    expect(localWorkCommits).toEqual([[RULE_FILE]]);

    // The person's work is one commit of that file; the merge stands on it.
    expect((await out('log', '-1', '--format=%s', 'HEAD^1')).trim()).toBe('Local work');
    expect(await filesOf('HEAD^1')).toEqual([RULE_FILE]);
    expect(await out('show', `HEAD^1:${RULE_FILE}`)).toContain('enabled: false');
    expect((await out('rev-parse', 'HEAD^2')).trim()).toBe(foreignSha);
    expect(await fs.readFile(onLocal(RULE_FILE), 'utf-8')).toContain('name: Block probes (peer)');
    // The rows that were uncommitted elsewhere still are.
    expect(await porcelain()).toBe(' M NOTES.md\n?? scratch.txt\n');
  });

  it('work in an own file the peer also changed is named, committed first on the word, and merged as answered', async () => {
    await fs.writeFile(onLocal('SHARED.md'), '# shared\nbase line\nlocal line\n', 'utf-8');
    await peerEdit('SHARED.md', () => '# shared\nbase line\npeer line\n');
    await peerCommitPush('Peer line');

    mayCommitLocalWork = false;
    expect(await doPull([])).toMatchObject({ ok: false, reason: 'local-changes', localChanges: ['SHARED.md'] });

    mayCommitLocalWork = true;
    const resolve = filesToAnswer(await doPull([]));
    expect(resolve.files).toEqual([
      {
        path: 'SHARED.md',
        base: '# shared\nbase line\n',
        theirs: '# shared\nbase line\npeer line\n',
        mine: '# shared\nbase line\nlocal line\n',
      },
    ]);
    expect(localWorkCommits).toEqual([]);

    const both = '# shared\nbase line\nlocal line\npeer line\n';
    const result = await doPull([], undefined, undefined, {
      token: resolve.token,
      files: [{ path: 'SHARED.md', content: both }],
    });
    expect(result).toMatchObject({ ok: true, committedLocal: ['SHARED.md'] });
    expect(result).not.toHaveProperty('keptLocal');
    // The person's work is its own commit, as the file stood; the merge holds the answer.
    expect(await filesOf('HEAD^1')).toEqual(['SHARED.md']);
    expect(await out('show', 'HEAD^1:SHARED.md')).toBe('# shared\nbase line\nlocal line\n');
    expect(await out('show', 'HEAD:SHARED.md')).toBe(both);
    expect(await fs.readFile(onLocal('SHARED.md'), 'utf-8')).toBe(both);
    expect(await porcelain()).toBe(' M NOTES.md\n?? scratch.txt\n');
  });

  it('an ignored local file where the peer adds one stays the local file — the pull records no deletion of the peer’s', async () => {
    await fs.appendFile(path.join(local, '.git', 'info', 'exclude'), 'local.cfg\n', 'utf-8');
    await fs.writeFile(onLocal('local.cfg'), 'mine\n', 'utf-8');
    await peerEdit('local.cfg', () => 'theirs\n');
    const foreignSha = await peerCommitPush('Add a config file');

    // An ignored file is no uncommitted work to ask about; the two texts are.
    mayCommitLocalWork = false;
    const resolve = filesToAnswer(await doPull([]));
    expect(resolve.files).toEqual([{ path: 'local.cfg', theirs: 'theirs\n', mine: 'mine\n' }]);
    const result = await doPull([], undefined, undefined, {
      token: resolve.token,
      files: [{ path: 'local.cfg', content: 'mine\n' }],
    });
    expect(result).toMatchObject({ ok: true, upToDate: false, sha: foreignSha });
    expect(localWorkCommits).toEqual([]);

    // No follow-up: the branch holds the peer's file, the disk the local one.
    expect((await out('rev-parse', 'HEAD')).trim()).toBe(foreignSha);
    expect(await out('show', 'HEAD:local.cfg')).toBe('theirs\n');
    expect(await fs.readFile(onLocal('local.cfg'), 'utf-8')).toBe('mine\n');
    expect(await porcelain()).toBe(' M NOTES.md\n M local.cfg\n?? scratch.txt\n');
  });

  it('a document the peer rewrote without changing it is normalized in the follow-up — that file alone', async () => {
    const before = await porcelain();
    await peerEdit(RULE_FILE, (content) => `${content}# a note from the peer\n`);
    const foreignSha = await peerCommitPush('Annotate the rule file');

    mayCommitLocalWork = false;
    const result = await doPull([]);
    expect(result).toMatchObject({ ok: true, upToDate: false });

    expect((await out('rev-parse', 'HEAD^1')).trim()).toBe(foreignSha);
    expect((await out('log', '-1', '--format=%s')).trim()).toBe('Normalize pulled changes');
    expect(await filesOf('HEAD')).toEqual([RULE_FILE]);
    expect(await porcelain()).toBe(before);
  });
});

describe('pullWorkspaceTree — the foreign change over the branch', () => {
  const out = async (...args: string[]): Promise<string> => (await raw(local, ...args)).stdout;
  const bodies = (applied: EmissionBatch[]) => applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body));

  /** The branch commits a rename the remote never saw. */
  async function commitLocalRename(name: string): Promise<string> {
    state.rules = [{ ...state.rules[0], name } as Rule];
    await materializer.flush();
    const result = await commitWorkspaceTree({ run, rootDir: local, message: 'Rename', identityEnv: IDENTITY_ENV });
    if (!result.ok || !result.committed) throw new Error('local rename commit failed');
    return result.sha;
  }

  it('an edit of the branch beside an edit of the peer in one document keeps both', async () => {
    const localSha = await commitLocalRename('Local name');
    await peerEdit(RULE_FILE, (content) => content.replace('enabled: true', 'enabled: false'));
    const foreignSha = await peerCommitPush('Disable rule');

    const applied: EmissionBatch[] = [];
    const result = await doPull(applied, () => {
      state.rules = [{ ...state.rules[0], enabled: false } as Rule];
    });
    expect(result).toMatchObject({ ok: true, upToDate: false });
    // The peer's edit alone converges — the branch's rename is not written back.
    expect(bodies(applied)).toEqual([
      { kind: 'setField', type: 'rule', id: 'aaaaaaaa', path: 'enabled', value: false },
    ]);

    expect((await out('rev-parse', 'HEAD^1')).trim()).toBe(localSha);
    expect((await out('rev-parse', 'HEAD^2')).trim()).toBe(foreignSha);
    const merged = await out('show', `HEAD:${RULE_FILE}`);
    expect(merged).toContain('name: Local name');
    expect(merged).toContain('enabled: false');
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it('a value both sides changed is asked about with nothing written; the answer is what the merge records', async () => {
    const localSha = await commitLocalRename('Local name');
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    const foreignSha = await peerCommitPush('Rename rule');

    const applied: EmissionBatch[] = [];
    const first = await doPull(applied);
    expect(first).toMatchObject({ ok: false, reason: 'conflicts', conflicts: [RULE_FILE] });
    const resolve = filesToAnswer(first);
    expect(resolve.files).toHaveLength(1);
    expect(resolve.files[0].path).toBe(RULE_FILE);
    expect(resolve.files[0].base).toContain('name: Block probes\n');
    expect(resolve.files[0].theirs).toContain('name: Block probes (peer)');
    expect(resolve.files[0].mine).toContain('name: Local name');
    expect(applied).toHaveLength(0);
    expect((await out('rev-parse', 'HEAD')).trim()).toBe(localSha);
    expect(await countDirtyFiles(run, local)).toBe(0);

    const answer = (resolve.files[0].mine ?? '').replace('name: Local name', 'name: Both names');
    const result = await doPull(
      applied,
      () => {
        state.rules = [{ ...state.rules[0], name: 'Both names' } as Rule];
      },
      undefined,
      { token: resolve.token, files: [{ path: RULE_FILE, content: answer }] },
    );
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect(bodies(applied)).toEqual([
      { kind: 'setField', type: 'rule', id: 'aaaaaaaa', path: 'name', value: 'Both names' },
    ]);
    expect((await out('rev-parse', 'HEAD^1')).trim()).toBe(localSha);
    expect((await out('rev-parse', 'HEAD^2')).trim()).toBe(foreignSha);
    expect(await out('show', `HEAD:${RULE_FILE}`)).toContain('name: Both names');
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it("answered with the branch's side, the merge records the branch's document and applies nothing", async () => {
    await commitLocalRename('Local name');
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    const foreignSha = await peerCommitPush('Rename rule');

    const resolve = filesToAnswer(await doPull([]));
    const applied: EmissionBatch[] = [];
    const result = await doPull(applied, undefined, undefined, {
      token: resolve.token,
      files: [{ path: RULE_FILE, content: resolve.files[0].mine ?? '' }],
    });
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect(applied).toHaveLength(0);
    expect((await out('rev-parse', 'HEAD^2')).trim()).toBe(foreignSha);
    expect(await out('show', `HEAD:${RULE_FILE}`)).toContain('name: Local name');
    expect((await resolveUpstream(run, local))?.behind).toBe(0);
  });

  it("one side for all, the peer's: the value both changed takes the peer's and the branch's own edit beside it stays", async () => {
    state.rules = [{ ...state.rules[0], name: 'Local name', enabled: false } as Rule];
    await materializer.flush();
    const committed = await commitWorkspaceTree({
      run,
      rootDir: local,
      message: 'Rename, disable',
      identityEnv: IDENTITY_ENV,
    });
    expect(committed).toMatchObject({ ok: true, committed: true });
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    await peerCommitPush('Rename rule');

    const resolve = filesToAnswer(await doPull([]));
    const applied: EmissionBatch[] = [];
    const result = await doPull(
      applied,
      () => {
        state.rules = [{ ...state.rules[0], name: 'Block probes (peer)' } as Rule];
      },
      undefined,
      { token: resolve.token, side: 'theirs' },
    );
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect(bodies(applied)).toEqual([
      { kind: 'setField', type: 'rule', id: 'aaaaaaaa', path: 'name', value: 'Block probes (peer)' },
    ]);
    const merged = await out('show', `HEAD:${RULE_FILE}`);
    expect(merged).toContain('name: Block probes (peer)');
    expect(merged).toContain('enabled: false');
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it("one side for all, the branch's: the value both changed stays and the peer's edit beside it lands", async () => {
    await commitLocalRename('Local name');
    await peerEdit(RULE_FILE, (content) =>
      content.replace('name: Block probes', 'name: Block probes (peer)').replace('enabled: true', 'enabled: false'),
    );
    await peerCommitPush('Rename, disable');

    const resolve = filesToAnswer(await doPull([]));
    const applied: EmissionBatch[] = [];
    const result = await doPull(
      applied,
      () => {
        state.rules = [{ ...state.rules[0], enabled: false } as Rule];
      },
      undefined,
      { token: resolve.token, side: 'mine' },
    );
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect(bodies(applied)).toEqual([
      { kind: 'setField', type: 'rule', id: 'aaaaaaaa', path: 'enabled', value: false },
    ]);
    const merged = await out('show', `HEAD:${RULE_FILE}`);
    expect(merged).toContain('name: Local name');
    expect(merged).toContain('enabled: false');
  });

  it('one side given against another reading of the files is asked again, as they stand', async () => {
    await commitLocalRename('Local name');
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    await peerCommitPush('Rename rule');

    const first = filesToAnswer(await doPull([]));
    state.rules = [{ ...state.rules[0], name: 'Local name, again' } as Rule];
    const applied: EmissionBatch[] = [];
    const again = filesToAnswer(await doPull(applied, undefined, undefined, { token: first.token, side: 'theirs' }));
    expect(again.token).not.toBe(first.token);
    expect(applied).toHaveLength(0);
  });

  it('an answer made against another reading of the files is asked again, as they stand', async () => {
    await commitLocalRename('Local name');
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    await peerCommitPush('Rename rule');

    const first = filesToAnswer(await doPull([]));
    // The branch moves on while the answer is being made.
    state.rules = [{ ...state.rules[0], name: 'Local name, again' } as Rule];
    const applied: EmissionBatch[] = [];
    const again = await doPull(applied, undefined, undefined, {
      token: first.token,
      files: [{ path: RULE_FILE, content: first.files[0].theirs ?? '' }],
    });
    const resolve = filesToAnswer(again);
    expect(resolve.token).not.toBe(first.token);
    expect(resolve.files[0].mine).toContain('name: Local name, again');
    expect(applied).toHaveLength(0);
  });

  it('an answer that does not read as the document is refused, naming the file', async () => {
    await commitLocalRename('Local name');
    await peerEdit(RULE_FILE, (content) => content.replace('name: Block probes', 'name: Block probes (peer)'));
    await peerCommitPush('Rename rule');

    const resolve = filesToAnswer(await doPull([]));
    const applied: EmissionBatch[] = [];
    const result = await doPull(applied, undefined, undefined, {
      token: resolve.token,
      files: [{ path: RULE_FILE, content: 'schemaVersion: 5\nuid: [broken\n' }],
    });
    expect(result).toMatchObject({ ok: false, reason: 'resolution-invalid', file: RULE_FILE });
    expect(applied).toHaveLength(0);
  });
});

describe("pullWorkspaceTree — an environment's secret rows", () => {
  const DEFAULT_FILE = 'environments/staging-envaaaaa.yaml';
  const TEMPLATE_FILE = 'environments/staging-envaaaaa.secret.yaml.template';
  const host: Variable = { uid: 'varaaaa1', name: 'host', value: 'staging.openheaders.io', type: 'default' };
  const token: Variable = { uid: 'varaaaa2', name: 'token', value: 's3cret', type: 'secret' };

  /** Both clones hold the environment; the secret file exists on the local side alone (it is gitignored). */
  beforeEach(async () => {
    state.environments = [{ schemaVersion: 5, uid: 'envaaaaa', name: 'Staging', variables: [host, token] }];
    await materializer.flush();
    const seeded = await commitWorkspaceTree({ run, rootDir: local, message: 'Add env', identityEnv: IDENTITY_ENV });
    if (!seeded.ok || !seeded.committed) throw new Error('environment commit failed');
    await raw(local, 'push', '--quiet', 'origin', 'main');
    const pulled = await raw(peer, 'pull', '--quiet', 'origin', 'main');
    if (pulled.code !== 0) throw new Error(`peer pull failed: ${pulled.stderr}`);
  });

  /** A pull whose set reader answers the environment's rows as the engine holds them. */
  async function pullBodies(): Promise<unknown[]> {
    const applied: EmissionBatch[] = [];
    const live = state.environments[0].variables.map((variable, index) => ({
      itemId: variable.uid,
      orderKey: `a${index}`,
      item: variable,
    }));
    const result = await pullWorkspaceTree({
      run,
      objects,
      rootDir: local,
      workspaceUid: 'wsaaaaaa',
      readSnapshot: async () => state,
      nextCtx,
      liveSetEntries: (_type, id) => (id === 'envaaaaa' ? live : []),
      apply: async (batches) => {
        applied.push(...batches);
      },
      flush: () => materializer.flush(),
      ...localWork(local),
      identityEnv: IDENTITY_ENV,
      bypassHooks: false,
    });
    expect(result).toMatchObject({ ok: true, upToDate: false });
    return applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body));
  }

  it('the secret file never reaches the peer — only its template does', async () => {
    const files = (await fs.readdir(path.join(peer, 'environments'))).sort();
    expect(files).toEqual(['staging-envaaaaa.secret.yaml.template', 'staging-envaaaaa.yaml']);
  });

  it("a peer's edit to another variable leaves the local secret row alone", async () => {
    await peerEdit(DEFAULT_FILE, (content) => content.replace('staging.openheaders.io', 'staging-eu.openheaders.io'));
    await peerCommitPush('Move staging host');

    expect(await pullBodies()).toEqual([
      {
        kind: 'addToSet',
        type: 'environment',
        id: 'envaaaaa',
        path: 'variables',
        itemId: 'varaaaa1',
        item: { ...host, value: 'staging-eu.openheaders.io' },
        orderKey: 'a0',
      },
    ]);
  });

  it('a secret row the peer added lands blank beside the local one, whose value stands', async () => {
    await peerEdit(TEMPLATE_FILE, (content) =>
      content.replace(/\n$/, '\n  - uid: varaaaa9\n    name: webhookSecret\n    value: ""\n    type: secret\n'),
    );
    await peerCommitPush('Add webhook secret');

    const bodies = await pullBodies();
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({
      kind: 'addToSet',
      itemId: 'varaaaa9',
      item: { uid: 'varaaaa9', name: 'webhookSecret', value: '', type: 'secret' },
    });
  });

  it('a secret row the peer renamed keeps the local value under the new name', async () => {
    await peerEdit(TEMPLATE_FILE, (content) => content.replace('name: token', 'name: accessToken'));
    await peerCommitPush('Rename secret');

    const bodies = await pullBodies();
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({
      kind: 'addToSet',
      itemId: 'varaaaa2',
      item: { ...token, name: 'accessToken' },
    });
  });

  it('a secret row the peer removed leaves', async () => {
    await fs.rm(path.join(peer, ...TEMPLATE_FILE.split('/')));
    await peerCommitPush('Drop secret');

    expect(await pullBodies()).toEqual([
      { kind: 'removeFromSet', type: 'environment', id: 'envaaaaa', path: 'variables', itemId: 'varaaaa2' },
    ]);
  });
});

describe("pullWorkspaceTree — the workspace's rules file", () => {
  const out = async (...args: string[]): Promise<string> => (await raw(local, ...args)).stdout;
  const bodies = (applied: EmissionBatch[]) => applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body));
  const onDisk = (): Promise<string> => fs.readFile(path.join(local, SPEC_RULES_FILE), 'utf-8');
  const textWrite = (value: string) => ({
    kind: 'setField',
    type: 'spec-rules',
    id: 'spec-rules',
    path: 'text',
    value,
  });

  const HOUSE = '# house rules\nrules:\n  house-owner: warn\n';
  const STRICTER = '# house rules\nrules:\n  house-owner: error\n';
  const WIDER = `${HOUSE}  house-tag: warn\n`;

  /** The workspace holds a rules text and the branch commits it. */
  async function commitLocalRules(text: string): Promise<string> {
    state.specRules = { text };
    await materializer.flush();
    const result = await commitWorkspaceTree({ run, rootDir: local, message: 'Rules', identityEnv: IDENTITY_ENV });
    if (!result.ok || !result.committed) throw new Error('local rules commit failed');
    return result.sha;
  }

  /** Both sides hold `text`, committed. */
  async function shareRules(text: string): Promise<void> {
    await commitLocalRules(text);
    await raw(local, 'push', '--quiet', 'origin', 'main');
    const pulled = await raw(peer, 'pull', '--quiet', 'origin', 'main');
    if (pulled.code !== 0) throw new Error(`peer pull failed: ${pulled.stderr}`);
  }

  it("a rules file the peer added becomes the workspace's text, and stands on disk as the peer wrote it", async () => {
    await peerEdit(SPEC_RULES_FILE, () => HOUSE);
    const foreignSha = await peerCommitPush('Add house rules');

    const applied: EmissionBatch[] = [];
    const result = await doPull(applied, () => {
      state.specRules = { text: HOUSE };
    });
    expect(result).toMatchObject({ ok: true, upToDate: false, sha: foreignSha });
    expect(bodies(applied)).toEqual([textWrite(HOUSE)]);
    expect(await onDisk()).toBe(HOUSE);
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it("the peer's edit replaces the text whole, and the peer's removal leaves the workspace with no rules file", async () => {
    await shareRules(HOUSE);
    await peerEdit(SPEC_RULES_FILE, () => STRICTER);
    await peerCommitPush('Stricter rules');

    const edited: EmissionBatch[] = [];
    await doPull(edited, () => {
      state.specRules = { text: STRICTER };
    });
    expect(bodies(edited)).toEqual([textWrite(STRICTER)]);
    expect(await onDisk()).toBe(STRICTER);

    await fs.rm(path.join(peer, SPEC_RULES_FILE));
    await peerCommitPush('Drop house rules');
    const removed: EmissionBatch[] = [];
    const result = await doPull(removed, () => {
      state.specRules = null;
    });
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect(bodies(removed)).toEqual([{ kind: 'unsetField', type: 'spec-rules', id: 'spec-rules', path: 'text' }]);
    await expect(fs.access(path.join(local, SPEC_RULES_FILE))).rejects.toThrow();
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it('a text both sides changed is asked about as three whole files; the answer is the text the merge records', async () => {
    await shareRules(HOUSE);
    const localSha = await commitLocalRules(WIDER);
    await peerEdit(SPEC_RULES_FILE, () => STRICTER);
    const foreignSha = await peerCommitPush('Stricter rules');

    const applied: EmissionBatch[] = [];
    const first = await doPull(applied);
    expect(first).toMatchObject({ ok: false, reason: 'conflicts', conflicts: [SPEC_RULES_FILE] });
    const resolve = filesToAnswer(first);
    expect(resolve.files).toEqual([{ path: SPEC_RULES_FILE, base: HOUSE, theirs: STRICTER, mine: WIDER }]);
    expect(applied).toHaveLength(0);
    expect((await out('rev-parse', 'HEAD')).trim()).toBe(localSha);

    const answer = `${STRICTER}  house-tag: warn\n`;
    const result = await doPull(
      applied,
      () => {
        state.specRules = { text: answer };
      },
      undefined,
      { token: resolve.token, files: [{ path: SPEC_RULES_FILE, content: answer }] },
    );
    expect(result).toMatchObject({ ok: true, upToDate: false });
    expect(bodies(applied)).toEqual([textWrite(answer)]);
    expect((await out('rev-parse', 'HEAD^2')).trim()).toBe(foreignSha);
    expect(await out('show', `HEAD:${SPEC_RULES_FILE}`)).toBe(answer);
    expect(await countDirtyFiles(run, local)).toBe(0);
  });

  it('a text with Windows line ends is committed with Unix ones, while the file and the text stay as written', async () => {
    const asWritten = '# house rules\r\nrules:\r\n  house-owner: warn\r\n';
    await commitLocalRules(asWritten);

    expect(await out('show', `HEAD:${SPEC_RULES_FILE}`)).toBe(HOUSE);
    expect(await onDisk()).toBe(asWritten);
    expect(await countDirtyFiles(run, local)).toBe(0);
    expect((await materializer.flush()).written).toEqual([]);
  });
});
