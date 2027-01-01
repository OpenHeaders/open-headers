/**
 * Git plumbing — real tmp repos against the system binary
 * (the git-sync plan §3.3 / §7 / §10 Phase 3): init/adopt, temp-index
 * commits that never touch the user's staging area, hook enforcement,
 * identity fallback, porcelain feeds, and audit rows. The injected
 * runner env pins GIT_CONFIG_GLOBAL/GIT_CONFIG_NOSYSTEM so the
 * developer's own git config can never leak into assertions.
 */

import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { TREE_FILE_MAX_BYTES } from '@openheaders/core/workspace-tree';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isAudited, splitAtSubcommand } from '../../src/git/audit-classify';
import {
  createLocalBranch,
  deleteLocalBranch,
  fetchAllRemotes,
  listCommitRangeLog,
  updateBranchFromUpstream,
} from '../../src/git/branch-ops';
import { commitTreePaths, readCommitTree } from '../../src/git/commit-tree';
import { parseGitfile, resolveGitDirs } from '../../src/git/git-dir';
import { createGitExec, type GitAuditRow, type GitRunner, probeGitAvailability } from '../../src/git/git-exec';
import { addIgnoreEntry, checkIgnoreProvenance, removeIgnoreEntry } from '../../src/git/ignore-ops';
import { type GitObjectBatch, withObjectBatch } from '../../src/git/object-batch';
import { readCommitPatch } from '../../src/git/patch-ops';
import {
  addRemote,
  checkRemoteUrl,
  isSafeRemoteName,
  isSafeRemoteUrl,
  listRemotes,
  removeRemote,
  renameRemote,
  setRemoteUrl,
} from '../../src/git/remote-ops';
import {
  COMMIT_FILE_DIFF_MAX_BYTES,
  type CommitLogEntry,
  checkoutWorkspaceBranch,
  cleanUntracked,
  commitParents,
  commitWorkspaceTree,
  countDirtyFiles,
  countLeftRight,
  createAndSwitchBranch,
  createRescueBranch,
  currentBranch,
  diffForeignPaths,
  ensureWorkspaceRepo,
  fastForwardWorkspaceBranch,
  fetchWorkspaceRemote,
  gitOperationInProgress,
  intentToAddPaths,
  isAncestorOf,
  isCommitSha,
  isSafeRefName,
  isSafeTreePath,
  isShallowRepository,
  isWorkspaceRepo,
  LOG_SCOPE_HEAD,
  listCommitLog,
  listFileLog,
  listForeignAuthors,
  listLocalBranches,
  listRepoRefs,
  listTags,
  listTreeYamlPaths,
  listWorkingChanges,
  localHeadSha,
  mergeBaseOf,
  parsePorcelainCount,
  parseWorkingChanges,
  pushHeadToNewBranch,
  pushWorkspaceBranch,
  readCommitFileDiff,
  readWorkingFileDiff,
  refsStamp,
  repoArgs,
  resolveAuthorFilterValue,
  resolveCommitIdentity,
  resolveRefSha,
  resolveUpstream,
  stashWorkspaceTree,
  unlistedScopeRefs,
  userIndexHasStagedChanges,
  withCommitAttribution,
  workingChangesStamp,
} from '../../src/git/repo';
import {
  createLightweightTag,
  deleteLocalTag,
  pushTagsToRemote,
  pushTagToRemote,
  refRuns,
} from '../../src/git/tag-ops';
import {
  checkoutPathsFromCommit,
  listHeadTreePaths,
  listTreeEntries,
  readTreeEntryText,
  snapshotWorkingTree,
  treeWithFiles,
  treeWithWorkingFiles,
} from '../../src/git/tree-ops';
import { validateUserCommitInput } from '../../src/workspace-tree/runtime/user-commit';
import { objects } from './_log-history-repo';

let tmpDir: string;
let auditRows: GitAuditRow[];
let run: GitRunner;

/** Isolate every invocation from the developer's global/system git config. */
function isolated(base: GitRunner): GitRunner {
  return (args, options) =>
    base(args, {
      ...options,
      env: { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', ...options.env },
    });
}

const IDENTITY = { name: 'Probe Operator', email: null };
const IDENTITY_ENV = {
  GIT_AUTHOR_NAME: 'Probe Operator',
  GIT_AUTHOR_EMAIL: 'probe-operator@users.noreply.openheaders.com',
  GIT_COMMITTER_NAME: 'Probe Operator',
  GIT_COMMITTER_EMAIL: 'probe-operator@users.noreply.openheaders.com',
};

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-git-'));
  auditRows = [];
  run = isolated(createGitExec({ audit: (row) => auditRows.push(row) }));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

async function write(rel: string, content: string): Promise<void> {
  const target = path.join(tmpDir, rel);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content, 'utf-8');
}

/**
 * Another git process holding the REAL index's lock — what a `git add`
 * or a commit in a terminal or an IDE does while it writes the index.
 * `forMs` gives it up after that long; absent, it is held until `end`.
 */
async function heldElsewhere(rootDir: string, forMs?: number): Promise<{ lock: string; end: () => Promise<void> }> {
  const lock = path.join((await resolveGitDirs(rootDir)).gitDir, 'index.lock');
  await fs.writeFile(lock, '', { flag: 'wx' });
  const end = (): Promise<void> => fs.rm(lock, { force: true });
  if (forMs !== undefined) setTimeout(() => void end(), forMs);
  return { lock, end };
}

const exists = (target: string): Promise<boolean> =>
  fs.access(target).then(
    () => true,
    () => false,
  );

const realIndexPath = (rootDir: string): string => path.join(rootDir, '.git', 'index');

/**
 * True when a `git status` that MAY write the index back finds nothing
 * to write: every entry already carries the stat data of its file. The
 * app's own reads never write it back, so an index left without that
 * data costs every later read a hash of every tracked file.
 */
async function indexIsRefreshed(rootDir: string): Promise<boolean> {
  const before = await fs.readFile(realIndexPath(rootDir));
  await run([...repoArgs(rootDir), 'status', '--porcelain', '-z'], { cwd: rootDir, env: { GIT_OPTIONAL_LOCKS: '1' } });
  return (await fs.readFile(realIndexPath(rootDir))).equals(before);
}

async function initialCommit(): Promise<void> {
  await ensureWorkspaceRepo(run, tmpDir);
  await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
  const result = await commitWorkspaceTree({
    run,
    rootDir: tmpDir,
    message: 'Initial tree',
    identityEnv: IDENTITY_ENV,
  });
  if (!result.ok || !result.committed) throw new Error('initial commit failed');
}

describe('probeGitAvailability', () => {
  it('finds the system git', async () => {
    const availability = await probeGitAvailability(run, tmpDir);
    expect(availability.available).toBe(true);
    if (availability.available) expect(availability.version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('degrades loudly when the binary is missing', async () => {
    const missing = isolated(createGitExec({ gitBinary: '/nonexistent/openheaders-git' }));
    const availability = await probeGitAvailability(missing, tmpDir);
    expect(availability).toEqual({ available: false, reason: 'missing' });
  });
});

describe('git-exec process discipline', () => {
  it('pins auto-maintenance to the foreground at command scope', async () => {
    const maintenance = await run(['config', '--get', 'maintenance.autoDetach'], { cwd: tmpDir });
    const gc = await run(['config', '--get', 'gc.autoDetach'], { cwd: tmpDir });
    expect(maintenance.stdout.trim()).toBe('false');
    expect(gc.stdout.trim()).toBe('false');
  });

  it('a read never writes the index — every invocation opts out of the optional lock', async () => {
    await initialCommit();
    // Same bytes, another mtime: the index's stat data no longer matches the file.
    const past = new Date('2020-01-01T00:00:00Z');
    await fs.utimes(path.join(tmpDir, 'workspace.yaml'), past, past);
    const before = await fs.readFile(realIndexPath(tmpDir));

    expect(await countDirtyFiles(run, tmpDir)).toBe(0);
    // A status that refreshed the entry and wrote it back would have held `index.lock` to do it.
    expect((await fs.readFile(realIndexPath(tmpDir))).equals(before)).toBe(true);
  });
});

describe('ensureWorkspaceRepo', () => {
  it('inits a fresh repo and adopts it on the second call', async () => {
    expect(await isWorkspaceRepo(run, tmpDir)).toBe(false);
    expect(await ensureWorkspaceRepo(run, tmpDir)).toEqual({ ok: true, initialized: true });
    expect(await isWorkspaceRepo(run, tmpDir)).toBe(true);
    expect(await ensureWorkspaceRepo(run, tmpDir)).toEqual({ ok: true, initialized: false });
  });
});

describe('resolveCommitIdentity', () => {
  it('falls back to the synthetic identity when git config is silent', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    const resolved = await resolveCommitIdentity(run, tmpDir, IDENTITY);
    expect(resolved.synthetic).toBe(true);
    expect(resolved.env).toEqual(IDENTITY_ENV);
  });

  it('leaves a fully configured identity to git itself', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    await run(['--git-dir', path.join(tmpDir, '.git'), 'config', 'user.name', 'Dana Ferrand'], { cwd: tmpDir });
    await run(['--git-dir', path.join(tmpDir, '.git'), 'config', 'user.email', 'dana@openheaders.io'], {
      cwd: tmpDir,
    });
    const resolved = await resolveCommitIdentity(run, tmpDir, IDENTITY);
    expect(resolved).toEqual({ env: {}, synthetic: false });
  });

  it('fills only the missing half of a partial config', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    await run(['--git-dir', path.join(tmpDir, '.git'), 'config', 'user.name', 'Dana Ferrand'], { cwd: tmpDir });
    const resolved = await resolveCommitIdentity(run, tmpDir, IDENTITY);
    expect(resolved.synthetic).toBe(true);
    expect(Object.keys(resolved.env).sort()).toEqual(['GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_EMAIL']);
  });
});

describe('withCommitAttribution', () => {
  const ALICE = { name: 'Alice', email: 'alice@users.noreply.openheaders.com' };
  const BOB = { name: 'Bob', email: 'bob@users.noreply.openheaders.com' };

  it('passes through untouched with no contributors', () => {
    expect(withCommitAttribution(IDENTITY_ENV, 'Update request', [])).toEqual({
      env: IDENTITY_ENV,
      message: 'Update request',
    });
  });

  it('a sole contributor becomes the author; the committer stays the operator', () => {
    const attributed = withCommitAttribution(IDENTITY_ENV, 'Update request', [ALICE]);
    expect(attributed.message).toBe('Update request');
    expect(attributed.env.GIT_AUTHOR_NAME).toBe('Alice');
    expect(attributed.env.GIT_AUTHOR_EMAIL).toBe('alice@users.noreply.openheaders.com');
    expect(attributed.env.GIT_COMMITTER_NAME).toBe('Probe Operator');
    expect(attributed.env.GIT_COMMITTER_EMAIL).toBe('probe-operator@users.noreply.openheaders.com');
  });

  it('several contributors keep the operator author and ride as deduped trailers', () => {
    const attributed = withCommitAttribution(IDENTITY_ENV, 'Update request', [ALICE, BOB, ALICE]);
    expect(attributed.env).toEqual(IDENTITY_ENV);
    expect(attributed.message).toBe(
      'Update request\n\n' +
        'Co-Authored-By: Alice <alice@users.noreply.openheaders.com>\n' +
        'Co-Authored-By: Bob <bob@users.noreply.openheaders.com>',
    );
  });

  it('the single-author env lands on a real commit — blame answers the contributor', async () => {
    await initialCommit();
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Renamed\n');
    const attributed = withCommitAttribution(IDENTITY_ENV, 'Rename workspace', [ALICE]);
    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: attributed.message,
      identityEnv: attributed.env,
    });
    expect(result.ok && result.committed).toBe(true);
    const show = await run(['-C', tmpDir, 'log', '-1', '--format=%an <%ae>%n%cn <%ce>'], { cwd: tmpDir });
    expect(show.stdout.trim().split('\n')).toEqual([
      'Alice <alice@users.noreply.openheaders.com>',
      'Probe Operator <probe-operator@users.noreply.openheaders.com>',
    ]);
  });
});

describe('commitWorkspaceTree', () => {
  it('commits the tree with the synthetic identity and skips empty follow-ups', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    const first = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Add workspace manifest',
      identityEnv: IDENTITY_ENV,
    });
    expect(first).toMatchObject({ ok: true, committed: true });
    if (first.ok && first.committed) expect(first.sha).toMatch(/^[0-9a-f]{40}$/);

    const author = await run(['--git-dir', path.join(tmpDir, '.git'), 'log', '-1', '--format=%an <%ae>'], {
      cwd: tmpDir,
    });
    expect(author.stdout.trim()).toBe('Probe Operator <probe-operator@users.noreply.openheaders.com>');

    const second = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'No-op',
      identityEnv: IDENTITY_ENV,
    });
    expect(second).toEqual({ ok: true, committed: false });
  });

  it('a committed path leaves no staged snapshot behind — index == HEAD for what the commit consumed', async () => {
    await initialCommit();
    // The user stages v1, then keeps editing — the classic add -p
    // shape: index holds their crafted snapshot, worktree moved on.
    await write('user-draft.yaml', 'draft: v1\n');
    await run(['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, 'add', '--', 'user-draft.yaml'], {
      cwd: tmpDir,
    });
    await write('user-draft.yaml', 'draft: v2\n');
    expect(await userIndexHasStagedChanges(run, tmpDir)).toBe(true);

    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Add rule',
      identityEnv: IDENTITY_ENV,
    });
    expect(result).toMatchObject({ ok: true, committed: true });

    // The commit consumed the worktree (v2); the stale v1 snapshot
    // would otherwise read as `MM` against a HEAD the worktree already
    // equals — a row no commit from here could ever change.
    const stagedBlob = await run(
      ['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, 'show', ':user-draft.yaml'],
      { cwd: tmpDir },
    );
    expect(stagedBlob.stdout).toBe('draft: v2\n');
    expect(await userIndexHasStagedChanges(run, tmpDir)).toBe(false);
    const status = await run(['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, 'status', '--porcelain'], {
      cwd: tmpDir,
    });
    expect(status.stdout).toBe('');
  });

  it('the resynced index carries the stat data of every file — no later read hashes the tree again', async () => {
    await initialCommit();
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const whole = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Add rule', identityEnv: IDENTITY_ENV });
    expect(whole).toMatchObject({ ok: true, committed: true });
    expect(await indexIsRefreshed(tmpDir)).toBe(true);

    // Beside a staged user path the resync is per path.
    await write('user-draft.yaml', 'draft: v1\n');
    await run([...repoArgs(tmpDir), 'add', '--', 'user-draft.yaml'], { cwd: tmpDir });
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\nname: Block\n');
    const perPath = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Name rule',
      identityEnv: IDENTITY_ENV,
      paths: ['rules/block-r0000001/rule.yaml'],
    });
    expect(perPath).toMatchObject({ ok: true, committed: true });
    expect(await indexIsRefreshed(tmpDir)).toBe(true);
  });

  it('a commit waits out a lock another git process held for a moment — the index follows it', async () => {
    await initialCommit();
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const busy = await heldElsewhere(tmpDir, 120);
    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Add rule',
      identityEnv: IDENTITY_ENV,
    });
    expect(result).toMatchObject({ ok: true, committed: true });
    expect(await exists(busy.lock)).toBe(false);
    const status = await run([...repoArgs(tmpDir), 'status', '--porcelain'], { cwd: tmpDir });
    expect(status.stdout).toBe('');
  });

  it('a lock that never clears refuses the commit — nothing is recorded and the lock is left to its owner', async () => {
    await initialCommit();
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const before = await fs.readFile(realIndexPath(tmpDir));
    const busy = await heldElsewhere(tmpDir);
    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Add rule',
      identityEnv: IDENTITY_ENV,
    });
    expect(result).toMatchObject({ ok: false, reason: 'index-locked' });
    const head = await run([...repoArgs(tmpDir), 'log', '-1', '--format=%s'], { cwd: tmpDir });
    expect(head.stdout.trim()).toBe('Initial tree');
    expect((await fs.readFile(realIndexPath(tmpDir))).equals(before)).toBe(true);
    // A lock found held is never ours to remove, however long it has stood.
    expect(await exists(busy.lock)).toBe(true);
    await busy.end();

    const retried = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Add rule', identityEnv: IDENTITY_ENV });
    expect(retried).toMatchObject({ ok: true, committed: true });
  });

  it('the lock is held across the commit and its hooks — a hook that stages a file still works under it', async () => {
    await initialCommit();
    const gitDir = path.join(tmpDir, '.git');
    await fs.mkdir(path.join(gitDir, 'hooks'), { recursive: true });
    await fs.writeFile(
      path.join(gitDir, 'hooks', 'pre-commit'),
      [
        '#!/bin/sh',
        `test -f "${gitDir}/index.lock" || { echo "the index lock is not held" >&2; exit 1; }`,
        `grep -q "^pid ${process.pid}$" "${gitDir}/index~pid.lock" || { echo "the lock names no holder" >&2; exit 1; }`,
        // An outside writer of the real index is refused while the pass runs.
        'env -u GIT_INDEX_FILE git add workspace.yaml 2>&1 | grep -q "index.lock" || { echo "an outside add was not refused by the lock" >&2; exit 1; }',
        'echo generated > generated.txt',
        'git add generated.txt',
        '',
      ].join('\n'),
      { mode: 0o755 },
    );
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const result = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Add rule', identityEnv: IDENTITY_ENV });
    expect(result).toMatchObject({ ok: true, committed: true });

    const committed = await run([...repoArgs(tmpDir), 'show', '--name-only', '--format=', 'HEAD'], { cwd: tmpDir });
    expect(committed.stdout.trim().split('\n').sort()).toEqual(['generated.txt', 'rules/block-r0000001/rule.yaml']);
    for (const leftover of ['index.lock', 'index~pid.lock', 'index.oh-next']) {
      expect(await exists(path.join(gitDir, leftover))).toBe(false);
    }
    const status = await run([...repoArgs(tmpDir), 'status', '--porcelain'], { cwd: tmpDir });
    expect(status.stdout).toBe('');
    expect(await indexIsRefreshed(tmpDir)).toBe(true);
  });

  it('a commit a hook rejects gives the lock up and leaves the index as found', async () => {
    await initialCommit();
    const gitDir = path.join(tmpDir, '.git');
    await fs.mkdir(path.join(gitDir, 'hooks'), { recursive: true });
    await fs.writeFile(path.join(gitDir, 'hooks', 'pre-commit'), '#!/bin/sh\necho "hook says no" >&2\nexit 1\n', {
      mode: 0o755,
    });
    await write('user-draft.yaml', 'draft: v1\n');
    await run([...repoArgs(tmpDir), 'add', '--', 'user-draft.yaml'], { cwd: tmpDir });
    const before = await fs.readFile(realIndexPath(tmpDir));

    const result = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Blocked', identityEnv: IDENTITY_ENV });
    expect(result).toMatchObject({ ok: false, reason: 'commit-failed' });
    expect(await exists(path.join(gitDir, 'index.lock'))).toBe(false);
    expect((await fs.readFile(realIndexPath(tmpDir))).equals(before)).toBe(true);
  });

  it('a committed path outside ASCII is refreshed like any other — never left as a staged deletion plus untracked', async () => {
    await initialCommit();
    // A staged user path takes the per-path refresh (not the whole-index read-tree).
    await write('user-draft.yaml', 'draft: v1\n');
    await run(['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, 'add', '--', 'user-draft.yaml'], {
      cwd: tmpDir,
    });
    await write('docs/Ünïcode notes.md', '# notes\n');
    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Add notes',
      identityEnv: IDENTITY_ENV,
    });
    expect(result).toMatchObject({ ok: true, committed: true });
    const status = await run(
      ['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, 'status', '--porcelain', '-z'],
      { cwd: tmpDir },
    );
    expect(status.stdout).toBe('');
  });

  it('intent-to-add tracks a file as added with nothing staged: the busy probe reads clean, an unrelated commit keeps the entry, the next commit lands it', async () => {
    await initialCommit();
    await write('notes.md', '# notes\n');
    expect(await intentToAddPaths(run, tmpDir, ['notes.md'])).toEqual({ ok: true });
    const porcelain = () =>
      run(['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, 'status', '--porcelain', '-z'], {
        cwd: tmpDir,
      });
    expect((await porcelain()).stdout).toBe(' A notes.md\0');
    expect(await userIndexHasStagedChanges(run, tmpDir)).toBe(false);

    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const other = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Add rule',
      identityEnv: IDENTITY_ENV,
      paths: ['rules/block-r0000001/rule.yaml'],
    });
    expect(other).toMatchObject({ ok: true, committed: true });
    expect((await porcelain()).stdout).toBe(' A notes.md\0');

    const landed = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Add notes', identityEnv: IDENTITY_ENV });
    expect(landed).toMatchObject({ ok: true, committed: true });
    expect((await porcelain()).stdout).toBe('');
  });

  it('leaves the repo normal after a clean-index engine commit — git status stays quiet', async () => {
    await initialCommit();
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Add rule',
      identityEnv: IDENTITY_ENV,
    });
    expect(result).toMatchObject({ ok: true, committed: true });
    expect(await userIndexHasStagedChanges(run, tmpDir)).toBe(false);
    expect(await countDirtyFiles(run, tmpDir)).toBe(0);
  });

  it('respects .gitignore — the sidecar and secrets never enter a commit', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    await write('.gitignore', '.oh/\n*.secret.yaml\n');
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    await write('.oh/lock', '{}');
    await write('environments/dev-eeeeeeee.secret.yaml', 'variables: []\n');
    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Initial tree',
      identityEnv: IDENTITY_ENV,
    });
    expect(result).toMatchObject({ ok: true, committed: true });
    const listed = await run(['--git-dir', path.join(tmpDir, '.git'), 'ls-tree', '-r', '--name-only', 'HEAD'], {
      cwd: tmpDir,
    });
    const paths = listed.stdout.trim().split('\n');
    expect(paths).toContain('workspace.yaml');
    expect(paths).toContain('.gitignore');
    expect(paths.some((entry) => entry.startsWith('.oh/'))).toBe(false);
    expect(paths.some((entry) => entry.endsWith('.secret.yaml'))).toBe(false);
  });

  it('a failing pre-commit hook blocks the commit and surfaces its output', async () => {
    await initialCommit();
    const hookPath = path.join(tmpDir, '.git', 'hooks', 'pre-commit');
    await fs.mkdir(path.dirname(hookPath), { recursive: true });
    await fs.writeFile(hookPath, '#!/bin/sh\necho "hook says no" >&2\nexit 1\n', { mode: 0o755 });

    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Renamed\n');
    const blocked = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Rename workspace',
      identityEnv: IDENTITY_ENV,
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.reason).toBe('commit-failed');
      expect(blocked.detail).toContain('hook says no');
    }

    const bypassed = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Rename workspace',
      identityEnv: IDENTITY_ENV,
      bypassHooks: true,
    });
    expect(bypassed).toMatchObject({ ok: true, committed: true });
  });

  it('audits state-changing commands but not reads', async () => {
    await initialCommit();
    const audited = auditRows.map((row) => row.command[0]);
    expect(audited).toContain('init');
    expect(audited).toContain('add');
    expect(audited).toContain('commit');
    expect(audited).not.toContain('status');
    expect(audited).not.toContain('rev-parse');
    // Console-feed fields: wall-clock + captured output per row, the
    // arg vector split at the subcommand (the pinned repo options first).
    const commitRow = auditRows.find((row) => row.command[0] === 'commit');
    expect(commitRow?.at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(commitRow?.cwd).toBe(tmpDir);
    expect(commitRow?.options).toEqual(['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir]);
    expect(commitRow?.output).toContain('Initial tree');
  });

  it('audits dual-use subcommands only in their write forms', async () => {
    await initialCommit();
    const before = auditRows.length;
    await currentBranch(run, tmpDir);
    expect(auditRows.length).toBe(before);

    const repo = ['--git-dir', '/repo/.git', '--work-tree', '/repo'];
    expect(isAudited([...repo, 'symbolic-ref', '--short', '-q', 'HEAD'])).toBe(false);
    expect(isAudited([...repo, 'config', '--get', 'user.email'])).toBe(false);
    expect(isAudited([...repo, 'symbolic-ref', 'HEAD', 'refs/heads/main'])).toBe(true);
    expect(isAudited([...repo, 'symbolic-ref', '--delete', 'refs/heads/tmp'])).toBe(true);
    expect(isAudited([...repo, 'config', 'user.email', 'engine@openheaders.io'])).toBe(true);
    // Every reading form of config stays out — the remotes' list is one.
    expect(isAudited([...repo, 'config', '-z', '--get-regexp', '^remote\\..*\\.(url|pushurl)$'])).toBe(false);
    expect(isAudited([...repo, 'config', '--get-all', 'remote.origin.fetch'])).toBe(false);
    expect(isAudited([...repo, 'config', '--list'])).toBe(false);
    expect(isAudited([...repo, 'config', '-l'])).toBe(false);
    expect(isAudited([...repo, 'config', '--unset', 'user.email'])).toBe(true);
    // A remote's list and its readings stay out; what defines, renames or drops one is listed.
    expect(isAudited([...repo, 'remote'])).toBe(false);
    expect(isAudited([...repo, 'remote', '-v'])).toBe(false);
    expect(isAudited([...repo, 'remote', 'get-url', 'origin'])).toBe(false);
    expect(isAudited([...repo, 'remote', 'add', 'origin', 'https://openheaders.io/one.git'])).toBe(true);
    expect(isAudited([...repo, 'remote', 'set-url', '--push', 'origin', 'https://openheaders.io/one.git'])).toBe(true);
    expect(isAudited([...repo, 'remote', 'rename', 'origin', 'upstream'])).toBe(true);
    expect(isAudited([...repo, 'remote', 'remove', 'origin'])).toBe(true);
  });

  it('audits what is asked of a remote, with its answer — it writes nothing, and it left the machine', async () => {
    await initialCommit();
    const before = auditRows.length;
    await listRemotes(run, tmpDir);
    expect(auditRows.length).toBe(before);

    await checkRemoteUrl(run, tmpDir, 'nothing-here.git', 'any');
    const asked = auditRows.slice(before);
    expect(asked.map((row) => row.command)).toEqual([['ls-remote', '--', 'nothing-here.git', 'HEAD']]);
    expect(asked[0].code).not.toBe(0);
    expect(asked[0].output).toContain("'nothing-here.git' does not appear to be a git repository");
  });

  it('splits an arg vector at the subcommand, global options first', () => {
    const repo = ['--git-dir', '/repo/.git', '--work-tree', '/repo'];
    expect(splitAtSubcommand([...repo, 'fetch', '--quiet'])).toEqual({ options: repo, command: ['fetch', '--quiet'] });
    expect(splitAtSubcommand(['-c', 'core.quotepath=false', 'commit', '-m', 'x'])).toEqual({
      options: ['-c', 'core.quotepath=false'],
      command: ['commit', '-m', 'x'],
    });
    expect(splitAtSubcommand(['version'])).toEqual({ options: [], command: ['version'] });
    expect(splitAtSubcommand(['--version'])).toEqual({ options: ['--version'], command: [] });
  });
});

const RITA_ENV = {
  GIT_AUTHOR_NAME: 'Remote Rita',
  GIT_AUTHOR_EMAIL: 'rita@openheaders.io',
  GIT_COMMITTER_NAME: 'Remote Rita',
  GIT_COMMITTER_EMAIL: 'rita@openheaders.io',
};

describe('remote plumbing (Phase 4)', () => {
  let bare: string;
  let repoA: string;
  let repoB: string;

  const raw = (dir: string, ...args: string[]) =>
    run(['--git-dir', path.join(dir, '.git'), '--work-tree', dir, ...args], { cwd: dir });

  const writeIn = async (dir: string, rel: string, content: string): Promise<void> => {
    const target = path.join(dir, rel);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, 'utf-8');
  };

  const commitIn = async (dir: string, message: string, env = IDENTITY_ENV): Promise<string> => {
    const result = await commitWorkspaceTree({ run, rootDir: dir, message, identityEnv: env });
    if (!result.ok || !result.committed) throw new Error(`commit failed in ${dir}`);
    return result.sha;
  };

  beforeEach(async () => {
    bare = path.join(tmpDir, 'remote.git');
    repoA = path.join(tmpDir, 'a');
    repoB = path.join(tmpDir, 'b');
    await run(['init', '--bare', bare], { cwd: tmpDir });
    await run(['--git-dir', bare, 'symbolic-ref', 'HEAD', 'refs/heads/main'], { cwd: tmpDir });
    await fs.mkdir(repoA, { recursive: true });
    await ensureWorkspaceRepo(run, repoA);
    await raw(repoA, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    await writeIn(repoA, 'workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    await commitIn(repoA, 'Initial tree');
    await raw(repoA, 'remote', 'add', 'origin', bare);
    await raw(repoA, 'push', '--quiet', '-u', 'origin', 'main');
    await run(['clone', '--quiet', bare, repoB], { cwd: tmpDir });
  });

  it('resolveUpstream reads the tracking ref; fetch refreshes ahead/behind', async () => {
    const atRest = await resolveUpstream(run, repoB);
    expect(atRest).toMatchObject({ upstream: 'origin/main', ahead: 0, behind: 0 });

    await writeIn(repoA, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await commitIn(repoA, 'Add rule');
    await raw(repoA, 'push', '--quiet', 'origin', 'main');

    // Non-mutating until fetched: the stale tracking ref still says 0.
    const stale = await resolveUpstream(run, repoB);
    expect(stale?.behind).toBe(0);

    expect(await fetchWorkspaceRemote(run, repoB)).toEqual({ ok: true });
    const fresh = await resolveUpstream(run, repoB);
    expect(fresh?.behind).toBe(1);
    expect(fresh?.ahead).toBe(0);
    const remoteHead = await raw(repoA, 'rev-parse', 'HEAD');
    expect(fresh?.sha).toBe(remoteHead.stdout.trim());
  });

  it('resolveUpstream is null without an upstream', async () => {
    expect(await resolveUpstream(run, repoA)).not.toBeNull();
    const lone = path.join(tmpDir, 'lone');
    await fs.mkdir(lone, { recursive: true });
    await ensureWorkspaceRepo(run, lone);
    expect(await resolveUpstream(run, lone)).toBeNull();
  });

  it("readCommitTree reads a ref's documents — a manifest with the files beside it — and leaves the user's own files out", async () => {
    const requestDir = 'requests/probes-c0000001/health-r0000001';
    await writeIn(repoA, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await writeIn(repoA, `${requestDir}/request.yaml`, 'schemaVersion: 5\nuid: r0000002\n');
    await writeIn(repoA, `${requestDir}/body.json`, '{"probe":true}\n');
    await writeIn(repoA, `${requestDir}/pre-request.js`, 'console.log(1);\n');
    await writeIn(repoA, 'README.md', '# mine\n');
    await writeIn(repoA, 'k8s/deploy.yaml', 'kind: Deployment\n');
    await commitIn(repoA, 'Add rule, request + own files');
    await raw(repoA, 'push', '--quiet', 'origin', 'main');
    await fetchWorkspaceRemote(run, repoB);
    const upstream = await resolveUpstream(run, repoB);
    const tree = await withObjectBatch(objects, repoB, (batch) =>
      readCommitTree(run, batch, repoB, upstream?.sha ?? ''),
    );
    expect(tree?.unread).toEqual([]);
    const byPath = new Map((tree?.files ?? []).map((file) => [file.path, file.content]));
    expect([...byPath.keys()].sort()).toEqual([
      `${requestDir}/body.json`,
      `${requestDir}/pre-request.js`,
      `${requestDir}/request.yaml`,
      'rules/block-r0000001/rule.yaml',
      'workspace.yaml',
    ]);
    expect(byPath.get('rules/block-r0000001/rule.yaml')).toBe('schemaVersion: 5\nuid: r0000001\n');
    expect(byPath.get(`${requestDir}/body.json`)).toBe('{"probe":true}\n');
  });

  describe('readCommitTree, its listing and its batch', () => {
    const hashOf = (file: string): string => createHash('sha1').update(file).digest('hex');
    const textOf = (file: string): string => `text of ${hashOf(file)}`;

    /**
     * A git that lists `entries` (path, bytes; `submodule` for an entry
     * that is no blob) and a batch that answers any blob asked for by
     * its hash. `asks` are the hashes each read of the batch asked,
     * `ran` the git commands run.
     */
    function gitListing(
      entries: ReadonlyArray<readonly [path: string, bytes: number | 'submodule']>,
      blobs: 'come' | 'missing' | 'gone' = 'come',
    ) {
      const asks: string[][] = [];
      const ran: string[] = [];
      const stub: GitRunner = async (args) => {
        ran.push(splitAtSubcommand(args).command[0]);
        // As git prints it: the size right-aligned in a padded column, a dash for what is no blob.
        const lines = entries.map(([file, bytes]) =>
          bytes === 'submodule'
            ? `160000 commit ${hashOf(file)}       -\t${file}`
            : `100644 blob ${hashOf(file)} ${String(bytes).padStart(7)}\t${file}`,
        );
        return {
          code: 0,
          stdout: lines.map((line) => `${line}\0`).join(''),
          stderr: '',
          spawnFailed: false,
          timedOut: false,
        };
      };
      const batch: GitObjectBatch = {
        readCommits: async () => null,
        readBlobs: async (shas) => {
          asks.push([...shas]);
          if (blobs === 'gone') return null;
          return shas.map((sha) => (blobs === 'come' ? Buffer.from(`text of ${sha}`) : null));
        },
        close: () => undefined,
      };
      return { stub, batch, asks, ran };
    }
    const SPEC = 'specs/pets-ssssssss/spec.yaml';
    const INDEX = 'specs/pets-ssssssss/index.yaml';

    it('reads every document through the batch by the hash its listing gives — no git a file', async () => {
      const { stub, batch, asks, ran } = gitListing([
        ['README.md', 12],
        [INDEX, 20],
        [SPEC, 134],
        ['workspace.yaml', 43],
      ]);
      const tree = await readCommitTree(stub, batch, tmpDir, 'HEAD');
      expect(tree?.files).toEqual([
        { path: INDEX, content: textOf(INDEX) },
        { path: SPEC, content: textOf(SPEC) },
        { path: 'workspace.yaml', content: textOf('workspace.yaml') },
      ]);
      expect(asks).toEqual([[hashOf(INDEX), hashOf(SPEC), hashOf('workspace.yaml')]]);
      expect(ran).toEqual(['ls-tree']);
    });

    it('a document file over the limit is never asked for: it comes back too large, and the rest is read', async () => {
      const { stub, batch, asks } = gitListing([
        ['README.md', TREE_FILE_MAX_BYTES + 5],
        [INDEX, TREE_FILE_MAX_BYTES + 1],
        [SPEC, 134],
        ['workspace.yaml', 43],
      ]);
      const tree = await readCommitTree(stub, batch, tmpDir, 'HEAD');
      expect(tree?.files.map((file) => file.path)).toEqual([SPEC, 'workspace.yaml']);
      // A file of the user's own is neither read nor counted, whatever its size.
      expect(tree?.unread).toEqual([{ path: INDEX, cause: 'too-large' }]);
      expect(asks).toEqual([[hashOf(SPEC), hashOf('workspace.yaml')]]);
      expect(tree === null ? [] : [...commitTreePaths(tree)].sort()).toEqual([INDEX, SPEC, 'workspace.yaml']);
    });

    it('a document file of exactly the limit is read', async () => {
      const { stub, batch, asks } = gitListing([
        [INDEX, TREE_FILE_MAX_BYTES],
        [SPEC, 134],
      ]);
      const tree = await readCommitTree(stub, batch, tmpDir, 'HEAD');
      expect(tree?.unread).toEqual([]);
      expect(asks).toEqual([[hashOf(INDEX), hashOf(SPEC)]]);
    });

    it('asks for a large tree in parts — no one ask brings more than four files of the limit', async () => {
      const large = ['a', 'b', 'c', 'd', 'e'].map((name) => `specs/pets-ssssssss/${name}.yaml`);
      const { stub, batch, asks } = gitListing([
        ...large.map((file) => [file, TREE_FILE_MAX_BYTES] as const),
        [SPEC, 134],
      ]);
      const tree = await readCommitTree(stub, batch, tmpDir, 'HEAD');
      expect(asks).toEqual([large.slice(0, 4).map(hashOf), [hashOf(large[4]), hashOf(SPEC)]]);
      expect(tree?.files.map((file) => file.path)).toEqual([...large, SPEC]);
    });

    it('a submodule’s entry is no file of the tree: not asked for, not a document’s file, not unread', async () => {
      const { stub, batch, asks } = gitListing([
        [INDEX, 'submodule'],
        [SPEC, 134],
      ]);
      const tree = await readCommitTree(stub, batch, tmpDir, 'HEAD');
      expect(tree).toEqual({ files: [{ path: SPEC, content: textOf(SPEC) }], unread: [] });
      expect(asks).toEqual([[hashOf(SPEC)]]);
    });

    it('a blob that does not come answers null — nothing is concluded from a tree read in part', async () => {
      const missing = gitListing([[SPEC, 134]], 'missing');
      expect(await readCommitTree(missing.stub, missing.batch, tmpDir, 'HEAD')).toBeNull();
      const gone = gitListing([[SPEC, 134]], 'gone');
      expect(await readCommitTree(gone.stub, gone.batch, tmpDir, 'HEAD')).toBeNull();
    });
  });

  it('diffForeignPaths classifies changed/removed against the merge base; null base lists everything', async () => {
    const baseSha = (await raw(repoA, 'rev-parse', 'HEAD')).stdout.trim();
    await writeIn(repoA, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await writeIn(repoA, 'workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Renamed\n');
    await commitIn(repoA, 'Add + rename');
    await fs.rm(path.join(repoA, 'rules'), { recursive: true });
    await commitIn(repoA, 'Delete rule');
    const foreignSha = (await raw(repoA, 'rev-parse', 'HEAD')).stdout.trim();

    const diff = await diffForeignPaths(run, repoA, baseSha, foreignSha);
    expect(diff?.changed).toEqual(new Set(['workspace.yaml']));
    expect(diff?.removed).toEqual(new Set());

    const full = await diffForeignPaths(run, repoA, null, foreignSha);
    expect(full?.changed.has('workspace.yaml')).toBe(true);
    expect(full?.removed.size).toBe(0);

    const midSha = (await raw(repoA, 'rev-parse', 'HEAD~1')).stdout.trim();
    const withRemoval = await diffForeignPaths(run, repoA, midSha, foreignSha);
    expect(withRemoval?.removed).toEqual(new Set(['rules/block-r0000001/rule.yaml']));

    expect(await mergeBaseOf(run, repoA, baseSha, foreignSha)).toBe(baseSha);
  });

  it('listForeignAuthors names the foreign-only commit authors uniquely', async () => {
    await writeIn(repoA, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await commitIn(repoA, 'Rita adds a rule', RITA_ENV);
    await writeIn(repoA, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\nenabled: true\n');
    await commitIn(repoA, 'Rita edits it again', RITA_ENV);
    await raw(repoA, 'push', '--quiet', 'origin', 'main');
    await fetchWorkspaceRemote(run, repoB);
    const upstream = await resolveUpstream(run, repoB);
    const authors = await listForeignAuthors(run, repoB, 'HEAD', upstream?.sha ?? '');
    expect(authors).toEqual(['Remote Rita <rita@openheaders.io>']);
  });

  it('mergeParent records a two-parent commit through the temp-index path and leaves no MERGE_HEAD', async () => {
    // Diverge: B commits locally, A pushes a foreign rule.
    await writeIn(repoB, 'templates/local-t0000001/template.yaml', 'schemaVersion: 5\nuid: t0000001\n');
    const localSha = await commitIn(repoB, 'Local template');
    await writeIn(repoA, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await commitIn(repoA, 'Foreign rule', RITA_ENV);
    await raw(repoA, 'push', '--quiet', 'origin', 'main');
    await fetchWorkspaceRemote(run, repoB);
    const upstream = await resolveUpstream(run, repoB);
    expect(upstream?.behind).toBe(1);

    // The engine-converged tree: B's worktree gains the foreign rule.
    await writeIn(repoB, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const merged = await commitWorkspaceTree({
      run,
      rootDir: repoB,
      message: 'Merge origin/main\n\nCo-Authored-By: Remote Rita <rita@openheaders.io>',
      identityEnv: IDENTITY_ENV,
      mergeParent: upstream?.sha ?? '',
    });
    expect(merged).toMatchObject({ ok: true, committed: true });

    const p1 = await raw(repoB, 'rev-parse', 'HEAD^1');
    const p2 = await raw(repoB, 'rev-parse', 'HEAD^2');
    expect(p1.stdout.trim()).toBe(localSha);
    expect(p2.stdout.trim()).toBe(upstream?.sha);
    const logged = await listCommitLog(run, repoB, 1);
    expect(logged?.[0].parents).toEqual([localSha, upstream?.sha]);
    expect(await gitOperationInProgress(repoB)).toBeNull();
    expect(await countDirtyFiles(run, repoB)).toBe(0);
    const after = await resolveUpstream(run, repoB);
    expect(after?.behind).toBe(0);
    const body = await raw(repoB, 'log', '-1', '--format=%B');
    expect(body.stdout).toContain('Co-Authored-By: Remote Rita <rita@openheaders.io>');
  });

  it('a merge commit with an unchanged tree still records the merge', async () => {
    await writeIn(repoB, 'templates/local-t0000001/template.yaml', 'schemaVersion: 5\nuid: t0000001\n');
    await commitIn(repoB, 'Local template');
    // Foreign commit whose content B's tree ALREADY carries.
    await writeIn(repoA, 'templates/local-t0000001/template.yaml', 'schemaVersion: 5\nuid: t0000001\n');
    await commitIn(repoA, 'Same bytes remotely', RITA_ENV);
    await raw(repoA, 'push', '--quiet', 'origin', 'main');
    await fetchWorkspaceRemote(run, repoB);
    const upstream = await resolveUpstream(run, repoB);
    const merged = await commitWorkspaceTree({
      run,
      rootDir: repoB,
      message: 'Merge origin/main',
      identityEnv: IDENTITY_ENV,
      mergeParent: upstream?.sha ?? '',
    });
    expect(merged).toMatchObject({ ok: true, committed: true });
    expect((await resolveUpstream(run, repoB))?.behind).toBe(0);
  });

  it('a failing pre-commit blocks the merge commit and cleans up MERGE_HEAD', async () => {
    await writeIn(repoA, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await commitIn(repoA, 'Foreign rule', RITA_ENV);
    await raw(repoA, 'push', '--quiet', 'origin', 'main');
    await writeIn(repoB, 'templates/local-t0000001/template.yaml', 'schemaVersion: 5\nuid: t0000001\n');
    await commitIn(repoB, 'Local template');
    await fetchWorkspaceRemote(run, repoB);
    const upstream = await resolveUpstream(run, repoB);

    const hookPath = path.join(repoB, '.git', 'hooks', 'pre-commit');
    await fs.mkdir(path.dirname(hookPath), { recursive: true });
    await fs.writeFile(hookPath, '#!/bin/sh\necho "merge hook says no" >&2\nexit 1\n', { mode: 0o755 });

    await writeIn(repoB, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const blocked = await commitWorkspaceTree({
      run,
      rootDir: repoB,
      message: 'Merge origin/main',
      identityEnv: IDENTITY_ENV,
      mergeParent: upstream?.sha ?? '',
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.detail).toContain('merge hook says no');
    expect(await gitOperationInProgress(repoB)).toBeNull();
  });

  it("fastForwardWorkspaceBranch moves the branch and leaves the user's staging intact", async () => {
    await writeIn(repoA, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await commitIn(repoA, 'Foreign rule', RITA_ENV);
    await raw(repoA, 'push', '--quiet', 'origin', 'main');
    await fetchWorkspaceRemote(run, repoB);
    const upstream = await resolveUpstream(run, repoB);

    // Mid-`git add -p`: staged v1, worktree v2 — must survive the ff.
    await writeIn(repoB, 'user-draft.yaml', 'draft: v1\n');
    await raw(repoB, 'add', '--', 'user-draft.yaml');
    await writeIn(repoB, 'user-draft.yaml', 'draft: v2\n');
    // The converged worktree already carries the foreign bytes (the
    // materializer's flush did this in the real flow).
    await writeIn(repoB, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');

    const ff = await fastForwardWorkspaceBranch(run, repoB, upstream?.sha ?? '');
    expect(ff).toEqual({ ok: true });
    expect((await raw(repoB, 'rev-parse', 'HEAD')).stdout.trim()).toBe(upstream?.sha);

    const stagedBlob = await raw(repoB, 'show', ':user-draft.yaml');
    expect(stagedBlob.stdout).toBe('draft: v1\n');
    const staged = await raw(repoB, 'diff', '--cached', '--name-only');
    expect(staged.stdout.trim()).toBe('user-draft.yaml');
    // Besides the user's own draft, the repo reads clean.
    expect(await countDirtyFiles(run, repoB)).toBe(1);
  });

  it('fastForwardWorkspaceBranch waits out a lock held for a moment and refuses one that never clears, the branch unmoved', async () => {
    await writeIn(repoA, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await commitIn(repoA, 'Foreign rule', RITA_ENV);
    await raw(repoA, 'push', '--quiet', 'origin', 'main');
    await fetchWorkspaceRemote(run, repoB);
    const upstream = await resolveUpstream(run, repoB);
    const oldHead = (await raw(repoB, 'rev-parse', 'HEAD')).stdout.trim();
    // The converged worktree already carries the foreign bytes.
    await writeIn(repoB, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');

    const stuck = await heldElsewhere(repoB);
    const refused = await fastForwardWorkspaceBranch(run, repoB, upstream?.sha ?? '');
    expect(refused).toMatchObject({ ok: false, reason: 'index-locked' });
    expect((await raw(repoB, 'rev-parse', 'HEAD')).stdout.trim()).toBe(oldHead);
    await stuck.end();

    await heldElsewhere(repoB, 120);
    const ff = await fastForwardWorkspaceBranch(run, repoB, upstream?.sha ?? '');
    expect(ff).toEqual({ ok: true });
    expect((await raw(repoB, 'rev-parse', 'HEAD')).stdout.trim()).toBe(upstream?.sha);
    expect(await countDirtyFiles(run, repoB)).toBe(0);
    expect(await indexIsRefreshed(repoB)).toBe(true);
  });

  it('fastForwardWorkspaceBranch resyncs a foreign path outside ASCII beside a staged user path', async () => {
    await writeIn(repoA, 'docs/Ünïcode notes.md', '# notes\n');
    await commitIn(repoA, 'Foreign notes', RITA_ENV);
    await raw(repoA, 'push', '--quiet', 'origin', 'main');
    await fetchWorkspaceRemote(run, repoB);
    const upstream = await resolveUpstream(run, repoB);
    await writeIn(repoB, 'user-draft.yaml', 'draft: v1\n');
    await raw(repoB, 'add', '--', 'user-draft.yaml');
    await writeIn(repoB, 'docs/Ünïcode notes.md', '# notes\n');

    const ff = await fastForwardWorkspaceBranch(run, repoB, upstream?.sha ?? '');
    expect(ff).toEqual({ ok: true });
    const staged = await raw(repoB, 'diff', '--cached', '--name-only', '-z');
    expect(staged.stdout).toBe('user-draft.yaml\0');
    expect(await countDirtyFiles(run, repoB)).toBe(1);
  });

  it('pushWorkspaceBranch pushes local commits and no-ops when in sync', async () => {
    await writeIn(repoA, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const sha = await commitIn(repoA, 'Add rule');
    const pushed = await pushWorkspaceBranch(run, repoA);
    expect(pushed).toEqual({ ok: true, pushed: true, remoteSha: sha });
    const remoteHead = await run(['--git-dir', bare, 'rev-parse', 'HEAD'], { cwd: tmpDir });
    expect(remoteHead.stdout.trim()).toBe(sha);

    const again = await pushWorkspaceBranch(run, repoA);
    expect(again).toEqual({ ok: true, pushed: false, remoteSha: sha });
  });

  it('a non-fast-forward push is rejected with the pull-first classification', async () => {
    await writeIn(repoA, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await commitIn(repoA, 'Foreign rule', RITA_ENV);
    await raw(repoA, 'push', '--quiet', 'origin', 'main');

    // B commits without fetching — its push is behind the remote.
    await writeIn(repoB, 'templates/local-t0000001/template.yaml', 'schemaVersion: 5\nuid: t0000001\n');
    await commitIn(repoB, 'Local template');
    const result = await pushWorkspaceBranch(run, repoB);
    expect(result).toMatchObject({ ok: false, reason: 'rejected' });
  });

  it('a lone remote with no upstream gets tracking established on first push', async () => {
    const fresh = path.join(tmpDir, 'fresh');
    await run(['clone', '--quiet', bare, fresh], { cwd: tmpDir });
    // Drop the tracking config the clone set up, keep the remote.
    await run(['--git-dir', path.join(fresh, '.git'), 'config', '--unset', 'branch.main.remote'], { cwd: fresh });
    await run(['--git-dir', path.join(fresh, '.git'), 'config', '--unset', 'branch.main.merge'], { cwd: fresh });
    expect(await resolveUpstream(run, fresh)).toBeNull();

    const target = path.join(fresh, 'templates', 'fresh-t0000002');
    await fs.mkdir(target, { recursive: true });
    await fs.writeFile(path.join(target, 'template.yaml'), 'schemaVersion: 5\nuid: t0000002\n', 'utf-8');
    const committed = await commitWorkspaceTree({
      run,
      rootDir: fresh,
      message: 'Fresh template',
      identityEnv: IDENTITY_ENV,
    });
    if (!committed.ok || !committed.committed) throw new Error('fresh commit failed');

    const pushed = await pushWorkspaceBranch(run, fresh);
    expect(pushed).toMatchObject({ ok: true, pushed: true });
    expect((await resolveUpstream(run, fresh))?.upstream).toBe('origin/main');
  });

  it('pushHeadToNewBranch publishes HEAD as a new remote branch; invalid names refuse', async () => {
    await writeIn(repoB, 'templates/local-t0000001/template.yaml', 'schemaVersion: 5\nuid: t0000001\n');
    const sha = await commitIn(repoB, 'Local template');

    const invalid = await pushHeadToNewBranch(run, repoB, '..bad name');
    expect(invalid).toMatchObject({ ok: false, reason: 'push-failed' });

    const pushed = await pushHeadToNewBranch(run, repoB, 'my-experiment');
    expect(pushed).toEqual({ ok: true, pushed: true, remoteSha: sha });
    const remoteRef = await run(['--git-dir', bare, 'rev-parse', 'refs/heads/my-experiment'], { cwd: tmpDir });
    expect(remoteRef.stdout.trim()).toBe(sha);
  });

  it('pushTagToRemote sends one tag by its own ref and no branch; sent again it says the remote held it; a tag made again elsewhere is refused, never forced', async () => {
    const onRemote = async (ref: string): Promise<string> =>
      (await run(['--git-dir', bare, 'rev-parse', '--verify', '--quiet', ref], { cwd: tmpDir })).stdout.trim();
    const pushedHead = await onRemote('refs/heads/main');
    await writeIn(repoB, 'templates/local-t0000001/template.yaml', 'schemaVersion: 5\nuid: t0000001\n');
    const sha = await commitIn(repoB, 'Local template');
    expect((await createLightweightTag(run, repoB, 'v2026.12.2', sha)).ok).toBe(true);
    expect((await createLightweightTag(run, repoB, 'kept-here', sha)).ok).toBe(true);

    expect(await pushTagToRemote(run, repoB, 'v2026.12.2')).toEqual({ ok: true, remote: 'origin', pushed: true });
    // The tag is on the remote with the commit it names; the branch stayed and no other tag went.
    expect(await onRemote('refs/tags/v2026.12.2')).toBe(sha);
    expect(await onRemote('refs/heads/main')).toBe(pushedHead);
    expect(await onRemote('refs/tags/kept-here')).toBe('');
    expect((await resolveUpstream(run, repoB))?.ahead).toBe(1);

    expect(await pushTagToRemote(run, repoB, 'v2026.12.2')).toEqual({ ok: true, remote: 'origin', pushed: false });

    expect((await deleteLocalTag(run, repoB, 'v2026.12.2')).ok).toBe(true);
    expect((await createLightweightTag(run, repoB, 'v2026.12.2', pushedHead)).ok).toBe(true);
    expect(await pushTagToRemote(run, repoB, 'v2026.12.2')).toMatchObject({ ok: false, reason: 'exists' });
    expect(await onRemote('refs/tags/v2026.12.2')).toBe(sha);

    expect(await pushTagToRemote(run, repoB, 'never-made')).toMatchObject({ ok: false, reason: 'push-failed' });
    expect(await pushTagToRemote(run, repoB, '--force')).toMatchObject({ ok: false, reason: 'push-failed' });
  });

  it('pushTagToRemote goes to the upstream’s remote among several and to the only one with no upstream; several untracked and none refuse', async () => {
    const head = await localHeadSha(run, repoB);
    if (head === null) throw new Error('no head');
    expect((await createLightweightTag(run, repoB, 'v1', head)).ok).toBe(true);
    const mirror = path.join(tmpDir, 'mirror.git');
    await run(['init', '--bare', mirror], { cwd: tmpDir });
    await raw(repoB, 'remote', 'add', 'mirror', mirror);

    expect(await pushTagToRemote(run, repoB, 'v1')).toEqual({ ok: true, remote: 'origin', pushed: true });

    // A detached HEAD — where a tag's own Checkout leaves the repo — tracks nothing.
    await raw(repoB, 'checkout', '--quiet', '--detach');
    expect(await pushTagToRemote(run, repoB, 'v1')).toMatchObject({ ok: false, reason: 'several-remotes' });

    await raw(repoB, 'remote', 'remove', 'origin');
    expect(await pushTagToRemote(run, repoB, 'v1')).toEqual({ ok: true, remote: 'mirror', pushed: true });

    await raw(repoB, 'remote', 'remove', 'mirror');
    expect(await pushTagToRemote(run, repoB, 'v1')).toMatchObject({ ok: false, reason: 'no-remote' });
  });

  it('pushTagsToRemote sends every tag on the branch’s own history, lightweight and annotated, and no tag of another branch; all sends that one too; a tag the remote holds elsewhere is named, never forced', async () => {
    const onRemote = async (ref: string): Promise<string> =>
      (await run(['--git-dir', bare, 'rev-parse', '--verify', '--quiet', ref], { cwd: tmpDir })).stdout.trim();
    const local = async (ref: string): Promise<string> => (await raw(repoB, 'rev-parse', ref)).stdout.trim();
    const remoteHad = await onRemote('refs/heads/main');
    await writeIn(repoB, 'templates/local-t0000001/template.yaml', 'schemaVersion: 5\nuid: t0000001\n');
    const sha = await commitIn(repoB, 'Local template');
    expect((await createLightweightTag(run, repoB, 'v2026.12.2', sha)).ok).toBe(true);
    await run([...repoArgs(repoB), 'tag', '-a', 'v2026.12.3', '-m', 'release 2026.12.3', sha], {
      cwd: repoB,
      env: IDENTITY_ENV,
    });
    expect((await createLightweightTag(run, repoB, 'on-a-pushed-commit', remoteHad)).ok).toBe(true);
    await raw(repoB, 'checkout', '--quiet', '-b', 'feature/auth-headers');
    await writeIn(repoB, 'templates/feature-t0000002/template.yaml', 'schemaVersion: 5\nuid: t0000002\n');
    const onFeature = await commitIn(repoB, 'On the feature');
    expect((await createLightweightTag(run, repoB, 'feature-preview', onFeature)).ok).toBe(true);
    await raw(repoB, 'checkout', '--quiet', 'main');

    // The branch first, as the push pass has it; then the tags of its own history.
    expect(await pushWorkspaceBranch(run, repoB)).toMatchObject({ ok: true, pushed: true });
    const ofBranch = await pushTagsToRemote(run, repoB, 'branch');
    expect([...ofBranch.sent].sort()).toEqual(['on-a-pushed-commit', 'v2026.12.2', 'v2026.12.3']);
    expect(ofBranch).toMatchObject({ exists: [] });
    expect(ofBranch.failed).toBeUndefined();
    expect(await onRemote('refs/tags/v2026.12.2')).toBe(sha);
    // The annotated tag arrives as the tag object it is, not as its commit.
    expect(await onRemote('refs/tags/v2026.12.3')).toBe(await local('refs/tags/v2026.12.3'));
    expect(await onRemote('refs/tags/v2026.12.3')).not.toBe(sha);
    expect(await onRemote('refs/tags/on-a-pushed-commit')).toBe(remoteHad);
    // The other branch's tag stayed, and so did its commit.
    expect(await onRemote('refs/tags/feature-preview')).toBe('');
    expect((await run(['--git-dir', bare, 'cat-file', '-e', onFeature], { cwd: tmpDir })).code).not.toBe(0);

    expect(await pushTagsToRemote(run, repoB, 'branch')).toEqual({ sent: [], exists: [] });

    expect(await pushTagsToRemote(run, repoB, 'all')).toEqual({ sent: ['feature-preview'], exists: [] });
    expect(await onRemote('refs/tags/feature-preview')).toBe(onFeature);

    expect((await deleteLocalTag(run, repoB, 'v2026.12.2')).ok).toBe(true);
    expect((await createLightweightTag(run, repoB, 'v2026.12.2', remoteHad)).ok).toBe(true);
    expect((await createLightweightTag(run, repoB, 'made-later', sha)).ok).toBe(true);
    expect(await pushTagsToRemote(run, repoB, 'branch')).toEqual({ sent: ['made-later'], exists: ['v2026.12.2'] });
    expect(await onRemote('refs/tags/v2026.12.2')).toBe(sha);
  });

  it('pushTagsToRemote with no tag to send reaches for no remote; a remote that is gone and no remote at all are said, nothing sent', async () => {
    await raw(repoB, 'remote', 'set-url', 'origin', path.join(tmpDir, 'gone.git'));
    // No tag in the repo: the remote that is gone is never asked.
    expect(await pushTagsToRemote(run, repoB, 'all')).toEqual({ sent: [], exists: [] });
    expect(await pushTagsToRemote(run, repoB, 'branch')).toEqual({ sent: [], exists: [] });

    const head = await localHeadSha(run, repoB);
    if (head === null) throw new Error('no head');
    expect((await createLightweightTag(run, repoB, 'v1', head)).ok).toBe(true);
    const gone = await pushTagsToRemote(run, repoB, 'all');
    expect(gone).toMatchObject({ sent: [], exists: [] });
    expect(gone.failed).toContain('gone.git');

    await raw(repoB, 'remote', 'remove', 'origin');
    expect(await pushTagsToRemote(run, repoB, 'branch')).toEqual({
      sent: [],
      exists: [],
      failed: 'no remote configured',
    });
  });

  it('refRuns cuts refs into runs that fit a command line, in order, dropping none', () => {
    expect(refRuns([])).toEqual([]);
    const refs = ['refs/tags/a', 'refs/tags/b', 'refs/tags/c'];
    // Each ref is eleven characters and the space after it: two fit in twenty-four, the third starts a run.
    expect(refRuns(refs, 24)).toEqual([['refs/tags/a', 'refs/tags/b'], ['refs/tags/c']]);
    expect(refRuns(refs, 23)).toEqual([['refs/tags/a'], ['refs/tags/b'], ['refs/tags/c']]);
    // A ref longer than a whole run still goes, alone.
    expect(refRuns(['refs/tags/a-very-long-name', 'refs/tags/b'], 12)).toEqual([
      ['refs/tags/a-very-long-name'],
      ['refs/tags/b'],
    ]);
    expect(refRuns(refs)).toEqual([refs]);
  });

  it('createRescueBranch mints a NEW ref and never overwrites an existing one', async () => {
    const head = await localHeadSha(run, repoB);
    if (head === null) throw new Error('no head');
    expect(await createRescueBranch(run, repoB, 'oh-rescue-20260719-101500', head)).toEqual({ ok: true });
    const ref = await raw(repoB, 'rev-parse', 'refs/heads/oh-rescue-20260719-101500');
    expect(ref.stdout.trim()).toBe(head);

    const clash = await createRescueBranch(run, repoB, 'oh-rescue-20260719-101500', head);
    expect(clash.ok).toBe(false);
  });

  it('isAncestorOf reads history direction; unknown objects read as false', async () => {
    const base = await localHeadSha(run, repoB);
    await writeIn(repoB, 'templates/local-t0000001/template.yaml', 'schemaVersion: 5\nuid: t0000001\n');
    const tip = await commitIn(repoB, 'Local template');
    expect(await isAncestorOf(run, repoB, base ?? '', tip)).toBe(true);
    expect(await isAncestorOf(run, repoB, tip, base ?? '')).toBe(false);
    expect(await isAncestorOf(run, repoB, 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef', tip)).toBe(false);
  });

  it('listTreeYamlPaths lists only yaml files of a ref', async () => {
    await writeIn(repoB, 'templates/local-t0000001/template.yaml', 'schemaVersion: 5\nuid: t0000001\n');
    await writeIn(repoB, 'README.md', '# mine\n');
    await commitIn(repoB, 'Mixed content');
    const paths = await listTreeYamlPaths(run, repoB, 'HEAD');
    expect(paths).toContain('workspace.yaml');
    expect(paths).toContain('templates/local-t0000001/template.yaml');
    expect(paths?.some((entry) => entry.endsWith('README.md'))).toBe(false);
  });

  it('gitOperationInProgress detects the §3.3 markers', async () => {
    expect(await gitOperationInProgress(repoB)).toBeNull();
    await fs.writeFile(path.join(repoB, '.git', 'CHERRY_PICK_HEAD'), 'deadbeef\n', 'utf-8');
    expect(await gitOperationInProgress(repoB)).toBe('CHERRY_PICK_HEAD');
    await fs.rm(path.join(repoB, '.git', 'CHERRY_PICK_HEAD'));
    await fs.mkdir(path.join(repoB, '.git', 'rebase-merge'), { recursive: true });
    expect(await gitOperationInProgress(repoB)).toBe('rebase-merge');
  });

  it('isShallowRepository tells a --depth clone apart; the merge base behind its boundary is null', async () => {
    // main: Initial tree → Second; feature forks from Initial.
    const initial = (await raw(repoA, 'rev-parse', 'HEAD')).stdout.trim();
    await raw(repoA, 'checkout', '--quiet', '-b', 'feature', initial);
    await writeIn(repoA, 'rules/feature-r0000002/rule.yaml', 'schemaVersion: 5\nuid: r0000002\n');
    await commitIn(repoA, 'Feature rule');
    await raw(repoA, 'checkout', '--quiet', 'main');
    await writeIn(repoA, 'rules/second-r0000003/rule.yaml', 'schemaVersion: 5\nuid: r0000003\n');
    await commitIn(repoA, 'Second');
    await raw(repoA, 'push', '--quiet', 'origin', 'main', 'feature');

    const shallow = path.join(tmpDir, 'shallow');
    const cloned = await run(['clone', '--quiet', '--depth', '1', `file://${bare}`, shallow], { cwd: tmpDir });
    expect(cloned.code).toBe(0);
    expect(await isShallowRepository(run, shallow)).toBe(true);
    expect(await isShallowRepository(run, repoB)).toBe(false);

    // The full clone sees the fork point; the shallow one has cut it
    // off behind its boundary and answers null — the §3.4 degradation
    // the integration passes name as `history: 'shallow'`.
    // `--depth` implies `--single-branch`: the feature ref needs an
    // explicit refspec to land as a remote-tracking ref.
    const refspec = '+refs/heads/feature:refs/remotes/origin/feature';
    await raw(repoB, 'fetch', '--quiet', 'origin', refspec);
    await raw(shallow, 'fetch', '--quiet', 'origin', refspec);
    expect(await resolveRefSha(run, shallow, 'refs/remotes/origin/feature')).not.toBeNull();
    expect(await mergeBaseOf(run, repoB, 'HEAD', 'origin/feature')).toBe(initial);
    expect(await mergeBaseOf(run, shallow, 'HEAD', 'origin/feature')).toBeNull();
  });

  it('a conflicted revert holds through REVERT_HEAD and releases on --abort', async () => {
    await writeIn(repoB, 'note.txt', 'one\n');
    await commitIn(repoB, 'note one');
    await writeIn(repoB, 'note.txt', 'two\n');
    const two = await commitIn(repoB, 'note two');
    await writeIn(repoB, 'note.txt', 'three\n');
    await commitIn(repoB, 'note three');

    const revert = await run([...repoArgs(repoB), 'revert', '--no-edit', two], { cwd: repoB, env: IDENTITY_ENV });
    expect(revert.code).not.toBe(0);
    expect(await gitOperationInProgress(repoB)).toBe('REVERT_HEAD');

    expect((await raw(repoB, 'revert', '--abort')).code).toBe(0);
    expect(await gitOperationInProgress(repoB)).toBeNull();
    expect((await fs.readFile(path.join(repoB, 'note.txt'), 'utf-8')).trim()).toBe('three');
  });

  it('a multi-commit cherry-pick holds through the sequencer between steps, not only the per-step head', async () => {
    await writeIn(repoB, 'note.txt', 'one\n');
    const one = await commitIn(repoB, 'note one');
    await writeIn(repoB, 'note.txt', 'three\n');
    await commitIn(repoB, 'note three');
    await raw(repoB, 'checkout', '--quiet', '-b', 'side', one);
    await writeIn(repoB, 'note.txt', 'alpha\n');
    const first = await commitIn(repoB, 'side alpha');
    await writeIn(repoB, 'other.txt', 'x\n');
    const second = await commitIn(repoB, 'side other');
    await raw(repoB, 'checkout', '--quiet', 'main');

    const pick = await run([...repoArgs(repoB), 'cherry-pick', first, second], { cwd: repoB, env: IDENTITY_ENV });
    expect(pick.code).not.toBe(0);
    expect(await gitOperationInProgress(repoB)).toBe('CHERRY_PICK_HEAD');

    // Resolve the first step and commit it BY HAND: the per-step head
    // is gone, the sequencer still queues the second commit.
    await writeIn(repoB, 'note.txt', 'alpha\n');
    await raw(repoB, 'add', 'note.txt');
    const commit = await run([...repoArgs(repoB), 'commit', '--quiet', '--no-edit'], {
      cwd: repoB,
      env: IDENTITY_ENV,
    });
    expect(commit.code).toBe(0);
    expect(await gitOperationInProgress(repoB)).toBe('sequencer');

    const resume = await run([...repoArgs(repoB), 'cherry-pick', '--continue'], { cwd: repoB, env: IDENTITY_ENV });
    expect(resume.code).toBe(0);
    expect(await gitOperationInProgress(repoB)).toBeNull();
    await expect(fs.readFile(path.join(repoB, 'other.txt'), 'utf-8')).resolves.toBe('x\n');
  });
});

describe('porcelain feeds', () => {
  it('counts dirty files including untracked, skipping rename second tokens', async () => {
    await initialCommit();
    expect(await countDirtyFiles(run, tmpDir)).toBe(0);
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Edited\n');
    await write('notes.md', '# notes\n');
    expect(await countDirtyFiles(run, tmpDir)).toBe(2);
  });

  it('parsePorcelainCount handles rename records', () => {
    const z = `${['R  old.yaml', 'new.yaml', ' M rules/a/rule.yaml', '?? notes.md'].join('\0')}\0`;
    expect(parsePorcelainCount(z)).toBe(3);
  });
});

describe('branch plumbing (Phase 6)', () => {
  const raw = (...args: string[]) =>
    run(['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, ...args], { cwd: tmpDir });

  async function onMain(): Promise<void> {
    await ensureWorkspaceRepo(run, tmpDir);
    await raw('symbolic-ref', 'HEAD', 'refs/heads/main');
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Initial tree',
      identityEnv: IDENTITY_ENV,
    });
    if (!result.ok || !result.committed) throw new Error('initial commit failed');
  }

  it('currentBranch answers on an unborn branch and reads null when detached', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    await raw('symbolic-ref', 'HEAD', 'refs/heads/main');
    expect(await currentBranch(run, tmpDir)).toBe('main');
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Initial', identityEnv: IDENTITY_ENV });
    expect(await currentBranch(run, tmpDir)).toBe('main');
    await raw('checkout', '-q', '--detach', 'HEAD');
    expect(await currentBranch(run, tmpDir)).toBeNull();
  });

  it('listLocalBranches lists sorted names — rescue branches included naturally', async () => {
    await onMain();
    const head = await localHeadSha(run, tmpDir);
    if (head === null) throw new Error('no head');
    await raw('branch', 'zulu');
    await createRescueBranch(run, tmpDir, 'oh-rescue-20260719-101010', head);
    expect(await listLocalBranches(run, tmpDir)).toEqual(['main', 'oh-rescue-20260719-101010', 'zulu']);
  });

  it('createAndSwitchBranch carries a dirty tree along like checkout -b; invalid names refuse', async () => {
    await onMain();
    await write('notes.md', '# scratch\n');
    const invalid = await createAndSwitchBranch(run, tmpDir, 'bad name');
    expect(invalid.ok).toBe(false);
    const created = await createAndSwitchBranch(run, tmpDir, 'local-test');
    expect(created).toEqual({ ok: true });
    expect(await currentBranch(run, tmpDir)).toBe('local-test');
    expect(await countDirtyFiles(run, tmpDir)).toBe(1);
  });

  it('checkoutWorkspaceBranch refuses to clobber dirty work unless forced', async () => {
    await onMain();
    await raw('branch', 'feature');
    await raw('checkout', '-q', 'feature');
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Feature\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Feature edit', identityEnv: IDENTITY_ENV });
    await raw('checkout', '-q', 'main');
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Dirty\n');
    const refused = await checkoutWorkspaceBranch(run, tmpDir, 'feature');
    expect(refused.ok).toBe(false);
    const forced = await checkoutWorkspaceBranch(run, tmpDir, 'feature', { force: true });
    expect(forced).toEqual({ ok: true });
    const bytes = await fs.readFile(path.join(tmpDir, 'workspace.yaml'), 'utf-8');
    expect(bytes).toContain('Probe Feature');
  });

  it('stashWorkspaceTree stashes tracked edits AND untracked files onto the ordinary stash stack', async () => {
    await onMain();
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Dirty\n');
    await write('notes.md', '# scratch\n');
    const stashed = await stashWorkspaceTree(run, tmpDir, 'OpenHeaders: switch to feature');
    expect(stashed).toEqual({ ok: true });
    expect(await countDirtyFiles(run, tmpDir)).toBe(0);
    const list = await raw('stash', 'list');
    expect(list.stdout).toContain('OpenHeaders: switch to feature');
  });

  it('cleanUntracked removes untracked files but keeps gitignored paths', async () => {
    await onMain();
    await write('.gitignore', '.oh/\n*.secret.yaml\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Add gitignore', identityEnv: IDENTITY_ENV });
    await write('notes.md', '# scratch\n');
    await write('.oh/lock', '{}');
    await write('env.secret.yaml', 'value: sk-test\n');
    const cleaned = await cleanUntracked(run, tmpDir);
    expect(cleaned).toEqual({ ok: true });
    await expect(fs.access(path.join(tmpDir, 'notes.md'))).rejects.toThrow();
    await fs.access(path.join(tmpDir, '.oh', 'lock'));
    await fs.access(path.join(tmpDir, 'env.secret.yaml'));
  });

  it('countLeftRight and resolveRefSha read arbitrary refs', async () => {
    await onMain();
    await raw('checkout', '-q', '-b', 'feature');
    await write('feature.yaml', 'name: feature\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Feature edit', identityEnv: IDENTITY_ENV });
    await raw('checkout', '-q', 'main');
    await write('main.yaml', 'name: main\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Main edit', identityEnv: IDENTITY_ENV });

    expect(await countLeftRight(run, tmpDir, 'HEAD', 'feature')).toEqual({ ahead: 1, behind: 1 });
    expect(await countLeftRight(run, tmpDir, 'feature', 'HEAD')).toEqual({ ahead: 1, behind: 1 });
    expect(await resolveRefSha(run, tmpDir, 'feature')).toMatch(/^[0-9a-f]{40}$/);
    expect(await resolveRefSha(run, tmpDir, 'no-such-ref')).toBeNull();
  });
});

describe('history feeds (Phase 7)', () => {
  it('answers an empty list on a repo with no commits yet', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    expect(await listCommitLog(run, tmpDir, 20)).toEqual([]);
    expect(await listFileLog(run, tmpDir, 'workspace.yaml', 20)).toEqual([]);
  });

  it('lists commits newest-first with authors, trailers, and changed paths', async () => {
    await initialCommit();
    await write('rules/a/rule.yaml', 'name: a\n');
    const second = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Add rule a\n\nCo-Authored-By: Dana Reyes <dana@openheaders.io>',
      identityEnv: IDENTITY_ENV,
    });
    if (!second.ok || !second.committed) throw new Error('second commit failed');

    const entries = await listCommitLog(run, tmpDir, 20);
    if (entries === null) throw new Error('log failed');
    expect(entries).toHaveLength(2);
    expect(entries[0].sha).toBe(second.sha);
    expect(entries[0].subject).toBe('Add rule a');
    expect(entries[0].authorName).toBe('Probe Operator');
    expect(entries[0].authorEmail).toBe('probe-operator@users.noreply.openheaders.com');
    expect(entries[0].authoredAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(entries[0].coAuthors).toEqual(['Dana Reyes <dana@openheaders.io>']);
    expect(entries[0].files).toEqual([{ status: 'A', path: 'rules/a/rule.yaml' }]);
    expect(entries[0].parents).toEqual([entries[1].sha]);
    expect(entries[1].subject).toBe('Initial tree');
    expect(entries[1].coAuthors).toEqual([]);
    expect(entries[1].files).toEqual([{ status: 'A', path: 'workspace.yaml' }]);
    expect(entries[1].parents).toEqual([]);
  });

  it('reports a pure rename as one R record at the new path and honors the limit', async () => {
    await initialCommit();
    await write('rules/a/rule.yaml', 'name: a\nvalue: stable-content-for-rename-detection\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Add rule a', identityEnv: IDENTITY_ENV });
    await fs.rm(path.join(tmpDir, 'rules/a/rule.yaml'), { force: true });
    await write('rules/a/renamed.yaml', 'name: a\nvalue: stable-content-for-rename-detection\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Rename rule a', identityEnv: IDENTITY_ENV });

    const entries = await listCommitLog(run, tmpDir, 1);
    if (entries === null) throw new Error('log failed');
    expect(entries).toHaveLength(1);
    expect(entries[0].files).toEqual([{ status: 'R', path: 'rules/a/renamed.yaml' }]);
  });

  it('listFileLog scopes to one path and follows it across a rename', async () => {
    await initialCommit();
    await write('rules/a/rule.yaml', 'name: a\nvalue: stable-content-for-rename-detection\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Add rule a', identityEnv: IDENTITY_ENV });
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Edited\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Edit manifest', identityEnv: IDENTITY_ENV });
    await fs.rm(path.join(tmpDir, 'rules/a/rule.yaml'), { force: true });
    await write('rules/a/renamed.yaml', 'name: a\nvalue: stable-content-for-rename-detection\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Rename rule a', identityEnv: IDENTITY_ENV });

    const scoped = await listFileLog(run, tmpDir, 'rules/a/renamed.yaml', 20);
    if (scoped === null) throw new Error('file log failed');
    expect(scoped.map((entry) => entry.subject)).toEqual(['Rename rule a', 'Add rule a']);
    expect(scoped[0].files).toEqual([]);

    const manifest = await listFileLog(run, tmpDir, 'workspace.yaml', 20);
    if (manifest === null) throw new Error('file log failed');
    expect(manifest.map((entry) => entry.subject)).toEqual(['Edit manifest', 'Initial tree']);
  });

  it('row filters ride the walk: author literal + case-insensitive, dates, paths, topo order', async () => {
    await initialCommit();
    await write('rules/a/rule.yaml', 'name: a\n');
    const second = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Add rule a',
      identityEnv: {
        GIT_AUTHOR_NAME: 'Dana R. Reyes',
        GIT_AUTHOR_EMAIL: 'dana@openheaders.io',
        GIT_COMMITTER_NAME: 'Dana R. Reyes',
        GIT_COMMITTER_EMAIL: 'dana@openheaders.io',
      },
    });
    if (!second.ok || !second.committed) throw new Error('second commit failed');

    // Author: literal escaped substring, case-insensitive — the dot in
    // the name must not act as a regex wildcard.
    const byAuthor = await listCommitLog(run, tmpDir, 20, undefined, { author: 'dana r. reyes' });
    expect(byAuthor?.map((entry) => entry.subject)).toEqual(['Add rule a']);
    const noWildcard = await listCommitLog(run, tmpDir, 20, undefined, { author: 'dana rX reyes' });
    expect(noWildcard).toEqual([]);
    // Several authors: a commit by ANY of them is listed — each still a literal, case aside.
    const either = await listCommitLog(run, tmpDir, 20, undefined, { authors: ['dana r. reyes', 'probe operator'] });
    expect(either?.map((entry) => entry.subject)).toEqual(['Add rule a', 'Initial tree']);
    const oneOfTwo = await listCommitLog(run, tmpDir, 20, undefined, { authors: ['nobody at all', 'probe operator'] });
    expect(oneOfTwo?.map((entry) => entry.subject)).toEqual(['Initial tree']);
    expect(await listCommitLog(run, tmpDir, 20, undefined, { authors: ['dana rX reyes', 'no.ody'] })).toEqual([]);

    // Dates: an all-inclusive window keeps both; an ancient until drops both.
    const wide = await listCommitLog(run, tmpDir, 20, undefined, { since: '2000-01-01' });
    expect(wide).toHaveLength(2);
    const ancient = await listCommitLog(run, tmpDir, 20, undefined, { until: '2000-01-02' });
    expect(ancient).toEqual([]);

    // Paths: only commits touching the scope answer.
    const scoped = await listCommitLog(run, tmpDir, 20, undefined, { paths: ['rules'] });
    expect(scoped?.map((entry) => entry.subject)).toEqual(['Add rule a']);

    // Walk riders compose without narrowing a linear history.
    const riders = await listCommitLog(run, tmpDir, 20, undefined, {
      topoOrder: true,
      noMerges: true,
      firstParent: true,
    });
    expect(riders?.map((entry) => entry.subject)).toEqual(['Add rule a', 'Initial tree']);
  });

  it('resolveAuthorFilterValue answers configured email first, then name, then the fallback', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    const gitDirArgs = ['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir];
    const fallback = { name: 'Probe Operator', email: null };
    expect(await resolveAuthorFilterValue(run, tmpDir, fallback)).toBe('Probe Operator');
    await run([...gitDirArgs, 'config', 'user.name', 'Config Name'], { cwd: tmpDir });
    expect(await resolveAuthorFilterValue(run, tmpDir, fallback)).toBe('Config Name');
    await run([...gitDirArgs, 'config', 'user.email', 'config@openheaders.io'], { cwd: tmpDir });
    expect(await resolveAuthorFilterValue(run, tmpDir, fallback)).toBe('config@openheaders.io');
  });
});

describe('ref tree (Phase 7 slice 2)', () => {
  const raw = (dir: string, ...args: string[]) =>
    run(['--git-dir', path.join(dir, '.git'), '--work-tree', dir, ...args], { cwd: dir });

  /** A commit dated to the second, so two related commits can share one — as a script's do. */
  const rawAt = async (dir: string, epochSeconds: number, ...args: string[]): Promise<void> => {
    const date = `@${epochSeconds} +0000`;
    const result = await run(['--git-dir', path.join(dir, '.git'), '--work-tree', dir, ...args], {
      cwd: dir,
      env: { ...IDENTITY_ENV, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
    });
    if (result.code !== 0) throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`);
  };

  const writeIn = async (dir: string, rel: string, content: string): Promise<void> => {
    const target = path.join(dir, rel);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, 'utf-8');
  };

  const commitIn = async (dir: string, message: string): Promise<string> => {
    const result = await commitWorkspaceTree({ run, rootDir: dir, message, identityEnv: IDENTITY_ENV });
    if (!result.ok || !result.committed) throw new Error(`commit failed in ${dir}`);
    return result.sha;
  };

  it('isSafeRefName admits plain ref names and rejects revision expressions', () => {
    expect(isSafeRefName('main')).toBe(true);
    expect(isSafeRefName('origin/main')).toBe(true);
    expect(isSafeRefName('release/v2026.7')).toBe(true);
    expect(isSafeRefName('oh-rescue-20260720')).toBe(true);
    expect(isSafeRefName('')).toBe(false);
    expect(isSafeRefName('--all')).toBe(false);
    expect(isSafeRefName('-n')).toBe(false);
    expect(isSafeRefName('main..feature')).toBe(false);
    expect(isSafeRefName('main^')).toBe(false);
    expect(isSafeRefName('HEAD~1')).toBe(false);
    expect(isSafeRefName('main@{1}')).toBe(false);
    expect(isSafeRefName('a b')).toBe(false);
    expect(isSafeRefName('branch.lock')).toBe(false);
  });

  it('lists local branches, remote-tracking refs, and peeled tags — origin/HEAD dropped', async () => {
    const bare = path.join(tmpDir, 'remote.git');
    const repoA = path.join(tmpDir, 'a');
    const repoB = path.join(tmpDir, 'b');
    await run(['init', '--bare', bare], { cwd: tmpDir });
    await run(['--git-dir', bare, 'symbolic-ref', 'HEAD', 'refs/heads/main'], { cwd: tmpDir });
    await fs.mkdir(repoA, { recursive: true });
    await ensureWorkspaceRepo(run, repoA);
    await raw(repoA, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    await writeIn(repoA, 'workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    const mainSha = await commitIn(repoA, 'Initial tree');
    await raw(repoA, 'checkout', '-q', '-b', 'feature');
    await writeIn(repoA, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await commitIn(repoA, 'Feature edit');
    await raw(repoA, 'checkout', '-q', 'main');
    // The annotated tag needs a tagger identity — the isolated runner has no
    // config, and a bare-hostname machine (CI) refuses to fabricate one.
    await run(['--git-dir', path.join(repoA, '.git'), '--work-tree', repoA, 'tag', '-a', 'v1', '-m', 'release v1'], {
      cwd: repoA,
      env: IDENTITY_ENV,
    });
    await raw(repoA, 'remote', 'add', 'origin', bare);
    await raw(repoA, 'push', '--quiet', '-u', 'origin', 'main');
    await raw(repoA, 'push', '--quiet', 'origin', 'feature', 'v1');
    await run(['clone', '--quiet', bare, repoB], { cwd: tmpDir });

    const refs = await listRepoRefs(run, repoB);
    if (refs === null) throw new Error('refs listing failed');
    expect(refs.filter((ref) => ref.kind === 'local').map((ref) => ref.name)).toEqual(['main']);
    expect(refs.filter((ref) => ref.kind === 'remote').map((ref) => ref.name)).toEqual([
      'origin/feature',
      'origin/main',
    ]);
    // The annotated tag reports the PEELED commit, not the tag object.
    expect(refs.filter((ref) => ref.kind === 'tag')).toEqual([{ name: 'v1', kind: 'tag', sha: mainSha }]);
  });

  it('answers an empty list on a fresh repo and null outside one', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    expect(await listRepoRefs(run, tmpDir)).toEqual([]);
    const bareDir = path.join(tmpDir, 'not-a-repo');
    await fs.mkdir(bareDir, { recursive: true });
    expect(await listRepoRefs(run, bareDir)).toBeNull();
  });

  it('scopes the commit log to a ref and refuses revision expressions', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    await raw(tmpDir, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    await commitIn(tmpDir, 'Initial tree');
    await raw(tmpDir, 'checkout', '-q', '-b', 'feature');
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await commitIn(tmpDir, 'Feature edit');
    await raw(tmpDir, 'checkout', '-q', 'main');

    const scoped = await listCommitLog(run, tmpDir, 20, ['feature']);
    if (scoped === null) throw new Error('scoped log failed');
    expect(scoped.map((entry) => entry.subject)).toEqual(['Feature edit', 'Initial tree']);

    const head = await listCommitLog(run, tmpDir, 20);
    if (head === null) throw new Error('log failed');
    expect(head.map((entry) => entry.subject)).toEqual(['Initial tree']);

    expect(await listCommitLog(run, tmpDir, 20, ['main..feature'])).toBeNull();
    expect(await listCommitLog(run, tmpDir, 20, ['--all'])).toBeNull();
    expect(await listCommitLog(run, tmpDir, 20, ['main', '--all'])).toBeNull();
  });

  it('walks several refs together — their union, HEAD a member, each row marked against HEAD', async () => {
    const second = 1_760_000_000;
    const empty = (subject: string, at: number): Promise<void> =>
      rawAt(tmpDir, at, 'commit', '-q', '--allow-empty', '-m', subject);
    await ensureWorkspaceRepo(run, tmpDir);
    await raw(tmpDir, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    await empty('root', second);
    await raw(tmpDir, 'checkout', '-q', '-b', 'feature');
    await empty('feature edit', second + 10);
    await raw(tmpDir, 'checkout', '-q', '-b', 'fix', 'main');
    await empty('fix edit', second + 20);
    await raw(tmpDir, 'tag', 'v1');
    await raw(tmpDir, 'checkout', '-q', 'main');
    await empty('main edit', second + 30);

    const rows = (entries: CommitLogEntry[] | null): [string, boolean | undefined][] | undefined =>
      entries?.map((entry) => [entry.subject, entry.onHead]);

    // Two branches neither of which is HEAD's: the union, without main's own commit.
    expect(rows(await listCommitLog(run, tmpDir, 20, ['feature', 'fix']))).toEqual([
      ['fix edit', false],
      ['feature edit', false],
      ['root', true],
    ]);
    // HEAD beside a branch: the checked-out commit's history joins the walk.
    expect(rows(await listCommitLog(run, tmpDir, 20, [LOG_SCOPE_HEAD, 'feature']))).toEqual([
      ['main edit', true],
      ['feature edit', false],
      ['root', true],
    ]);
    // HEAD alone is the default walk; a name twice is walked once; a tag is a member like a branch.
    expect(rows(await listCommitLog(run, tmpDir, 20, [LOG_SCOPE_HEAD]))).toEqual([
      ['main edit', true],
      ['root', true],
    ]);
    expect(rows(await listCommitLog(run, tmpDir, 20, ['v1', 'v1', 'feature']))).toEqual([
      ['fix edit', false],
      ['feature edit', false],
      ['root', true],
    ]);
    // The riders ride a scope of several.
    expect(rows(await listCommitLog(run, tmpDir, 1, ['feature', 'fix']))).toEqual([['fix edit', false]]);
  });

  it('a scope beside an unborn HEAD walks its refs alone', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    await raw(tmpDir, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    await commitIn(tmpDir, 'Initial tree');
    await raw(tmpDir, 'branch', 'feature');
    await raw(tmpDir, 'symbolic-ref', 'HEAD', 'refs/heads/unborn');

    expect(await listCommitLog(run, tmpDir, 20, [LOG_SCOPE_HEAD])).toEqual([]);
    const scoped = await listCommitLog(run, tmpDir, 20, [LOG_SCOPE_HEAD, 'feature']);
    expect(scoped?.map((entry) => [entry.subject, entry.onHead])).toEqual([['Initial tree', false]]);
  });

  it('names the members of a scope the repo does not list', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    await raw(tmpDir, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    await commitIn(tmpDir, 'Initial tree');
    await raw(tmpDir, 'branch', 'feature');
    await raw(tmpDir, 'tag', 'v1');

    expect(await unlistedScopeRefs(run, tmpDir, ['main', 'feature', 'v1', LOG_SCOPE_HEAD])).toEqual([]);
    expect(await unlistedScopeRefs(run, tmpDir, [LOG_SCOPE_HEAD])).toEqual([]);
    // One unknown ref among known ones, and a revision expression that names a known one.
    expect(await unlistedScopeRefs(run, tmpDir, ['main', 'gone', 'feature'])).toEqual(['gone']);
    expect(await unlistedScopeRefs(run, tmpDir, ['feature', 'main~1', '--all'])).toEqual(['main~1', '--all']);
    // Git walks nothing for a scope with an unknown member — the listing is asked first.
    expect(await listCommitLog(run, tmpDir, 20, ['main', 'gone'])).toBeNull();

    const outside = path.join(tmpDir, 'not-a-repo');
    await fs.mkdir(outside, { recursive: true });
    expect(await unlistedScopeRefs(run, outside, ['main'])).toBeNull();
  });

  it('walks every ref under allRefs, and a ref scope wins over the flag', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    await raw(tmpDir, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    await commitIn(tmpDir, 'Initial tree');
    await raw(tmpDir, 'tag', 'v1');
    await raw(tmpDir, 'checkout', '-q', '-b', 'feature');
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await commitIn(tmpDir, 'Feature edit');
    await raw(tmpDir, 'checkout', '-q', 'main');

    // HEAD alone sees only main; the all-refs walk sees the feature tip too.
    const head = await listCommitLog(run, tmpDir, 20);
    if (head === null) throw new Error('log failed');
    expect(head.map((entry) => entry.subject)).toEqual(['Initial tree']);
    const all = await listCommitLog(run, tmpDir, 20, undefined, { allRefs: true });
    if (all === null) throw new Error('all-refs log failed');
    expect(all.map((entry) => entry.subject).sort()).toEqual(['Feature edit', 'Initial tree']);

    // A ref scope wins: the flag never widens an explicit scope.
    const scoped = await listCommitLog(run, tmpDir, 20, ['main'], { allRefs: true });
    if (scoped === null) throw new Error('scoped log failed');
    expect(scoped.map((entry) => entry.subject)).toEqual(['Initial tree']);
  });

  it('lists a child above its parent when the two share a second — all refs, HEAD and a range', async () => {
    const second = 1_760_000_000;
    const empty = (subject: string, at: number): Promise<void> =>
      rawAt(tmpDir, at, 'commit', '-q', '--allow-empty', '-m', subject);
    await ensureWorkspaceRepo(run, tmpDir);
    await raw(tmpDir, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    await empty('root', second - 1000);
    await empty('parent', second);
    // A branch whose first commit lands in its parent's second and is no tip…
    await raw(tmpDir, 'checkout', '-q', '-b', 'feature');
    await empty('child', second);
    await empty('grandchild', second + 10);
    // …while main goes on, so the walk reaches the parent before the child.
    await raw(tmpDir, 'checkout', '-q', 'main');
    await empty('main tip', second + 20);
    // A one-commit branch made in its base's second, merged by a commit of its own.
    await raw(tmpDir, 'checkout', '-q', '-b', 'side');
    await empty('side child', second + 20);
    await raw(tmpDir, 'checkout', '-q', 'main');
    await rawAt(tmpDir, second + 30, 'merge', '-q', '--no-ff', '-m', 'merge side', 'side');

    const subjects = (entries: CommitLogEntry[] | null): string[] | undefined => entries?.map((entry) => entry.subject);

    expect(subjects(await listCommitLog(run, tmpDir, 20, undefined, { allRefs: true }))).toEqual([
      'merge side',
      'side child',
      'main tip',
      'grandchild',
      'child',
      'parent',
      'root',
    ]);
    expect(subjects(await listCommitLog(run, tmpDir, 20))).toEqual([
      'merge side',
      'side child',
      'main tip',
      'parent',
      'root',
    ]);
    expect(subjects(await listCommitRangeLog(run, tmpDir, 'feature', 'main', 20))).toEqual([
      'merge side',
      'side child',
      'main tip',
    ]);
    // The topological sort is its own order and keeps the same promise.
    expect(subjects(await listCommitLog(run, tmpDir, 20, undefined, { topoOrder: true }))).toEqual([
      'merge side',
      'side child',
      'main tip',
      'parent',
      'root',
    ]);
  });

  it('answers an empty all-refs timeline on a fresh repo', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    expect(await listCommitLog(run, tmpDir, 20, undefined, { allRefs: true })).toEqual([]);
  });

  it('marks every row with whether HEAD reaches it (the current-branch band)', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    await raw(tmpDir, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    await commitIn(tmpDir, 'Initial tree');
    await raw(tmpDir, 'checkout', '-q', '-b', 'feature');
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await commitIn(tmpDir, 'Feature edit');
    await raw(tmpDir, 'checkout', '-q', 'main');
    await write('rules/block-r0000002/rule.yaml', 'schemaVersion: 5\nuid: r0000002\n');
    await commitIn(tmpDir, 'Main edit');

    const onHeadBySubject = (entries: CommitLogEntry[]): Record<string, boolean | undefined> =>
      Object.fromEntries(entries.map((entry) => [entry.subject, entry.onHead]));

    // The HEAD walk: every row is on it, no second spawn's answer needed.
    const head = await listCommitLog(run, tmpDir, 20);
    if (head === null) throw new Error('log failed');
    expect(onHeadBySubject(head)).toEqual({ 'Main edit': true, 'Initial tree': true });

    // A scope that leaves HEAD's tip out of the window still knows which rows main already has.
    const scoped = await listCommitLog(run, tmpDir, 20, ['feature']);
    if (scoped === null) throw new Error('scoped log failed');
    expect(onHeadBySubject(scoped)).toEqual({ 'Feature edit': false, 'Initial tree': true });

    const all = await listCommitLog(run, tmpDir, 20, undefined, { allRefs: true });
    if (all === null) throw new Error('all-refs log failed');
    expect(onHeadBySubject(all)).toEqual({ 'Main edit': true, 'Feature edit': false, 'Initial tree': true });

    // Path logs never band.
    const fileLog = await listFileLog(run, tmpDir, 'workspace.yaml', 20);
    if (fileLog === null) throw new Error('file log failed');
    expect(fileLog.map((entry) => entry.onHead)).toEqual([undefined]);
  });
});

describe('commit file diff (Phase 7 slice 3)', () => {
  const commitHere = async (message: string): Promise<string> => {
    const result = await commitWorkspaceTree({ run, rootDir: tmpDir, message, identityEnv: IDENTITY_ENV });
    if (!result.ok || !result.committed) throw new Error('commit failed');
    return result.sha;
  };

  it('isCommitSha admits full hex object names only', () => {
    expect(isCommitSha('a'.repeat(40))).toBe(true);
    expect(isCommitSha('0123456789abcdef0123456789abcdef01234567')).toBe(true);
    expect(isCommitSha('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef')).toBe(true);
    expect(isCommitSha('0123456')).toBe(false);
    expect(isCommitSha('HEAD')).toBe(false);
    expect(isCommitSha('main')).toBe(false);
    expect(isCommitSha('0123456789ABCDEF0123456789abcdef01234567')).toBe(false);
    expect(isCommitSha('')).toBe(false);
  });

  it('isSafeTreePath admits plain tree paths and rejects escapes', () => {
    expect(isSafeTreePath('workspace.yaml')).toBe(true);
    expect(isSafeTreePath('rules/block-r0000001/rule.yaml')).toBe(true);
    expect(isSafeTreePath('')).toBe(false);
    expect(isSafeTreePath('-n')).toBe(false);
    expect(isSafeTreePath('/etc/passwd')).toBe(false);
    expect(isSafeTreePath('../outside.yaml')).toBe(false);
    expect(isSafeTreePath('rules/../../outside.yaml')).toBe(false);
    expect(isSafeTreePath('rules/./rule.yaml')).toBe(false);
    expect(isSafeTreePath('rules//rule.yaml')).toBe(false);
    expect(isSafeTreePath('rules/')).toBe(false);
  });

  it('isSafeTreePath rejects control characters', () => {
    expect(isSafeTreePath('foo\n!*.secret.yaml')).toBe(false);
    expect(isSafeTreePath('foo\rbar.yaml')).toBe(false);
    expect(isSafeTreePath('foo\tbar.yaml')).toBe(false);
    expect(isSafeTreePath('foo\0bar.yaml')).toBe(false);
    expect(isSafeTreePath('foo\x7fbar.yaml')).toBe(false);
  });

  it('answers old/new blob contents for a modified file', async () => {
    await initialCommit();
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Edited\n');
    const sha = await commitHere('Edit manifest');

    const result = await readCommitFileDiff(run, tmpDir, sha, 'workspace.yaml');
    if (!result.ok) throw new Error(`diff refused: ${result.reason}`);
    expect(result.diff.oldContent).toBe('schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    expect(result.diff.newContent).toBe('schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Edited\n');
    expect(result.diff.binary).toBe(false);
    expect(result.diff.tooLarge).toBe(false);
    expect(result.diff.oldSize).toBe(Buffer.byteLength('schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n'));
    expect(result.diff.newSize).toBe(Buffer.byteLength('schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Edited\n'));
  });

  it('answers a null old side for an added file — including the root commit', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    const rootSha = await commitHere('Initial tree');

    const root = await readCommitFileDiff(run, tmpDir, rootSha, 'workspace.yaml');
    if (!root.ok) throw new Error(`diff refused: ${root.reason}`);
    expect(root.diff.oldContent).toBeNull();
    expect(root.diff.oldSize).toBeNull();
    expect(root.diff.newContent).toBe('schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');

    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const addSha = await commitHere('Add rule');
    const added = await readCommitFileDiff(run, tmpDir, addSha, 'rules/block-r0000001/rule.yaml');
    if (!added.ok) throw new Error(`diff refused: ${added.reason}`);
    expect(added.diff.oldContent).toBeNull();
    expect(added.diff.newContent).toBe('schemaVersion: 5\nuid: r0000001\n');
  });

  it('a base commit moves the old side to that commit across a range', async () => {
    await initialCommit();
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe One\n');
    const baseSha = await commitHere('Edit one');
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Two\n');
    await commitHere('Edit two');
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Three\n');
    const headSha = await commitHere('Edit three');

    const range = await readCommitFileDiff(run, tmpDir, headSha, 'workspace.yaml', undefined, baseSha);
    if (!range.ok) throw new Error(`diff refused: ${range.reason}`);
    expect(range.diff.oldContent).toBe('schemaVersion: 5\nuid: wsaaaaaa\nname: Probe One\n');
    expect(range.diff.newContent).toBe('schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Three\n');

    const single = await readCommitFileDiff(run, tmpDir, headSha, 'workspace.yaml');
    if (!single.ok) throw new Error(`diff refused: ${single.reason}`);
    expect(single.diff.oldContent).toBe('schemaVersion: 5\nuid: wsaaaaaa\nname: Probe Two\n');

    const bogus = await readCommitFileDiff(run, tmpDir, headSha, 'workspace.yaml', undefined, 'HEAD~2');
    expect(bogus).toEqual({ ok: false, reason: 'unknown-commit' });
  });

  it('answers a null new side for a deleted file', async () => {
    await initialCommit();
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await commitHere('Add rule');
    await fs.rm(path.join(tmpDir, 'rules/block-r0000001/rule.yaml'), { force: true });
    const sha = await commitHere('Remove rule');

    const result = await readCommitFileDiff(run, tmpDir, sha, 'rules/block-r0000001/rule.yaml');
    if (!result.ok) throw new Error(`diff refused: ${result.reason}`);
    expect(result.diff.oldContent).toBe('schemaVersion: 5\nuid: r0000001\n');
    expect(result.diff.newContent).toBeNull();
    expect(result.diff.newSize).toBeNull();
  });

  it('flags a binary change and ships no contents', async () => {
    await initialCommit();
    const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01, 0x02, 0x00, 0xff]);
    await fs.writeFile(path.join(tmpDir, 'logo.png'), bytes);
    const sha = await commitHere('Add logo');

    const result = await readCommitFileDiff(run, tmpDir, sha, 'logo.png');
    if (!result.ok) throw new Error(`diff refused: ${result.reason}`);
    expect(result.diff.binary).toBe(true);
    expect(result.diff.oldContent).toBeNull();
    expect(result.diff.newContent).toBeNull();
    expect(result.diff.newSize).toBe(bytes.length);
  });

  it('flags an over-cap blob and ships no contents', async () => {
    await initialCommit();
    await write('rules/block-r0000001/rule.yaml', `schemaVersion: 5\nuid: r0000001\nnote: ${'x'.repeat(64)}\n`);
    const sha = await commitHere('Add big rule');

    const result = await readCommitFileDiff(run, tmpDir, sha, 'rules/block-r0000001/rule.yaml', 32);
    if (!result.ok) throw new Error(`diff refused: ${result.reason}`);
    expect(result.diff.tooLarge).toBe(true);
    expect(result.diff.oldContent).toBeNull();
    expect(result.diff.newContent).toBeNull();
    expect(result.diff.newSize).toBeGreaterThan(32);
  });

  it('refuses unknown commits, revision expressions, and untouched paths typed', async () => {
    await initialCommit();
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const sha = await commitHere('Add rule');

    expect(await readCommitFileDiff(run, tmpDir, 'HEAD', 'workspace.yaml')).toEqual({
      ok: false,
      reason: 'unknown-commit',
    });
    expect(await readCommitFileDiff(run, tmpDir, `${sha.slice(0, -2)}^^`, 'workspace.yaml')).toEqual({
      ok: false,
      reason: 'unknown-commit',
    });
    expect(await readCommitFileDiff(run, tmpDir, 'f'.repeat(40), 'workspace.yaml')).toEqual({
      ok: false,
      reason: 'unknown-commit',
    });
    expect(await readCommitFileDiff(run, tmpDir, sha, '../outside.yaml')).toEqual({
      ok: false,
      reason: 'unknown-path',
    });
    // workspace.yaml exists in the tree but this commit didn't touch it.
    expect(await readCommitFileDiff(run, tmpDir, sha, 'workspace.yaml')).toEqual({
      ok: false,
      reason: 'unknown-path',
    });
  });
});

describe('branch ops (IDE-log activity bar)', () => {
  it('deleteLocalBranch answers the pre-delete sha and refuses unknown names', async () => {
    await initialCommit();
    await createAndSwitchBranch(run, tmpDir, 'feature/x');
    const featureSha = await localHeadSha(run, tmpDir);
    await checkoutWorkspaceBranch(
      run,
      tmpDir,
      (await listLocalBranches(run, tmpDir)).find((b) => b !== 'feature/x') ?? 'main',
    );

    const deleted = await deleteLocalBranch(run, tmpDir, 'feature/x');
    expect(deleted).toEqual({ ok: true, sha: featureSha });
    expect(await listLocalBranches(run, tmpDir)).not.toContain('feature/x');

    expect((await deleteLocalBranch(run, tmpDir, 'feature/x')).ok).toBe(false);
    expect((await deleteLocalBranch(run, tmpDir, '--force')).ok).toBe(false);
  });

  it('createLocalBranch mints a ref at a start point without moving HEAD; checkout/overwrite variants', async () => {
    await initialCommit();
    const first = await localHeadSha(run, tmpDir);
    if (first === null) throw new Error('no head');
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const second = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Second', identityEnv: IDENTITY_ENV });
    if (!second.ok || !second.committed) throw new Error('second commit failed');
    const head = await currentBranch(run, tmpDir);

    // No checkout: HEAD stays; the new branch points at the start sha.
    expect(
      await createLocalBranch(run, tmpDir, 'restore/x', { from: first, checkout: false, overwrite: false }),
    ).toEqual({
      ok: true,
    });
    expect(await currentBranch(run, tmpDir)).toBe(head);
    expect(await resolveRefSha(run, tmpDir, 'refs/heads/restore/x')).toBe(first);

    // Overwrite moves the existing ref (`branch -f`).
    expect(
      await createLocalBranch(run, tmpDir, 'restore/x', { from: second.sha, checkout: false, overwrite: true }),
    ).toEqual({ ok: true });
    expect(await resolveRefSha(run, tmpDir, 'refs/heads/restore/x')).toBe(second.sha);

    // Checkout variant is the `checkout -b` gesture.
    expect(
      await createLocalBranch(run, tmpDir, 'feature/y', { from: first, checkout: true, overwrite: false }),
    ).toEqual({
      ok: true,
    });
    expect(await currentBranch(run, tmpDir)).toBe('feature/y');
    expect(await localHeadSha(run, tmpDir)).toBe(first);

    // Duplicate without overwrite fails through git's own guard.
    expect((await createLocalBranch(run, tmpDir, 'restore/x', { checkout: false, overwrite: false })).ok).toBe(false);
  });

  it('listCommitRangeLog answers each exclusive side and refuses unsafe shapes', async () => {
    await initialCommit();
    const base = await currentBranch(run, tmpDir);
    if (base === null) throw new Error('no branch');
    await createAndSwitchBranch(run, tmpDir, 'feature/z');
    await write('rules/block-r0000002/rule.yaml', 'schemaVersion: 5\nuid: r0000002\n');
    const onBranch = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Branch work',
      identityEnv: IDENTITY_ENV,
    });
    if (!onBranch.ok || !onBranch.committed) throw new Error('branch commit failed');

    const onlyInFeature = await listCommitRangeLog(run, tmpDir, base, 'feature/z', 200);
    expect(onlyInFeature?.map((entry) => entry.subject)).toEqual(['Branch work']);
    expect(onlyInFeature?.[0].files.map((file) => file.path)).toEqual(['rules/block-r0000002/rule.yaml']);
    const onlyInBase = await listCommitRangeLog(run, tmpDir, 'feature/z', base, 200);
    expect(onlyInBase).toEqual([]);

    expect(await listCommitRangeLog(run, tmpDir, `${base}..feature/z`, base, 200)).toBeNull();
    expect(await listCommitRangeLog(run, tmpDir, base, '--all', 200)).toBeNull();
  });

  it('fetchAllRemotes refuses with no remote and updateBranchFromUpstream fast-forwards a non-current branch', async () => {
    await initialCommit();
    expect(await fetchAllRemotes(run, tmpDir)).toEqual({ ok: false, reason: 'no-remote' });

    // remote.git <- clone: the clone's main tracks origin/main.
    const bare = path.join(tmpDir, 'remote.git');
    const clone = path.join(tmpDir, 'clone');
    await run(['init', '--bare', bare], { cwd: tmpDir });
    const head = await currentBranch(run, tmpDir);
    await run(['--git-dir', path.join(tmpDir, '.git'), 'push', '--quiet', bare, `${head}:refs/heads/main`], {
      cwd: tmpDir,
    });
    await run(['--git-dir', bare, 'symbolic-ref', 'HEAD', 'refs/heads/main'], { cwd: tmpDir });
    await run(['clone', '--quiet', bare, clone], { cwd: tmpDir });

    // Park the clone on another branch so `main` is NOT checked out.
    await createAndSwitchBranch(run, clone, 'parking');
    // Advance the remote from the source repo.
    await write('rules/block-r0000003/rule.yaml', 'schemaVersion: 5\nuid: r0000003\n');
    const advanced = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Advance', identityEnv: IDENTITY_ENV });
    if (!advanced.ok || !advanced.committed) throw new Error('advance commit failed');
    await run(['--git-dir', path.join(tmpDir, '.git'), 'push', '--quiet', bare, `${head}:refs/heads/main`], {
      cwd: tmpDir,
    });

    expect(await fetchAllRemotes(run, clone)).toEqual({ ok: true });
    expect(await updateBranchFromUpstream(run, clone, 'main')).toEqual({ ok: true });
    expect(await resolveRefSha(run, clone, 'refs/heads/main')).toBe(advanced.sha);

    // A branch with no upstream refuses typed.
    expect(await updateBranchFromUpstream(run, clone, 'parking')).toEqual({ ok: false, reason: 'no-upstream' });
  });
});

describe('Tag ops: the log’s New Tag… (S47), a tag row’s Delete', () => {
  it('createLightweightTag mints a tag at a full sha without moving HEAD; a taken name, an unsafe name and a short sha refuse', async () => {
    await initialCommit();
    const first = await localHeadSha(run, tmpDir);
    if (first === null) throw new Error('no head');
    const head = await currentBranch(run, tmpDir);

    expect(await createLightweightTag(run, tmpDir, 'v2026.11.0-rc1', first)).toEqual({ ok: true, sha: first });
    expect(await resolveRefSha(run, tmpDir, 'refs/tags/v2026.11.0-rc1')).toBe(first);
    expect(await currentBranch(run, tmpDir)).toBe(head);
    expect((await listRepoRefs(run, tmpDir))?.some((ref) => ref.kind === 'tag' && ref.name === 'v2026.11.0-rc1')).toBe(
      true,
    );
    // The status frame's tag fact lists it, so the frame moves and the views refetch.
    expect(await listTags(run, tmpDir)).toEqual(['v2026.11.0-rc1']);

    expect((await createLightweightTag(run, tmpDir, 'v2026.11.0-rc1', first)).ok).toBe(false);
    expect((await createLightweightTag(run, tmpDir, '--force', first)).ok).toBe(false);
    expect((await createLightweightTag(run, tmpDir, 'bad..name', first)).ok).toBe(false);
    expect((await createLightweightTag(run, tmpDir, 'v2', first.slice(0, 7))).ok).toBe(false);
    expect((await createLightweightTag(run, tmpDir, 'v3', '0'.repeat(40))).ok).toBe(false);
  });

  it('deleteLocalTag drops the tag and answers the object it named, so an annotated tag minted there again is the same tag; an unknown and an unsafe name refuse', async () => {
    await initialCommit();
    const first = await localHeadSha(run, tmpDir);
    if (first === null) throw new Error('no head');
    const git = (...args: string[]) => run([...repoArgs(tmpDir), ...args], { cwd: tmpDir, env: IDENTITY_ENV });
    const objectOf = async (tag: string): Promise<string> =>
      (await git('rev-parse', '--verify', `refs/tags/${tag}`)).stdout.trim();

    expect((await createLightweightTag(run, tmpDir, 'light', first)).ok).toBe(true);
    expect(await deleteLocalTag(run, tmpDir, 'light')).toEqual({ ok: true, sha: first });
    expect(await listTags(run, tmpDir)).toEqual([]);

    expect((await git('tag', '-a', 'noted', '-m', 'The first release', first)).code).toBe(0);
    const tagObject = await objectOf('noted');
    expect(tagObject).not.toBe(first);
    expect(await deleteLocalTag(run, tmpDir, 'noted')).toEqual({ ok: true, sha: tagObject });
    expect(await listTags(run, tmpDir)).toEqual([]);

    // The Restore path: the create verb at the answered object — the message is back, the commit is the same.
    expect(await createLightweightTag(run, tmpDir, 'noted', tagObject)).toEqual({ ok: true, sha: first });
    expect(await objectOf('noted')).toBe(tagObject);
    expect((await git('tag', '-l', '--format=%(contents:subject)', 'noted')).stdout.trim()).toBe('The first release');

    expect((await deleteLocalTag(run, tmpDir, 'never-made')).ok).toBe(false);
    expect((await deleteLocalTag(run, tmpDir, '--force')).ok).toBe(false);
    expect(await listTags(run, tmpDir)).toEqual(['noted']);
  });
});

describe('The refs’ stamp: the status frame’s fact that a ref moved', () => {
  const git = (...args: string[]) => run([...repoArgs(tmpDir), ...args], { cwd: tmpDir });

  it('refsStamp moves with a branch, a remote branch and a tag — made, moved in place or deleted — and with nothing else', async () => {
    expect(await refsStamp(run, tmpDir)).toBeNull();
    await initialCommit();
    const first = await localHeadSha(run, tmpDir);
    if (first === null) throw new Error('no head');

    let last = await refsStamp(run, tmpDir);
    expect(last).toMatch(/^[0-9a-f]{64}$/);
    const moved = async (): Promise<boolean> => {
      const next = await refsStamp(run, tmpDir);
      const differs = next !== last;
      last = next;
      return differs;
    };
    expect(await moved()).toBe(false);

    await git('branch', 'side');
    expect(await moved()).toBe(true);
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const second = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Second', identityEnv: IDENTITY_ENV });
    if (!second.ok || !second.committed) throw new Error('second commit failed');
    expect(await moved()).toBe(true);

    // A branch moved with its name where it was: the frame's list of branches reads the same.
    const branches = await listLocalBranches(run, tmpDir);
    await git('branch', '-f', 'side', second.sha);
    expect(await listLocalBranches(run, tmpDir)).toEqual(branches);
    expect(await moved()).toBe(true);

    // A remote branch alone: no name the frame lists.
    await git('update-ref', 'refs/remotes/origin/topic', first);
    expect(await moved()).toBe(true);
    await git('update-ref', '-d', 'refs/remotes/origin/topic');
    expect(await moved()).toBe(true);

    await git('tag', 'v1', first);
    expect(await moved()).toBe(true);

    // The same refs packed are the same refs; a ref no view shows is none of them.
    await git('pack-refs', '--all');
    expect(await moved()).toBe(false);
    await git('update-ref', 'refs/stash', first);
    expect(await moved()).toBe(false);
  });
});

describe('The working changes’ stamp: the status frame’s fact that the Commit window’s rows changed', () => {
  const git = (...args: string[]) => run([...repoArgs(tmpDir), ...args], { cwd: tmpDir });
  const count = (): Promise<number | null> => countDirtyFiles(run, tmpDir);

  it('workingChangesStamp moves with a row made, gone or changed in what it shows — where the count stays too — and with nothing else', async () => {
    expect(await workingChangesStamp(run, tmpDir)).toBeNull();
    await initialCommit();
    await write('a.txt', 'a, as committed\n');
    await write('b.txt', 'b, as committed, and not a line of a\n');
    const seeded = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Two files', identityEnv: IDENTITY_ENV });
    if (!seeded.ok || !seeded.committed) throw new Error('the seed commit failed');

    let last = await workingChangesStamp(run, tmpDir);
    expect(last).toMatch(/^[0-9a-f]{64}$/);
    const moved = async (): Promise<boolean> => {
      const next = await workingChangesStamp(run, tmpDir);
      const differs = next !== last;
      last = next;
      return differs;
    };
    expect(await moved()).toBe(false);

    await write('a.txt', 'a, edited\n');
    expect(await moved()).toBe(true);
    // The row shows what it showed: a file already changed, edited again.
    await write('a.txt', 'a, edited twice\n');
    expect(await moved()).toBe(false);

    // One file put back and another edited: one row either way.
    await write('a.txt', 'a, as committed\n');
    await write('b.txt', 'b, edited\n');
    expect(await count()).toBe(1);
    expect(await moved()).toBe(true);
    await write('b.txt', 'b, as committed, and not a line of a\n');
    expect(await moved()).toBe(true);

    // A folder untracked whole is one row of the count, whatever it holds; the window lists its files.
    await write('notes/one.md', 'one\n');
    expect(await moved()).toBe(true);
    expect(await count()).toBe(1);
    await write('notes/two.md', 'two\n');
    expect(await count()).toBe(1);
    expect(await moved()).toBe(true);

    // The letter a row shows: an untracked file added from a terminal.
    await git('add', 'notes/one.md');
    expect(await moved()).toBe(true);
    await git('reset', '-q', '--', 'notes/one.md');
    await fs.rm(path.join(tmpDir, 'notes'), { recursive: true });
    expect(await moved()).toBe(true);

    // Where a row was renamed from: the same letter at the same path, from another file.
    await git('mv', 'a.txt', 'c.txt');
    expect(await moved()).toBe(true);
    await git('mv', 'c.txt', 'a.txt');
    await git('mv', 'b.txt', 'c.txt');
    expect((await listWorkingChanges(run, tmpDir))?.map((row) => [row.status, row.path, row.renamedFrom])).toEqual([
      ['R', 'c.txt', 'b.txt'],
    ]);
    expect(await moved()).toBe(true);
    await git('mv', 'c.txt', 'b.txt');
    expect(await moved()).toBe(true);

    // What the window does not list moves nothing: a file no commit holds, a place left as HEAD has it, an ignored file.
    await write('environments/prod.secret.yaml', 'token: not-a-row\n');
    expect((await listWorkingChanges(run, tmpDir))?.map((row) => row.path)).toEqual(['environments/prod.secret.yaml']);
    expect(await moved()).toBe(false);

    const withThePlaceLeft = await workingChangesStamp(run, tmpDir, ['rules/api/delay']);
    await write('rules/api/delay/rule.yaml', 'name: Delay\n');
    expect(await workingChangesStamp(run, tmpDir, ['rules/api/delay'])).toBe(withThePlaceLeft);
    expect(await moved()).toBe(true);

    await write('.gitignore', 'scratch.log\n');
    expect(await moved()).toBe(true);
    await write('scratch.log', 'nothing a commit takes\n');
    expect(await moved()).toBe(false);
  });
});

describe('Tree ops: a commit’s blobs and a paths checkout off the real index', () => {
  const git = (...args: string[]) => run([...repoArgs(tmpDir), ...args], { cwd: tmpDir });

  it('listTreeEntries keys every blob by path with its mode and sha; an unknown ref answers null', async () => {
    await initialCommit();
    await write('docs/guide.md', '# guide\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Docs', identityEnv: IDENTITY_ENV });
    const entries = await listTreeEntries(run, tmpDir, 'HEAD');
    expect([...(entries ?? new Map()).keys()].sort()).toEqual(['docs/guide.md', 'workspace.yaml']);
    const blob = (await git('rev-parse', 'HEAD:docs/guide.md')).stdout.trim();
    expect(entries?.get('docs/guide.md')).toBe(`100644 ${blob}`);
    expect(await listTreeEntries(run, tmpDir, 'refs/heads/absent')).toBeNull();
  });

  it('readTreeEntryText answers text; a link, a binary, bytes that are not UTF-8 and a blob over the cap are opaque', async () => {
    await initialCommit();
    await write('notes.md', '# notes\n');
    await write('logo.bin', 'head\0tail\n');
    await fs.writeFile(path.join(tmpDir, 'latin.txt'), Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x0a]));
    await fs.symlink('notes.md', path.join(tmpDir, 'link.md'));
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Files', identityEnv: IDENTITY_ENV });
    const entries = (await listTreeEntries(run, tmpDir, 'HEAD')) ?? new Map<string, string>();
    const text = (name: string, maxBytes = 1024) => readTreeEntryText(run, tmpDir, entries.get(name), maxBytes);

    expect(await text('notes.md')).toEqual({ kind: 'text', text: '# notes\n' });
    expect(await text('absent.md')).toEqual({ kind: 'absent' });
    expect(await text('link.md')).toEqual({ kind: 'opaque' });
    expect(await text('logo.bin')).toEqual({ kind: 'opaque' });
    expect(await text('latin.txt')).toEqual({ kind: 'opaque' });
    expect(await text('notes.md', 4)).toEqual({ kind: 'opaque' });
  });

  it('checkoutPathsFromCommit writes the named paths as the commit holds them — literal names, the real index untouched', async () => {
    await initialCommit();
    await write('docs/guide.md', '# guide\n');
    await write('docs/[draft].md', '# draft\n');
    await write('docs/other.md', '# other\n');
    const first = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Docs', identityEnv: IDENTITY_ENV });
    if (!first.ok || !first.committed) throw new Error('docs commit failed');
    await write('docs/guide.md', '# guide v2\n');
    await write('docs/[draft].md', '# draft v2\n');
    await write('docs/other.md', '# other v2\n');
    await write('new/deep/added.md', '# added\n');
    const second = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Docs v2', identityEnv: IDENTITY_ENV });
    if (!second.ok || !second.committed) throw new Error('docs v2 commit failed');

    // Back on the first commit's files, with something the user staged.
    await git('checkout', '--quiet', '--detach', first.sha);
    await write('staged.md', '# staged\n');
    await git('add', 'staged.md');
    const indexBefore = (await git('ls-files', '--stage')).stdout;

    const result = await checkoutPathsFromCommit(run, tmpDir, second.sha, [
      'docs/guide.md',
      'docs/[draft].md',
      'new/deep/added.md',
    ]);
    expect(result).toEqual({ ok: true });
    expect(await fs.readFile(path.join(tmpDir, 'docs/guide.md'), 'utf-8')).toBe('# guide v2\n');
    expect(await fs.readFile(path.join(tmpDir, 'docs/[draft].md'), 'utf-8')).toBe('# draft v2\n');
    expect(await fs.readFile(path.join(tmpDir, 'new/deep/added.md'), 'utf-8')).toBe('# added\n');
    // A path that was not named stays; the bracket name matched itself, not a pattern.
    expect(await fs.readFile(path.join(tmpDir, 'docs/other.md'), 'utf-8')).toBe('# other\n');
    expect((await git('ls-files', '--stage')).stdout).toBe(indexBefore);

    expect((await checkoutPathsFromCommit(run, tmpDir, second.sha, ['docs/absent.md'])).ok).toBe(false);
    expect(await checkoutPathsFromCommit(run, tmpDir, second.sha, [])).toEqual({ ok: true });
  });

  it('snapshotWorkingTree writes the tree as it stands — edits, deletions and untracked files, never an ignored one, the real index untouched', async () => {
    await initialCommit();
    await write('.gitignore', '*.secret.yaml\n');
    await write('docs/guide.md', '# guide\n');
    await write('docs/gone.md', '# gone\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Docs', identityEnv: IDENTITY_ENV });
    expect(await snapshotWorkingTree(run, tmpDir)).toBe((await git('rev-parse', 'HEAD^{tree}')).stdout.trim());

    await write('docs/guide.md', '# guide v2\n');
    await fs.rm(path.join(tmpDir, 'docs/gone.md'));
    await write('notes.txt', 'untracked\n');
    await write('env.secret.yaml', 'token: 1\n');
    await write('staged.md', '# staged\n');
    await git('add', 'staged.md');
    const indexBefore = (await git('ls-files', '--stage')).stdout;
    const headBefore = (await git('rev-parse', 'HEAD')).stdout;

    const tree = await snapshotWorkingTree(run, tmpDir);
    const names = (await git('ls-tree', '-r', '--name-only', tree ?? '')).stdout.trim().split('\n');
    expect(names).toEqual(['.gitignore', 'docs/guide.md', 'notes.txt', 'staged.md', 'workspace.yaml']);
    expect((await git('cat-file', 'blob', `${tree}:docs/guide.md`)).stdout).toBe('# guide v2\n');
    expect((await git('ls-files', '--stage')).stdout).toBe(indexBefore);
    expect((await git('rev-parse', 'HEAD')).stdout).toBe(headBefore);
  });

  it('commitWorkspaceTree with fromTree records the named paths as the tree holds them, whatever the working tree holds now', async () => {
    await initialCommit();
    await write('docs/guide.md', '# guide\n');
    await write('docs/gone.md', '# gone\n');
    await write('docs/other.md', '# other\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Docs', identityEnv: IDENTITY_ENV });

    await write('docs/guide.md', '# guide, as snapshotted\n');
    await fs.rm(path.join(tmpDir, 'docs/gone.md'));
    await write('docs/added, later.md', '# added\n');
    await write('docs/other.md', '# other, as snapshotted\n');
    const tree = await snapshotWorkingTree(run, tmpDir);
    if (tree === null) throw new Error('snapshot failed');
    // The working tree moves on after the reading.
    await write('docs/guide.md', '# guide, moved on\n');

    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'From the snapshot',
      identityEnv: IDENTITY_ENV,
      fromTree: tree,
      paths: ['docs/guide.md', 'docs/gone.md', 'docs/added, later.md', 'docs/never-there.md'],
    });
    expect(result).toMatchObject({ ok: true, committed: true });
    expect((await git('show', '--name-status', '--format=', 'HEAD')).stdout.trim().split('\n')).toEqual([
      'A\tdocs/added, later.md',
      'D\tdocs/gone.md',
      'M\tdocs/guide.md',
    ]);
    expect((await git('cat-file', 'blob', 'HEAD:docs/guide.md')).stdout).toBe('# guide, as snapshotted\n');
    // A path that was not named stays at HEAD; the working tree is as it was left.
    expect((await git('cat-file', 'blob', 'HEAD:docs/other.md')).stdout).toBe('# other\n');
    expect(await fs.readFile(path.join(tmpDir, 'docs/guide.md'), 'utf-8')).toBe('# guide, moved on\n');
    expect((await git('status', '--porcelain')).stdout).toBe(' M docs/guide.md\n M docs/other.md\n');
  });

  it('treeWithFiles lays given texts over a tree — written, added, removed — keeping a held file’s mode and touching nothing else', async () => {
    await initialCommit();
    await write('docs/guide.md', '# guide\n');
    await write('docs/gone.md', '# gone\n');
    await write('scripts/run.sh', 'echo run\n');
    await fs.chmod(path.join(tmpDir, 'scripts/run.sh'), 0o755);
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Docs', identityEnv: IDENTITY_ENV });
    const head = (await git('rev-parse', 'HEAD^{tree}')).stdout.trim();
    expect(await treeWithFiles(run, tmpDir, head, new Map())).toBe(head);

    await write('docs/guide.md', '# guide, on disk\n');
    const indexBefore = (await git('ls-files', '--stage')).stdout;
    const tree = await treeWithFiles(
      run,
      tmpDir,
      head,
      new Map([
        ['docs/guide.md', '# guide, as given\n'],
        ['docs/new, file.md', '# new\n'],
        ['docs/gone.md', null],
        ['docs/never-there.md', null],
        ['scripts/run.sh', 'echo given\n'],
      ]),
    );
    const listing = (await git('ls-tree', '-r', tree ?? '')).stdout.trim().split('\n');
    expect(listing.map((row) => row.slice(row.indexOf('\t') + 1))).toEqual([
      'docs/guide.md',
      'docs/new, file.md',
      'scripts/run.sh',
      'workspace.yaml',
    ]);
    expect((await git('cat-file', 'blob', `${tree}:docs/guide.md`)).stdout).toBe('# guide, as given\n');
    expect((await git('cat-file', 'blob', `${tree}:docs/new, file.md`)).stdout).toBe('# new\n');
    expect(listing.find((row) => row.endsWith('\tscripts/run.sh'))?.startsWith('100755 ')).toBe(true);
    expect(listing.find((row) => row.endsWith('\tdocs/new, file.md'))?.startsWith('100644 ')).toBe(true);
    // Object plumbing only: the working tree, the index and the branch are as they were.
    expect(await fs.readFile(path.join(tmpDir, 'docs/guide.md'), 'utf-8')).toBe('# guide, on disk\n');
    expect((await git('ls-files', '--stage')).stdout).toBe(indexBefore);
    expect(await treeWithFiles(run, tmpDir, 'not-a-tree', new Map([['a.md', 'a\n']]))).toBeNull();
  });

  describe('commitWorkspaceTree: places a commit of the working tree leaves as HEAD has them', () => {
    const RULE = 'rules/api/delay/rule.yaml';
    const staged = async (): Promise<string> => (await git('show', '--format=', '--name-status', 'HEAD')).stdout;
    const commitLeaving = (leftAsHead: string[]) =>
      commitWorkspaceTree({ run, rootDir: tmpDir, message: 'The rest', identityEnv: IDENTITY_ENV, leftAsHead });

    /** HEAD holds a rule; `relative` is then moved out of the folder and a link to where it went put at its name. */
    async function aRuleThenALinkAt(relative: string): Promise<void> {
      await initialCommit();
      await write(RULE, 'name: Delay\n');
      await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'A rule', identityEnv: IDENTITY_ENV });
      const moved = `${tmpDir}-moved`;
      await fs.rename(path.join(tmpDir, ...relative.split('/')), moved);
      await fs.symlink(moved, path.join(tmpDir, ...relative.split('/')));
    }

    afterEach(async () => {
      await fs.rm(`${tmpDir}-moved`, { recursive: true, force: true });
    });

    it.each([
      ['a directory', 'rules/api/delay'],
      ['a file’s own name', RULE],
      ['a container of directories', 'rules'],
    ])(
      'a link at %s: neither the link nor what git reads gone beneath it is recorded — the rest of the tree is',
      async (_what, place) => {
        await aRuleThenALinkAt(place);
        await write('README.md', '# mine\n');

        expect(await commitLeaving([place])).toMatchObject({ ok: true, committed: true });
        expect(await staged()).toBe('A\tREADME.md\n');
        expect((await git('ls-tree', '-r', 'HEAD', '--', 'rules')).stdout).toMatch(
          /^100644 blob [0-9a-f]+\trules\/api\/delay\/rule\.yaml\n$/,
        );
        // The folder is as it was: the link stands, and git still reads it there.
        expect((await fs.lstat(path.join(tmpDir, ...place.split('/')))).isSymbolicLink()).toBe(true);
        expect((await git('status', '--porcelain')).stdout).not.toBe('');
      },
    );

    it('with nothing else to record there is no commit — and without the place named, the link and the deletion are recorded', async () => {
      await aRuleThenALinkAt('rules/api/delay');
      expect(await commitLeaving(['rules/api/delay'])).toEqual({ ok: true, committed: false });

      expect(await commitLeaving([])).toMatchObject({ ok: true, committed: true });
      expect(await staged()).toBe(`A\trules/api/delay\nD\t${RULE}\n`);
    });

    it('a place the folder’s own ignore file ignores is left too — a pathspec on the add naming it would fail the commit', async () => {
      await aRuleThenALinkAt('rules/api/delay');
      await write('.gitignore', '.oh/\n*.secret.yaml\nrules/api/delay\n');

      expect(await commitLeaving(['rules/api/delay'])).toMatchObject({ ok: true, committed: true });
      expect(await staged()).toBe('A\t.gitignore\n');
    });

    it('a link where HEAD holds nothing, a name with glob signs and a place nothing stands at are left the same way', async () => {
      await initialCommit();
      await write('rules/odd [x]*/rule.yaml', 'name: Odd\n');
      await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'An odd rule', identityEnv: IDENTITY_ENV });
      await fs.rename(path.join(tmpDir, 'rules', 'odd [x]*'), `${tmpDir}-moved`);
      await fs.symlink(`${tmpDir}-moved`, path.join(tmpDir, 'rules', 'odd [x]*'));
      await fs.symlink(`${tmpDir}-moved`, path.join(tmpDir, 'rules', 'never-committed'));
      // A sibling the odd name would match were it read as a pattern: it is no place, and is recorded.
      await write('rules/odd x-other/rule.yaml', 'name: Other\n');

      expect(await commitLeaving(['rules/odd [x]*', 'rules/never-committed', 'rules/never-was'])).toMatchObject({
        ok: true,
        committed: true,
      });
      expect(await staged()).toBe('A\trules/odd x-other/rule.yaml\n');
    });

    it('in a repo with no commit yet the first commit holds the rest and no link', async () => {
      await ensureWorkspaceRepo(run, tmpDir);
      await fs.mkdir(`${tmpDir}-moved`);
      await fs.mkdir(path.join(tmpDir, 'rules'), { recursive: true });
      await fs.symlink(`${tmpDir}-moved`, path.join(tmpDir, 'rules', 'delay'));
      await write('workspace.yaml', 'schemaVersion: 5\n');

      expect(await commitLeaving(['rules/delay'])).toMatchObject({ ok: true, committed: true });
      expect((await git('ls-tree', '-r', '--name-only', 'HEAD')).stdout).not.toContain('rules/delay');
    });

    describe('a commit of named paths', () => {
      const LINK = 'rules/api/delay';
      const commitNaming = (paths: string[], leftAsHead: string[]) =>
        commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Checked', identityEnv: IDENTITY_ENV, paths, leftAsHead });

      it('a path named at the place or beneath it is left out and the other names are recorded, a sibling whose name begins as the place’s among them — handed to git, the name beneath the link fails the commit whole', async () => {
        const SIBLING = 'rules/api/delay-more/rule.yaml';
        await aRuleThenALinkAt(LINK);
        await write('README.md', '# mine\n');
        await write('NOTES.md', '# notes\n');
        await write(SIBLING, 'name: More\n');

        expect(await commitNaming(['NOTES.md', RULE], [])).toMatchObject({ ok: false, reason: 'stage-failed' });

        expect(await commitNaming(['README.md', LINK, RULE, SIBLING], [LINK])).toMatchObject({
          ok: true,
          committed: true,
        });
        expect(await staged()).toBe(`A\tREADME.md\nA\t${SIBLING}\n`);
        expect((await git('ls-tree', '-r', '--name-only', 'HEAD', '--', LINK)).stdout).toBe(`${RULE}\n`);
      });

      it('named alone, a path there commits nothing — without the place said, the link’s name records the link and the document gone', async () => {
        await aRuleThenALinkAt(LINK);
        expect(await commitNaming([LINK], [LINK])).toEqual({ ok: true, committed: false });
        expect(await commitNaming([RULE], [LINK])).toEqual({ ok: true, committed: false });

        expect(await commitNaming([LINK], [])).toMatchObject({ ok: true, committed: true });
        expect(await staged()).toBe(`A\t${LINK}\nD\t${RULE}\n`);
      });

      it('a directory named above the place brings nothing of it: what else the directory holds is recorded', async () => {
        await aRuleThenALinkAt(LINK);
        await write('rules/api/block/rule.yaml', 'name: Block\n');

        expect(await commitNaming(['rules'], [LINK])).toMatchObject({ ok: true, committed: true });
        expect(await staged()).toBe('A\trules/api/block/rule.yaml\n');
      });
    });

    it('countDirtyFiles leaves such a place out — the link and what git reads gone beneath it are no uncommitted work, a sibling whose name begins as the place’s is', async () => {
      await aRuleThenALinkAt('rules/api/delay');
      expect(await countDirtyFiles(run, tmpDir)).toBe(2);
      expect(await countDirtyFiles(run, tmpDir, ['rules/api/delay'])).toBe(0);

      await write('rules/api/delay-more/rule.yaml', 'name: More\n');
      await write('README.md', '# mine\n');
      expect(await countDirtyFiles(run, tmpDir, ['rules/api/delay'])).toBe(2);
    });

    it('countDirtyFiles leaves out the type change at a file’s own name', async () => {
      await aRuleThenALinkAt(RULE);
      expect([await countDirtyFiles(run, tmpDir), await countDirtyFiles(run, tmpDir, [RULE])]).toEqual([1, 0]);
    });
  });

  it('treeWithFiles lays a text over a link the tree holds at that name as a FILE — under the link’s mode it would be a link to its own text', async () => {
    await initialCommit();
    await fs.symlink('elsewhere.md', path.join(tmpDir, 'guide.md'));
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'A link', identityEnv: IDENTITY_ENV });
    const head = (await git('rev-parse', 'HEAD^{tree}')).stdout.trim();
    expect((await git('ls-tree', head, 'guide.md')).stdout).toMatch(/^120000 /);

    const tree = await treeWithFiles(run, tmpDir, head, new Map([['guide.md', '# guide, as given\n']]));
    expect((await git('ls-tree', tree ?? '', 'guide.md')).stdout).toMatch(/^100644 /);
    expect((await git('cat-file', 'blob', `${tree}:guide.md`)).stdout).toBe('# guide, as given\n');
  });

  describe('treeWithWorkingFiles: named paths laid over a tree as the working tree holds them', () => {
    const names = async (tree: string | null): Promise<string[]> =>
      (await git('ls-tree', '-r', '--name-only', tree ?? '')).stdout.trim().split('\n');
    const blob = async (tree: string | null, filePath: string): Promise<string> =>
      (await git('cat-file', 'blob', `${tree}:${filePath}`)).stdout;
    const modeOf = async (tree: string | null, filePath: string): Promise<string | undefined> =>
      (await listTreeEntries(run, tmpDir, tree ?? ''))?.get(filePath)?.split(' ')[0];
    const headTree = async (): Promise<string> => (await git('rev-parse', 'HEAD^{tree}')).stdout.trim();

    /** A commit of three files under `docs/`, and its tree. */
    async function docsTree(): Promise<string> {
      await initialCommit();
      await write('docs/guide.md', '# guide\n');
      await write('docs/gone.md', '# gone\n');
      await write('docs/other.md', '# other\n');
      await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Docs', identityEnv: IDENTITY_ENV });
      return headTree();
    }

    it('lays a changed, a removed and a new file, and leaves a path nobody named as the tree has it', async () => {
      const tree = await docsTree();
      expect(await treeWithWorkingFiles(run, tmpDir, tree, [])).toBe(tree);

      await write('docs/guide.md', '# guide v2\n');
      await fs.rm(path.join(tmpDir, 'docs/gone.md'));
      await write('docs/new.md', '# new\n');
      await write('docs/other.md', '# other, changed and not named\n');
      await write('unnamed.md', '# written and not named\n');
      const indexBefore = (await git('ls-files', '--stage')).stdout;

      const laid = await treeWithWorkingFiles(run, tmpDir, tree, [
        'docs/guide.md',
        'docs/gone.md',
        'docs/new.md',
        'docs/never-there.md',
      ]);
      expect(await names(laid)).toEqual(['docs/guide.md', 'docs/new.md', 'docs/other.md', 'workspace.yaml']);
      expect(await blob(laid, 'docs/guide.md')).toBe('# guide v2\n');
      expect(await blob(laid, 'docs/other.md')).toBe('# other\n');
      expect((await git('ls-files', '--stage')).stdout).toBe(indexBefore);
      expect(await treeWithWorkingFiles(run, tmpDir, 'not-a-tree', ['docs/guide.md'])).toBeNull();
    });

    it('lays a link as a link, a file beneath a directory that stands where the tree holds a link, and a link that stands where the tree holds a directory', async () => {
      await initialCommit();
      await fs.symlink('workspace.yaml', path.join(tmpDir, 'pointer'));
      await write('docs/guide.md', '# guide\n');
      await write('nested/inner.md', '# inner\n');
      await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'A link', identityEnv: IDENTITY_ENV });
      const tree = await headTree();
      expect(await modeOf(tree, 'pointer')).toBe('120000');

      await fs.rm(path.join(tmpDir, 'pointer'));
      await write('pointer/beneath.md', '# beneath\n');
      await fs.rm(path.join(tmpDir, 'docs/guide.md'));
      await fs.symlink('../workspace.yaml', path.join(tmpDir, 'docs/guide.md'));
      await fs.rm(path.join(tmpDir, 'nested'), { recursive: true });
      await fs.symlink('docs', path.join(tmpDir, 'nested'));

      const laid = await treeWithWorkingFiles(run, tmpDir, tree, ['pointer/beneath.md', 'docs/guide.md', 'nested']);
      expect(await names(laid)).toEqual(['docs/guide.md', 'nested', 'pointer/beneath.md', 'workspace.yaml']);
      expect(await modeOf(laid, 'docs/guide.md')).toBe('120000');
      expect(await blob(laid, 'docs/guide.md')).toBe('../workspace.yaml');
      expect(await modeOf(laid, 'nested')).toBe('120000');
      expect(await blob(laid, 'pointer/beneath.md')).toBe('# beneath\n');
    });

    it('lays a file git ignores where the tree holds it, and none where the tree does not', async () => {
      await initialCommit();
      await write('.gitignore', '*.log\n');
      await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Ignore logs', identityEnv: IDENTITY_ENV });
      // A tree that holds a file the folder ignores: a peer force-added it.
      const tree = await treeWithFiles(run, tmpDir, await headTree(), new Map([['kept.log', 'as the tree has it\n']]));
      if (tree === null) throw new Error('the tree could not be written');
      await write('kept.log', 'as it stands\n');
      await write('mine.log', 'never meant for a commit\n');

      const laid = await treeWithWorkingFiles(run, tmpDir, tree, ['kept.log', 'mine.log']);
      expect(await names(laid)).toEqual(['.gitignore', 'kept.log', 'workspace.yaml']);
      expect(await blob(laid, 'kept.log')).toBe('as it stands\n');
    });

    it('does not look through a link on the way: the path stays as the tree has it, whatever the link points to holds', async () => {
      const tree = await docsTree();
      const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-git-outside-'));
      try {
        await fs.rm(path.join(tmpDir, 'docs'), { recursive: true });
        await fs.symlink(outside, path.join(tmpDir, 'docs'));
        // Nothing where the link points: looked through, the tree's files would read as gone.
        expect(await treeWithWorkingFiles(run, tmpDir, tree, ['docs/guide.md', 'docs/gone.md'])).toBe(tree);
        // Another folder's files there: looked through, they would be laid as the tree's own.
        await fs.writeFile(path.join(outside, 'guide.md'), '# another folder’s\n', 'utf-8');
        await fs.writeFile(path.join(outside, 'added.md'), '# another folder’s\n', 'utf-8');
        expect(await treeWithWorkingFiles(run, tmpDir, tree, ['docs/guide.md', 'docs/added.md'])).toBe(tree);
      } finally {
        await fs.rm(outside, { recursive: true, force: true });
      }
    });

    it('never lays a secret or a file of the sidecar, with no ignore file in the folder', async () => {
      const tree = await docsTree();
      await write('env.secret.yaml', 'token: 1\n');
      await write('.oh/materialized.json', '{}\n');
      expect(await treeWithWorkingFiles(run, tmpDir, tree, ['env.secret.yaml', '.oh/materialized.json'])).toBe(tree);
    });

    it.each(['EACCES', 'EPERM'])('does not take a name that will not be looked at (%s) for gone', async (code) => {
      const tree = await docsTree();
      const lstat = fs.lstat.bind(fs);
      const refused = vi
        .spyOn(fs, 'lstat')
        .mockImplementation((...args: Parameters<typeof fs.lstat>) =>
          String(args[0]).endsWith('guide.md')
            ? Promise.reject(Object.assign(new Error(code), { code }))
            : lstat(...args),
        );
      try {
        await write('docs/other.md', '# other v2\n');
        const laid = await treeWithWorkingFiles(run, tmpDir, tree, ['docs/guide.md', 'docs/other.md']);
        expect(await names(laid)).toEqual(['docs/gone.md', 'docs/guide.md', 'docs/other.md', 'workspace.yaml']);
        expect(await blob(laid, 'docs/other.md')).toBe('# other v2\n');
      } finally {
        refused.mockRestore();
      }
    });
  });
});

describe('The checked-out tree’s files (S66): the log’s path picker', () => {
  it('lists every file of HEAD’s tree by path, none on an unborn HEAD, and says when it cut the list', async () => {
    await ensureWorkspaceRepo(run, tmpDir);
    expect(await listHeadTreePaths(run, tmpDir)).toEqual({ paths: [], truncated: false });

    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    await write('requests/git-pass-e2egcol1/status-probe-e2egreq1/request.yaml', 'uid: e2egreq1\n');
    await write('notes/with space/orders.md', '# orders\n');
    const committed = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Tree', identityEnv: IDENTITY_ENV });
    if (!committed.ok || !committed.committed) throw new Error('commit failed');
    // An uncommitted file is not of HEAD's tree.
    await write('scratch.txt', 'not committed\n');

    const listed = await listHeadTreePaths(run, tmpDir);
    expect(listed?.truncated).toBe(false);
    expect(listed?.paths).toEqual(
      expect.arrayContaining([
        'workspace.yaml',
        'requests/git-pass-e2egcol1/status-probe-e2egreq1/request.yaml',
        'notes/with space/orders.md',
      ]),
    );
    expect(listed?.paths).not.toContain('scratch.txt');

    const cut = await listHeadTreePaths(run, tmpDir, 2);
    expect(cut?.paths).toHaveLength(2);
    expect(cut?.truncated).toBe(true);

    const outside = path.join(tmpDir, 'not-a-repo');
    await fs.mkdir(outside, { recursive: true });
    expect(await listHeadTreePaths(run, outside)).toEqual({ paths: [], truncated: false });
  });
});

describe('Patch ops (S48): the log’s Create Patch…', () => {
  it('readCommitPatch answers the commits as one mailbox text in the order given; shapes, unknown commits and the cap refuse', async () => {
    await initialCommit();
    const first = await localHeadSha(run, tmpDir);
    await fs.writeFile(path.join(tmpDir, 'NOTES.md'), '# notes\n', 'utf-8');
    const second = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Add notes', identityEnv: IDENTITY_ENV });
    if (first === null || !second.ok || !second.committed) throw new Error('fixture commits failed');
    const head = await localHeadSha(run, tmpDir);
    if (head === null) throw new Error('no head');

    const one = await readCommitPatch(run, tmpDir, [head]);
    if (!one.ok) throw new Error(`patch failed: ${one.reason}`);
    expect(one.patch.startsWith(`From ${head} `)).toBe(true);
    expect(one.patch).toContain('Subject: [PATCH] Add notes');
    expect(one.patch).toContain('+# notes');

    const both = await readCommitPatch(run, tmpDir, [first, head]);
    if (!both.ok) throw new Error(`patch failed: ${both.reason}`);
    expect(both.patch.indexOf(`From ${first} `)).toBe(0);
    expect(both.patch.indexOf(`From ${head} `)).toBeGreaterThan(0);

    // A pure read: HEAD and the tree are where they were.
    expect(await localHeadSha(run, tmpDir)).toBe(head);
    expect(await countDirtyFiles(run, tmpDir)).toBe(0);

    expect(await readCommitPatch(run, tmpDir, [])).toMatchObject({ ok: false, reason: 'unknown-commit' });
    expect(await readCommitPatch(run, tmpDir, ['HEAD'])).toMatchObject({ ok: false, reason: 'unknown-commit' });
    expect(await readCommitPatch(run, tmpDir, [head.slice(0, 7)])).toMatchObject({
      ok: false,
      reason: 'unknown-commit',
    });
    expect(await readCommitPatch(run, tmpDir, ['0'.repeat(40)])).toMatchObject({ ok: false, reason: 'unknown-commit' });
    expect(await readCommitPatch(run, tmpDir, [head], 16)).toEqual({ ok: false, reason: 'too-large' });
  });

  it('a merge commit has no patch of its own: alone it answers empty, in a set it is skipped', async () => {
    await initialCommit();
    const trunk = await currentBranch(run, tmpDir);
    if (trunk === null) throw new Error('no branch');
    const git = (...args: string[]) =>
      run(['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, ...args], { cwd: tmpDir, env: IDENTITY_ENV });
    await git('checkout', '-q', '-b', 'side');
    await fs.writeFile(path.join(tmpDir, 'SIDE.md'), '# side\n', 'utf-8');
    const side = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Side work', identityEnv: IDENTITY_ENV });
    if (!side.ok || !side.committed) throw new Error('side commit failed');
    const sideSha = await localHeadSha(run, tmpDir);
    await git('checkout', '-q', trunk);
    const merged = await git('merge', '-q', '--no-ff', '-m', 'Merge side', 'side');
    expect(merged.code).toBe(0);
    const mergeSha = await localHeadSha(run, tmpDir);
    if (sideSha === null || mergeSha === null) throw new Error('no shas');

    expect(await readCommitPatch(run, tmpDir, [mergeSha])).toEqual({ ok: false, reason: 'empty' });
    const set = await readCommitPatch(run, tmpDir, [sideSha, mergeSha]);
    if (!set.ok) throw new Error(`patch failed: ${set.reason}`);
    expect(set.patch.match(/^From [0-9a-f]{40} /gm)).toEqual([`From ${sideSha} `]);
  });
});

describe('Commit window plumbing (S22)', () => {
  it('parseWorkingChanges classifies porcelain rows and sorts by path', () => {
    const raw = [
      ' M b/modified.yaml',
      'A  a/staged-add.yaml',
      '?? z/new.yaml',
      '!! ignored.log',
      'R  renamed/new.yaml\0renamed/old.yaml',
      'MM twice.yaml',
    ].join('\0');
    const rows = parseWorkingChanges(`${raw}\0`);
    expect(rows.map((row) => row.path)).toEqual([
      'a/staged-add.yaml',
      'b/modified.yaml',
      'ignored.log',
      'renamed/new.yaml',
      'twice.yaml',
      'z/new.yaml',
    ]);
    expect(rows.find((row) => row.path === 'b/modified.yaml')).toMatchObject({ status: 'M', unversioned: false });
    expect(rows.find((row) => row.path === 'a/staged-add.yaml')).toMatchObject({ status: 'A' });
    expect(rows.find((row) => row.path === 'z/new.yaml')).toMatchObject({ status: '?', unversioned: true });
    expect(rows.find((row) => row.path === 'ignored.log')).toMatchObject({ status: '!', ignored: true });
    expect(rows.find((row) => row.path === 'renamed/new.yaml')).toMatchObject({
      status: 'R',
      renamedFrom: 'renamed/old.yaml',
    });
    expect(rows.find((row) => row.path === 'twice.yaml')).toMatchObject({ status: 'M' });
  });

  it('listWorkingChanges reads tracked, unversioned, and (on request) ignored rows', async () => {
    await initialCommit();
    await write('.gitignore', 'secret.log\n');
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Renamed\n');
    await write('rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    await write('secret.log', 'shh\n');

    const plain = await listWorkingChanges(run, tmpDir);
    expect(plain).not.toBeNull();
    const paths = (plain ?? []).map((row) => row.path);
    expect(paths).toContain('workspace.yaml');
    expect(paths).toContain('rules/block-r0000001/rule.yaml');
    expect(paths).toContain('.gitignore');
    expect(paths).not.toContain('secret.log');
    expect((plain ?? []).find((row) => row.path === 'workspace.yaml')).toMatchObject({
      status: 'M',
      unversioned: false,
    });
    expect((plain ?? []).find((row) => row.path === 'rules/block-r0000001/rule.yaml')).toMatchObject({
      unversioned: true,
    });

    const withIgnored = await listWorkingChanges(run, tmpDir, { includeIgnored: true });
    expect((withIgnored ?? []).find((row) => row.path === 'secret.log')).toMatchObject({ ignored: true });
  });

  it('listWorkingChanges flags a symbolic link on untracked and added rows, never on a plain file', async () => {
    await initialCommit();
    await write('docs/guide.md', '# guide\n');
    await fs.symlink('docs/guide.md', path.join(tmpDir, 'latest.md'));
    await fs.symlink('docs/guide.md', path.join(tmpDir, 'added.md'));
    await run(['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, 'add', 'added.md'], { cwd: tmpDir });

    const rows = (await listWorkingChanges(run, tmpDir)) ?? [];
    expect(rows.find((row) => row.path === 'latest.md')).toMatchObject({ unversioned: true, symlink: true });
    expect(rows.find((row) => row.path === 'added.md')).toMatchObject({ status: 'A', symlink: true });
    expect(rows.find((row) => row.path === 'docs/guide.md')).not.toHaveProperty('symlink');
  });

  it('pathspec commit takes only the checked paths and leaves the rest dirty', async () => {
    await initialCommit();
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Dirty\n');
    await write('note.yaml', 'kind: note\n');

    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Add the note only',
      identityEnv: IDENTITY_ENV,
      paths: ['note.yaml'],
    });
    expect(result).toMatchObject({ ok: true, committed: true });

    // The unchecked path stays dirty; the checked one is committed.
    const rows = (await listWorkingChanges(run, tmpDir)) ?? [];
    expect(rows.map((row) => row.path)).toEqual(['workspace.yaml']);
    const log = await listCommitLog(run, tmpDir, 5);
    expect(log?.[0]?.subject).toBe('Add the note only');
    expect(log?.[0]?.files.map((file) => file.path)).toEqual(['note.yaml']);
    // The user's real staging area never participated (§3.3).
    expect(await userIndexHasStagedChanges(run, tmpDir)).toBe(false);
  });

  it('pathspec commit records the text given for a checked path in place of its file, and the file keeps the rest', async () => {
    await initialCommit();
    await write('note.yaml', 'kind: note\nowner: John Doe\n');
    await write('run.sh', '#!/bin/sh\noh run\n');
    await fs.chmod(path.join(tmpDir, 'run.sh'), 0o755);
    await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Add the note and the script',
      identityEnv: IDENTITY_ENV,
      paths: ['note.yaml', 'run.sh'],
    });
    await write('note.yaml', 'kind: memo\nowner: John Doe\nsite: openheaders.io\n');
    await write('run.sh', '#!/bin/sh\noh run --all\noh lint\n');
    await write('other.yaml', 'kind: other\n');

    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'The note becomes a memo',
      identityEnv: IDENTITY_ENV,
      paths: ['note.yaml', 'run.sh'],
      contents: [
        { path: 'note.yaml', text: 'kind: memo\nowner: John Doe\n' },
        { path: 'run.sh', text: '#!/bin/sh\noh run --all\n' },
        // A text for a path that is not checked is not recorded.
        { path: 'other.yaml', text: 'kind: never\n' },
      ],
    });
    expect(result).toMatchObject({ ok: true, committed: true });

    const git = (...args: string[]) =>
      run(['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, ...args], { cwd: tmpDir });
    // HEAD holds the texts given, the script still under its executable mode.
    expect((await git('show', 'HEAD:note.yaml')).stdout).toBe('kind: memo\nowner: John Doe\n');
    expect((await git('show', 'HEAD:run.sh')).stdout).toBe('#!/bin/sh\noh run --all\n');
    expect((await git('ls-tree', 'HEAD', '--', 'run.sh')).stdout.startsWith('100755 ')).toBe(true);
    expect((await git('ls-tree', '--name-only', 'HEAD', '--', 'other.yaml')).stdout).toBe('');
    // The files on disk are as they were, and each still reads as a change by what was left out.
    expect(await fs.readFile(path.join(tmpDir, 'note.yaml'), 'utf-8')).toBe(
      'kind: memo\nowner: John Doe\nsite: openheaders.io\n',
    );
    const rows = (await listWorkingChanges(run, tmpDir)) ?? [];
    expect(rows.map((row) => row.path).sort()).toEqual(['note.yaml', 'other.yaml', 'run.sh']);
    expect((await git('diff', '--stat', 'HEAD', '--', 'note.yaml')).stdout).toContain('1 insertion(+)');
    expect(await userIndexHasStagedChanges(run, tmpDir)).toBe(false);
  });

  it('pathspec commit leaves the user-staged paths exactly as found (§3.3)', async () => {
    await initialCommit();
    await write('staged.yaml', 'kind: staged\n');
    await run(['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, 'add', '--', 'staged.yaml'], {
      cwd: tmpDir,
    });
    await write('note.yaml', 'kind: note\n');

    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Note only',
      identityEnv: IDENTITY_ENV,
      paths: ['note.yaml'],
    });
    expect(result).toMatchObject({ ok: true, committed: true });
    // staged.yaml is still the user's staged entry, not committed.
    expect(await userIndexHasStagedChanges(run, tmpDir)).toBe(true);
    const log = await listCommitLog(run, tmpDir, 1);
    expect(log?.[0]?.files.map((file) => file.path)).toEqual(['note.yaml']);
  });

  it('a checked `MM` path commits its worktree bytes and leaves no row behind', async () => {
    await initialCommit();
    // The seeded Commit-window shape: staged one version, edited past
    // it — porcelain `MM`. The commit takes the worktree; afterwards
    // HEAD, index and worktree agree and the row is gone.
    await write('scripts/run.sh', '#!/bin/sh\noh run --all --bail\n');
    await run(['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, 'add', '--', 'scripts/run.sh'], {
      cwd: tmpDir,
    });
    await write('scripts/run.sh', '#!/bin/sh\noh run --all --bail --json\n');
    await write('other.yaml', 'kind: other\n');
    await run(['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, 'add', '--', 'other.yaml'], {
      cwd: tmpDir,
    });

    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Run with json',
      identityEnv: IDENTITY_ENV,
      paths: ['scripts/run.sh'],
    });
    expect(result).toMatchObject({ ok: true, committed: true });

    const rows = (await listWorkingChanges(run, tmpDir)) ?? [];
    expect(rows.map((row) => `${row.status} ${row.path}`)).toEqual(['A other.yaml']);
    const head = await run(['--git-dir', path.join(tmpDir, '.git'), 'show', 'HEAD:scripts/run.sh'], { cwd: tmpDir });
    expect(head.stdout).toBe('#!/bin/sh\noh run --all --bail --json\n');
  });

  it('a staged rename commits as a delete plus an add when both paths ride the pathspec', async () => {
    await initialCommit();
    await write('docs/setup.md', '# Setup\n');
    await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Setup', identityEnv: IDENTITY_ENV });
    await run(
      ['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, 'mv', 'docs/setup.md', 'docs/getting-started.md'],
      { cwd: tmpDir },
    );
    const before = (await listWorkingChanges(run, tmpDir)) ?? [];
    expect(before).toEqual([
      {
        path: 'docs/getting-started.md',
        status: 'R',
        unversioned: false,
        ignored: false,
        renamedFrom: 'docs/setup.md',
      },
    ]);

    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Rename the guide',
      identityEnv: IDENTITY_ENV,
      paths: ['docs/getting-started.md', 'docs/setup.md'],
    });
    expect(result).toMatchObject({ ok: true, committed: true });
    expect(await listWorkingChanges(run, tmpDir)).toEqual([]);
    const tree = await run(['--git-dir', path.join(tmpDir, '.git'), 'ls-tree', '--name-only', '-r', 'HEAD', 'docs/'], {
      cwd: tmpDir,
    });
    expect(tree.stdout.trim()).toBe('docs/getting-started.md');
  });

  it('unchanged checked paths answer committed:false, never an empty commit', async () => {
    await initialCommit();
    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Nothing really',
      identityEnv: IDENTITY_ENV,
      paths: ['workspace.yaml'],
    });
    expect(result).toEqual({ ok: true, committed: false });
  });

  it('amend rewrites HEAD in place — same parent, new message, extra path', async () => {
    await initialCommit();
    await write('a.yaml', 'kind: a\n');
    const second = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Second', identityEnv: IDENTITY_ENV });
    if (!second.ok || !second.committed) throw new Error('second commit failed');
    const parentsBefore = await commitParents(run, tmpDir, second.sha);

    await write('b.yaml', 'kind: b\n');
    const amended = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Second, amended',
      identityEnv: IDENTITY_ENV,
      paths: ['b.yaml'],
      amend: true,
    });
    expect(amended).toMatchObject({ ok: true, committed: true });

    const log = await listCommitLog(run, tmpDir, 10);
    expect(log?.length).toBe(2);
    expect(log?.[0]?.subject).toBe('Second, amended');
    expect(log?.[0]?.files.map((file) => file.path).sort()).toEqual(['a.yaml', 'b.yaml']);
    if (!amended.ok || !amended.committed) throw new Error('amend failed');
    expect(await commitParents(run, tmpDir, amended.sha)).toEqual(parentsBefore);
    expect(await userIndexHasStagedChanges(run, tmpDir)).toBe(false);
  });

  it('message-only amend (empty pathspec) rewrites the subject alone', async () => {
    await initialCommit();
    await write('a.yaml', 'kind: a\n');
    const second = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Second', identityEnv: IDENTITY_ENV });
    if (!second.ok || !second.committed) throw new Error('second commit failed');

    const amended = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Second, better said',
      identityEnv: IDENTITY_ENV,
      paths: [],
      amend: true,
    });
    expect(amended).toMatchObject({ ok: true, committed: true });
    const log = await listCommitLog(run, tmpDir, 10);
    expect(log?.length).toBe(2);
    expect(log?.[0]?.subject).toBe('Second, better said');
    expect(log?.[0]?.files.map((file) => file.path)).toEqual(['a.yaml']);
  });

  it('signOff appends the Signed-off-by trailer', async () => {
    await initialCommit();
    await write('a.yaml', 'kind: a\n');
    const result = await commitWorkspaceTree({
      run,
      rootDir: tmpDir,
      message: 'Signed work',
      identityEnv: IDENTITY_ENV,
      signOff: true,
    });
    expect(result).toMatchObject({ ok: true, committed: true });
    const body = await run(['--git-dir', path.join(tmpDir, '.git'), 'log', '-1', '--format=%B'], { cwd: tmpDir });
    expect(body.stdout).toContain('Signed-off-by: Probe Operator <probe-operator@users.noreply.openheaders.com>');
  });

  it('commitParents answers the parent chain (root, linear)', async () => {
    await initialCommit();
    const rootSha = await localHeadSha(run, tmpDir);
    expect(await commitParents(run, tmpDir, rootSha ?? '')).toEqual([]);
    await write('a.yaml', 'kind: a\n');
    const second = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Second', identityEnv: IDENTITY_ENV });
    if (!second.ok || !second.committed) throw new Error('second commit failed');
    expect(await commitParents(run, tmpDir, second.sha)).toEqual([rootSha]);
    expect(await commitParents(run, tmpDir, 'deadbeef')).toBeNull();
  });

  it('the amend-pushed predicate: HEAD reachable from upstream after push, not after new work', async () => {
    const bare = path.join(tmpDir, 'remote.git');
    await run(['init', '--bare', bare], { cwd: tmpDir });
    await run(['--git-dir', bare, 'symbolic-ref', 'HEAD', 'refs/heads/main'], { cwd: tmpDir });
    await initialCommit();
    await run(['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, 'remote', 'add', 'origin', bare], {
      cwd: tmpDir,
    });
    await run(
      ['--git-dir', path.join(tmpDir, '.git'), '--work-tree', tmpDir, 'push', '--quiet', '-u', 'origin', 'HEAD'],
      {
        cwd: tmpDir,
      },
    );

    // Pushed: amending would rewrite published history — the refusal case.
    const pushedHead = await localHeadSha(run, tmpDir);
    const upstream = await resolveUpstream(run, tmpDir);
    expect(upstream).not.toBeNull();
    expect(await isAncestorOf(run, tmpDir, pushedHead ?? '', upstream?.sha ?? '')).toBe(true);

    // A fresh local commit is NOT reachable from the upstream — amend allowed.
    await write('a.yaml', 'kind: a\n');
    const local = await commitWorkspaceTree({ run, rootDir: tmpDir, message: 'Local only', identityEnv: IDENTITY_ENV });
    if (!local.ok || !local.committed) throw new Error('local commit failed');
    expect(await isAncestorOf(run, tmpDir, local.sha, upstream?.sha ?? '')).toBe(false);
  });

  it('readWorkingFileDiff answers modified / unversioned / deleted / unknown shapes', async () => {
    await initialCommit();
    await write('workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Edited\n');
    const modified = await readWorkingFileDiff(run, tmpDir, 'workspace.yaml');
    expect(modified.ok).toBe(true);
    if (modified.ok) {
      expect(modified.diff.oldContent).toContain('name: Probe');
      expect(modified.diff.newContent).toContain('name: Edited');
      expect(modified.diff.binary).toBe(false);
    }

    await write('fresh.yaml', 'kind: fresh\n');
    const fresh = await readWorkingFileDiff(run, tmpDir, 'fresh.yaml');
    expect(fresh.ok).toBe(true);
    if (fresh.ok) {
      expect(fresh.diff.oldContent).toBeNull();
      expect(fresh.diff.newContent).toContain('kind: fresh');
    }

    await fs.rm(path.join(tmpDir, 'workspace.yaml'));
    const deleted = await readWorkingFileDiff(run, tmpDir, 'workspace.yaml');
    expect(deleted.ok).toBe(true);
    if (deleted.ok) {
      expect(deleted.diff.oldContent).toContain('name: Probe');
      expect(deleted.diff.newContent).toBeNull();
      expect(deleted.diff.newSize).toBeNull();
    }

    expect(await readWorkingFileDiff(run, tmpDir, 'no-such.yaml')).toEqual({ ok: false, reason: 'unknown-path' });
    expect(await readWorkingFileDiff(run, tmpDir, '../escape.yaml')).toEqual({ ok: false, reason: 'unknown-path' });
  });

  it('readWorkingFileDiff flags binary bytes without contents', async () => {
    await initialCommit();
    await fs.writeFile(path.join(tmpDir, 'blob.bin'), Buffer.from([0x4f, 0x48, 0x00, 0x01, 0x02]));
    const result = await readWorkingFileDiff(run, tmpDir, 'blob.bin');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.diff.binary).toBe(true);
      expect(result.diff.oldContent).toBeNull();
      expect(result.diff.newContent).toBeNull();
    }
  });

  it('validateUserCommitInput refuses empty message, bad paths, and a pathless non-amend', () => {
    expect(validateUserCommitInput({ message: '  ', paths: ['a.yaml'] })).toEqual({
      ok: false,
      reason: 'empty-message',
    });
    expect(validateUserCommitInput({ message: 'ok', paths: ['../escape'] })).toEqual({
      ok: false,
      reason: 'invalid-paths',
    });
    expect(validateUserCommitInput({ message: 'ok', paths: [] })).toEqual({ ok: false, reason: 'no-paths' });
    expect(validateUserCommitInput({ message: 'ok', paths: [], amend: true })).toEqual({ ok: true });
    expect(validateUserCommitInput({ message: 'ok', paths: ['rules/a.yaml'] })).toEqual({ ok: true });
  });

  it('validateUserCommitInput takes a text for a checked path, once, and no larger than a diff shows', () => {
    const paths = ['rules/a.yaml', 'rules/b.yaml'];
    const text = 'name: John Doe\n';
    expect(validateUserCommitInput({ message: 'ok', paths, contents: [{ path: 'rules/a.yaml', text }] })).toEqual({
      ok: true,
    });
    expect(validateUserCommitInput({ message: 'ok', paths, contents: [{ path: 'rules/c.yaml', text }] })).toEqual({
      ok: false,
      reason: 'invalid-paths',
    });
    expect(
      validateUserCommitInput({
        message: 'ok',
        paths,
        contents: [
          { path: 'rules/a.yaml', text },
          { path: 'rules/a.yaml', text },
        ],
      }),
    ).toEqual({ ok: false, reason: 'invalid-paths' });
    expect(
      validateUserCommitInput({
        message: 'ok',
        paths,
        contents: [{ path: 'rules/a.yaml', text: 'x'.repeat(COMMIT_FILE_DIFF_MAX_BYTES + 1) }],
      }),
    ).toEqual({ ok: false, reason: 'invalid-paths' });
  });
});

describe('Ignore-file plumbing (S23)', () => {
  it('addIgnoreEntry appends the anchored entry and git starts ignoring the file', async () => {
    await initialCommit();
    await write('notes/scratch.yaml', 'kind: note\n');

    const before = (await listWorkingChanges(run, tmpDir)) ?? [];
    expect(before.find((row) => row.path === 'notes/scratch.yaml')).toMatchObject({ unversioned: true });

    const added = await addIgnoreEntry(tmpDir, 'notes/scratch.yaml', 'gitignore');
    expect(added).toEqual({ ok: true, added: true, entry: '/notes/scratch.yaml' });
    expect(await fs.readFile(path.join(tmpDir, '.gitignore'), 'utf-8')).toBe('/notes/scratch.yaml\n');

    // The row leaves the porcelain feed; with includeIgnored it comes
    // back flagged; the .gitignore itself now shows as a change row.
    const after = (await listWorkingChanges(run, tmpDir)) ?? [];
    expect(after.map((row) => row.path)).not.toContain('notes/scratch.yaml');
    expect(after.map((row) => row.path)).toContain('.gitignore');
    const withIgnored = (await listWorkingChanges(run, tmpDir, { includeIgnored: true })) ?? [];
    expect(withIgnored.find((row) => row.path === 'notes/scratch.yaml')).toMatchObject({ ignored: true });
  });

  it('addIgnoreEntry never duplicates an entry and preserves existing lines', async () => {
    await initialCommit();
    await write('.gitignore', 'secret.log');
    const first = await addIgnoreEntry(tmpDir, 'notes/scratch.yaml', 'gitignore');
    expect(first).toMatchObject({ ok: true, added: true });
    const second = await addIgnoreEntry(tmpDir, 'notes/scratch.yaml', 'gitignore');
    expect(second).toMatchObject({ ok: true, added: false });
    expect(await fs.readFile(path.join(tmpDir, '.gitignore'), 'utf-8')).toBe('secret.log\n/notes/scratch.yaml\n');
  });

  it('the exclude target writes .git/info/exclude and stays invisible to the changes feed', async () => {
    await initialCommit();
    await write('notes/local.yaml', 'kind: note\n');
    const added = await addIgnoreEntry(tmpDir, 'notes/local.yaml', 'exclude');
    expect(added).toEqual({ ok: true, added: true, entry: '/notes/local.yaml' });
    expect(await fs.readFile(path.join(tmpDir, '.git', 'info', 'exclude'), 'utf-8')).toContain('/notes/local.yaml\n');

    const after = (await listWorkingChanges(run, tmpDir)) ?? [];
    expect(after.map((row) => row.path)).not.toContain('notes/local.yaml');
    // Local-only: no working-tree file changed, so no new change rows.
    expect(after.map((row) => row.path)).not.toContain('.gitignore');
    const withIgnored = (await listWorkingChanges(run, tmpDir, { includeIgnored: true })) ?? [];
    expect(withIgnored.find((row) => row.path === 'notes/local.yaml')).toMatchObject({ ignored: true });
  });

  it('a clone with no info/exclude — git made without its templates — answers nothing to remove, and an entry makes the file', async () => {
    await initialCommit();
    await fs.rm(path.join(tmpDir, '.git', 'info'), { recursive: true, force: true });

    expect(await removeIgnoreEntry(tmpDir, 'notes/local.yaml', 'exclude')).toEqual({ ok: true, removed: false });
    expect(await addIgnoreEntry(tmpDir, 'notes/local.yaml', 'exclude')).toMatchObject({ ok: true, added: true });
    expect(await fs.readFile(path.join(tmpDir, '.git', 'info', 'exclude'), 'utf-8')).toBe('/notes/local.yaml\n');
  });

  describe('the root .gitignore is a regular file or nothing', () => {
    let outside: string;
    const ignoreFile = (): string => path.join(tmpDir, '.gitignore');

    beforeEach(async () => {
      outside = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-git-plumbing-outside-'));
    });

    afterEach(async () => {
      await fs.rm(outside, { recursive: true, force: true });
    });

    it('an entry added where a link stands goes to a file put in the link’s place: nothing is read or written through it', async () => {
      await initialCommit();
      const target = path.join(outside, 'ignore');
      await fs.writeFile(target, '/notes/scratch.yaml\n', 'utf-8');
      await fs.symlink(target, ignoreFile());

      // The link's target names the entry already; git reads none of it, and neither does the verb.
      expect(await addIgnoreEntry(tmpDir, 'notes/scratch.yaml', 'gitignore')).toEqual({
        ok: true,
        added: true,
        entry: '/notes/scratch.yaml',
      });
      expect((await fs.lstat(ignoreFile())).isFile()).toBe(true);
      expect(await fs.readFile(ignoreFile(), 'utf-8')).toBe('/notes/scratch.yaml\n');
      expect(await fs.readFile(target, 'utf-8')).toBe('/notes/scratch.yaml\n');
    });

    it('Stop Ignoring where a link stands removes nothing through it: the link and what it points to stand', async () => {
      await initialCommit();
      const target = path.join(outside, 'ignore');
      await fs.writeFile(target, '/notes/scratch.yaml\n', 'utf-8');
      await fs.symlink(target, ignoreFile());

      expect(await removeIgnoreEntry(tmpDir, 'notes/scratch.yaml', 'gitignore')).toEqual({ ok: true, removed: false });
      expect((await fs.lstat(ignoreFile())).isSymbolicLink()).toBe(true);
      expect(await fs.readFile(target, 'utf-8')).toBe('/notes/scratch.yaml\n');
    });

    it('a directory at the name refuses both verbs with what stands there, and stands', async () => {
      await initialCommit();
      await fs.mkdir(ignoreFile());
      const refused = { ok: false, detail: '".gitignore" is not a file' };
      expect(await addIgnoreEntry(tmpDir, 'notes/scratch.yaml', 'gitignore')).toEqual(refused);
      expect(await removeIgnoreEntry(tmpDir, 'notes/scratch.yaml', 'gitignore')).toEqual(refused);
      expect(await fs.readdir(ignoreFile())).toEqual([]);
    });
  });
});

describe('Ignore provenance + removal (S23)', () => {
  it('checkIgnoreProvenance attributes root .gitignore, exclude, and nested sources with the removable gate', async () => {
    await initialCommit();
    await write('.gitignore', '/notes/exact.yaml\n*.log\n');
    await write('notes/exact.yaml', 'kind: note\n');
    await write('notes/run.log', 'log\n');
    await write('deep/.gitignore', 'inner.yaml\n');
    await write('deep/inner.yaml', 'kind: note\n');
    await addIgnoreEntry(tmpDir, 'local.yaml', 'exclude');
    await write('local.yaml', 'kind: note\n');

    const provenance = await checkIgnoreProvenance(run, tmpDir, [
      'notes/exact.yaml',
      'notes/run.log',
      'deep/inner.yaml',
      'local.yaml',
      'not-ignored.yaml',
    ]);
    expect(provenance.get('notes/exact.yaml')).toMatchObject({
      kind: 'gitignore',
      pattern: '/notes/exact.yaml',
      removable: true,
    });
    // A glob match is never removable — deleting it would un-ignore other files.
    expect(provenance.get('notes/run.log')).toMatchObject({ kind: 'gitignore', pattern: '*.log', removable: false });
    expect(provenance.get('deep/inner.yaml')).toMatchObject({ kind: 'nested', removable: false });
    expect(provenance.get('deep/inner.yaml')?.source).toBe('deep/.gitignore');
    expect(provenance.get('local.yaml')).toMatchObject({ kind: 'exclude', removable: true });
    expect(provenance.has('not-ignored.yaml')).toBe(false);
  });

  it('removeIgnoreEntry deletes only the exact entry and round-trips with addIgnoreEntry', async () => {
    await initialCommit();
    await write('.gitignore', '# comment\n*.log\n');
    await write('notes/scratch.yaml', 'kind: note\n');
    await addIgnoreEntry(tmpDir, 'notes/scratch.yaml', 'gitignore');

    const removed = await removeIgnoreEntry(tmpDir, 'notes/scratch.yaml', 'gitignore');
    expect(removed).toEqual({ ok: true, removed: true });
    expect(await fs.readFile(path.join(tmpDir, '.gitignore'), 'utf-8')).toBe('# comment\n*.log\n');
    const again = await removeIgnoreEntry(tmpDir, 'notes/scratch.yaml', 'gitignore');
    expect(again).toEqual({ ok: true, removed: false });

    // The file is visible to porcelain again.
    const rows = (await listWorkingChanges(run, tmpDir)) ?? [];
    expect(rows.find((row) => row.path === 'notes/scratch.yaml')).toMatchObject({ unversioned: true });
    // A missing target file answers removed: false, never an error.
    expect(await removeIgnoreEntry(tmpDir, 'anything.yaml', 'exclude')).toEqual({ ok: true, removed: false });
  });
});

describe('Gitfile layouts (S25 D): linked worktrees and submodule checkouts', () => {
  let main: string;

  const at = (dir: string, ...args: string[]) => run([...repoArgs(dir), ...args], { cwd: dir, env: IDENTITY_ENV });

  const writeIn = async (dir: string, rel: string, content: string): Promise<void> => {
    const target = path.join(dir, rel);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, 'utf-8');
  };

  const commitIn = async (dir: string, message: string): Promise<string> => {
    const result = await commitWorkspaceTree({ run, rootDir: dir, message, identityEnv: IDENTITY_ENV });
    if (!result.ok || !result.committed) throw new Error(`commit failed in ${dir}`);
    return result.sha;
  };

  const same = async (a: string, b: string): Promise<void> => {
    expect(await fs.realpath(a)).toBe(await fs.realpath(b));
  };

  beforeEach(async () => {
    main = path.join(tmpDir, 'main');
    await fs.mkdir(main, { recursive: true });
    await ensureWorkspaceRepo(run, main);
    await at(main, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    await writeIn(main, 'workspace.yaml', 'schemaVersion: 5\nuid: wsaaaaaa\nname: Probe\n');
    await commitIn(main, 'Initial tree');
  });

  it('parseGitfile mirrors read_gitfile: relative against the holder, absolute verbatim, non-gitfile null', () => {
    expect(parseGitfile('gitdir: ../main/.git/worktrees/wt\n', '/repos/wt')).toBe('/repos/main/.git/worktrees/wt');
    expect(parseGitfile('gitdir: /abs/.git/modules/lib', '/repos/main/lib')).toBe('/abs/.git/modules/lib');
    expect(parseGitfile('ref: refs/heads/main\n', '/repos/wt')).toBeNull();
    expect(parseGitfile('', '/repos/wt')).toBeNull();
  });

  it('a plain clone resolves to its own .git for both directories; a folder with no repo resolves to the would-be one', async () => {
    const dirs = await resolveGitDirs(main);
    await same(dirs.gitDir, path.join(main, '.git'));
    await same(dirs.commonDir, path.join(main, '.git'));
    const bare = path.join(tmpDir, 'nothing');
    await fs.mkdir(bare);
    expect(await resolveGitDirs(bare)).toEqual({ gitDir: path.join(bare, '.git'), commonDir: path.join(bare, '.git') });
  });

  it('a linked worktree: the index lock is its own — held there it refuses the commit, the main tree still commits', async () => {
    const wt = path.join(tmpDir, 'wt');
    expect((await at(main, 'worktree', 'add', '--quiet', wt, '-b', 'wt-branch')).code).toBe(0);
    const busy = await heldElsewhere(wt);
    expect(busy.lock).toContain(path.join('.git', 'worktrees'));

    await writeIn(wt, 'rules/block-r0000001/rule.yaml', 'schemaVersion: 5\nuid: r0000001\n');
    const refused = await commitWorkspaceTree({ run, rootDir: wt, message: 'In worktree', identityEnv: IDENTITY_ENV });
    expect(refused).toMatchObject({ ok: false, reason: 'index-locked' });

    await writeIn(main, 'rules/block-r0000002/rule.yaml', 'schemaVersion: 5\nuid: r0000002\n');
    await commitIn(main, 'In main');
    await busy.end();
    await commitIn(wt, 'In worktree');
    expect(await countDirtyFiles(run, wt)).toBe(0);
  });

  it('a linked worktree: markers and HEAD in the per-worktree dir, the exclude file in the main .git, commits land', async () => {
    const wt = path.join(tmpDir, 'wt');
    const added = await at(main, 'worktree', 'add', '--quiet', wt, '-b', 'wt-branch');
    expect(added.code).toBe(0);
    expect((await fs.stat(path.join(wt, '.git'))).isFile()).toBe(true);
    expect(await isWorkspaceRepo(run, wt)).toBe(true);

    const dirs = await resolveGitDirs(wt);
    const gitPath = async (name: string): Promise<string> =>
      (await at(wt, 'rev-parse', '--git-path', name)).stdout.trim();
    await same(dirs.gitDir, path.dirname(await gitPath('HEAD')));
    await same(dirs.commonDir, path.join(main, '.git'));
    await same(path.join(dirs.commonDir, 'info', 'exclude'), await gitPath('info/exclude'));

    // The §3.3 hold reads the per-worktree marker, never `<wt>/.git/<marker>`.
    expect(await gitOperationInProgress(wt)).toBeNull();
    await fs.writeFile(path.join(dirs.gitDir, 'MERGE_HEAD'), 'deadbeef\n', 'utf-8');
    expect(await gitOperationInProgress(wt)).toBe('MERGE_HEAD');
    expect(await gitOperationInProgress(main)).toBeNull();
    await fs.rm(path.join(dirs.gitDir, 'MERGE_HEAD'));

    // The local-only ignore target is the COMMON exclude file, and
    // provenance attributes it as such.
    await writeIn(wt, 'notes/local.yaml', 'kind: note\n');
    expect(await addIgnoreEntry(wt, 'notes/local.yaml', 'exclude')).toEqual({
      ok: true,
      added: true,
      entry: '/notes/local.yaml',
    });
    expect(await fs.readFile(path.join(main, '.git', 'info', 'exclude'), 'utf-8')).toContain('/notes/local.yaml\n');
    const provenance = await checkIgnoreProvenance(run, wt, ['notes/local.yaml']);
    expect(provenance.get('notes/local.yaml')).toMatchObject({ kind: 'exclude', removable: true });

    // A temp-index commit inside the worktree rides the same path.
    await writeIn(wt, 'rules/wt-r0000009/rule.yaml', 'schemaVersion: 5\nuid: r0000009\n');
    const sha = await commitIn(wt, 'Worktree rule');
    expect((await at(wt, 'rev-parse', 'HEAD')).stdout.trim()).toBe(sha);
    expect(await countDirtyFiles(run, wt)).toBe(0);
  });

  it('a submodule checkout: the gitfile points into .git/modules and the probes follow it', async () => {
    const lib = path.join(tmpDir, 'lib');
    await fs.mkdir(lib, { recursive: true });
    await ensureWorkspaceRepo(run, lib);
    await at(lib, 'symbolic-ref', 'HEAD', 'refs/heads/main');
    await writeIn(lib, 'workspace.yaml', 'schemaVersion: 5\nuid: wsbbbbbb\nname: Lib\n');
    await commitIn(lib, 'Lib tree');
    const added = await run(
      [...repoArgs(main), '-c', 'protocol.file.allow=always', 'submodule', 'add', '--quiet', lib, 'lib'],
      { cwd: main, env: IDENTITY_ENV },
    );
    expect(added.code).toBe(0);

    const sub = path.join(main, 'lib');
    expect((await fs.stat(path.join(sub, '.git'))).isFile()).toBe(true);
    const dirs = await resolveGitDirs(sub);
    await same(dirs.gitDir, path.join(main, '.git', 'modules', 'lib'));
    await same(dirs.commonDir, dirs.gitDir);

    expect(await gitOperationInProgress(sub)).toBeNull();
    await fs.writeFile(path.join(dirs.gitDir, 'CHERRY_PICK_HEAD'), 'deadbeef\n', 'utf-8');
    expect(await gitOperationInProgress(sub)).toBe('CHERRY_PICK_HEAD');
    await fs.rm(path.join(dirs.gitDir, 'CHERRY_PICK_HEAD'));

    await writeIn(sub, 'local.yaml', 'kind: note\n');
    await addIgnoreEntry(sub, 'local.yaml', 'exclude');
    expect(await fs.readFile(path.join(dirs.gitDir, 'info', 'exclude'), 'utf-8')).toContain('/local.yaml\n');
    const provenance = await checkIgnoreProvenance(run, sub, ['local.yaml']);
    expect(provenance.get('local.yaml')).toMatchObject({ kind: 'exclude', removable: true });
  });
});

describe('Remote ops (S41): the Git Remotes dialog', () => {
  it('gates names and urls before any spawn', () => {
    expect(isSafeRemoteName('origin')).toBe(true);
    expect(isSafeRemoteName('up.stream_2-x')).toBe(true);
    expect(isSafeRemoteName('')).toBe(false);
    expect(isSafeRemoteName('-origin')).toBe(false);
    expect(isSafeRemoteName('a b')).toBe(false);
    expect(isSafeRemoteName('a..b')).toBe(false);
    expect(isSafeRemoteName('x.lock')).toBe(false);
    expect(isSafeRemoteName('a/b')).toBe(false);
    expect(isSafeRemoteUrl('https://openheaders.io/r.git')).toBe(true);
    expect(isSafeRemoteUrl('')).toBe(false);
    expect(isSafeRemoteUrl('--upload-pack=x')).toBe(false);
    expect(isSafeRemoteUrl('a\nb')).toBe(false);
  });

  it('lists, adds, renames, re-urls and removes remotes with typed refusals from the list', async () => {
    await initialCommit();
    expect(await listRemotes(run, tmpDir)).toEqual([]);

    expect(await addRemote(run, tmpDir, 'origin', 'https://openheaders.io/one.git', 'any')).toEqual({ ok: true });
    expect(await addRemote(run, tmpDir, 'origin', 'https://openheaders.io/two.git', 'any')).toEqual({
      ok: false,
      reason: 'exists',
    });
    expect(await addRemote(run, tmpDir, '-x', 'https://openheaders.io/two.git', 'any')).toEqual({
      ok: false,
      reason: 'invalid-name',
    });
    expect(await addRemote(run, tmpDir, 'evil', '--upload-pack=touch', 'any')).toEqual({
      ok: false,
      reason: 'invalid-url',
    });
    expect(await listRemotes(run, tmpDir)).toEqual([
      { name: 'origin', url: 'https://openheaders.io/one.git', pushUrl: null },
    ]);

    expect(await renameRemote(run, tmpDir, 'origin', 'upstream')).toEqual({ ok: true });
    expect(await renameRemote(run, tmpDir, 'origin', 'other')).toEqual({ ok: false, reason: 'unknown-remote' });
    expect(await addRemote(run, tmpDir, 'mirror', 'https://openheaders.io/mirror.git', 'any')).toEqual({ ok: true });
    expect(await renameRemote(run, tmpDir, 'mirror', 'upstream')).toEqual({ ok: false, reason: 'exists' });

    expect(await setRemoteUrl(run, tmpDir, 'upstream', 'https://openheaders.io/three.git', 'any')).toEqual({
      ok: true,
    });
    expect(await setRemoteUrl(run, tmpDir, 'nope', 'https://openheaders.io/three.git', 'any')).toEqual({
      ok: false,
      reason: 'unknown-remote',
    });
    await run(['-C', tmpDir, 'remote', 'set-url', '--push', 'upstream', 'https://openheaders.io/push.git'], {
      cwd: tmpDir,
    });
    expect(await listRemotes(run, tmpDir)).toEqual([
      { name: 'mirror', url: 'https://openheaders.io/mirror.git', pushUrl: null },
      { name: 'upstream', url: 'https://openheaders.io/three.git', pushUrl: 'https://openheaders.io/push.git' },
    ]);

    expect(await removeRemote(run, tmpDir, 'mirror')).toEqual({ ok: true });
    expect(await removeRemote(run, tmpDir, 'mirror')).toEqual({ ok: false, reason: 'unknown-remote' });
    expect((await listRemotes(run, tmpDir))?.map((remote) => remote.name)).toEqual(['upstream']);

    // Every change of a remote is in the audit stream; no listing of them is.
    expect(auditRows.filter((row) => row.command[0] === 'remote').map((row) => row.command[1])).toEqual([
      'add',
      'rename',
      'add',
      'set-url',
      'set-url',
      'remove',
    ]);
    expect(auditRows.some((row) => row.command[0] === 'config')).toBe(false);
  });

  it('checks that a repository answers at a url, in git’s own words when none does, and writes nothing', async () => {
    await initialCommit();
    const bare = path.join(tmpDir, 'answering.git');
    await run(['init', '--bare', bare], { cwd: tmpDir });

    expect(await checkRemoteUrl(run, tmpDir, bare, 'any')).toEqual({ ok: true });
    // A relative url is read against the work tree, as the remote's own would be.
    expect(await checkRemoteUrl(run, tmpDir, 'answering.git', 'any')).toEqual({ ok: true });

    const missing = await checkRemoteUrl(run, tmpDir, 'nothing-here.git', 'any');
    expect(missing).toMatchObject({ ok: false, reason: 'unreachable' });
    const words = missing.ok ? '' : (missing.detail ?? '');
    expect(words.split('\n')[0]).toBe("'nothing-here.git' does not appear to be a git repository");
    expect(words).not.toMatch(/fatal:|\n\n/);

    expect(await checkRemoteUrl(run, tmpDir, '--upload-pack=touch', 'any')).toEqual({
      ok: false,
      reason: 'invalid-url',
    });
    expect(await checkRemoteUrl(run, tmpDir, '', 'any')).toEqual({ ok: false, reason: 'invalid-url' });

    expect(await listRemotes(run, tmpDir)).toEqual([]);
  });

  it('refuses a url off the network ground on the check, the add and the set-url, with git never run', async () => {
    await initialCommit();
    const bare = path.join(tmpDir, 'answering.git');
    await run(['init', '--bare', bare], { cwd: tmpDir });
    expect(await addRemote(run, tmpDir, 'origin', 'https://openheaders.io/one.git', 'network')).toEqual({ ok: true });
    const rowsBefore = auditRows.length;

    const refused = { ok: false, reason: 'url-refused' };
    const offGround = [bare, 'answering.git', `file://${bare}`, 'ext::sh -c id', 'fd::3', 'ftp://openheaders.io/r.git'];
    for (const url of offGround) {
      expect(await checkRemoteUrl(run, tmpDir, url, 'network')).toEqual(refused);
      expect(await addRemote(run, tmpDir, 'mirror', url, 'network')).toEqual(refused);
      expect(await setRemoteUrl(run, tmpDir, 'origin', url, 'network')).toEqual(refused);
    }
    // The check of a folder that answers says nothing of it, and no remote was written or moved.
    expect(auditRows.length).toBe(rowsBefore);
    expect(await listRemotes(run, tmpDir)).toEqual([
      { name: 'origin', url: 'https://openheaders.io/one.git', pushUrl: null },
    ]);

    // A url that is an option stays the gate's own refusal on either ground.
    expect(await addRemote(run, tmpDir, 'evil', '--upload-pack=touch', 'network')).toEqual({
      ok: false,
      reason: 'invalid-url',
    });
    // A network address is written on the network ground, in both of ssh's forms.
    expect(await setRemoteUrl(run, tmpDir, 'origin', 'ssh://git@openheaders.io/two.git', 'network')).toEqual({
      ok: true,
    });
    expect(await addRemote(run, tmpDir, 'short', 'git@openheaders.io:team/three.git', 'network')).toEqual({ ok: true });
  });
});
