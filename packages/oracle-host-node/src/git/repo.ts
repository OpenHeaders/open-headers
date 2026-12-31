/**
 * Workspace repo plumbing — init/adopt, commit identity, temp-index
 * commits, and the porcelain dirty feed (the git-sync plan §3.3 bill of
 * rights + §10 Phase 3).
 *
 * Discipline this module owes the git user:
 *
 *   - engine commits are REAL `git commit`s through a temporary
 *     `GIT_INDEX_FILE` — repo-local hooks and commit signing run
 *     exactly as configured, and the user's own staging area is never
 *     read or written;
 *   - a failing hook blocks the commit and its output is surfaced;
 *     `--no-verify` is passed only when the caller's explicit setting
 *     says so;
 *   - no-op trees never produce empty commits;
 *   - identity resolution prefers the user's own `git config`
 *     (repo-local then global — real commits under their real
 *     identity, signing keys match); the synthetic identity fills only
 *     the holes, per-commit via GIT_AUTHOR / GIT_COMMITTER env pairs,
 *     and the engine NEVER writes git config (S5 §11.3 decision);
 *   - dirty state derives from `git status --porcelain -z`, never an
 *     app-side ledger.
 *
 * Every invocation addresses the repo explicitly (`--git-dir` +
 * `--work-tree`, §7) and rides the injected {@link GitRunner} seam.
 * The `.git` entry may be a gitfile (linked worktree, submodule, §3.4
 * layouts): git resolves it on the command path, and the module's own
 * filesystem probes resolve it through {@link resolveGitDirs}.
 */

import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { isNeverCommittedPath } from '@openheaders/core/workspace-tree';
import { resolveGitDirs } from './git-dir';
import type { GitExecResult, GitRunner } from './git-exec';
import type { IgnoreProvenance } from './ignore-ops';
import { type HeldIndexLock, lockRefusalReason, withIndexLock } from './index-lock';
import { NEVER_CLEANED_OPTIONS, namedPaths, WHOLE_TREE_PATHSPECS } from './never-committed';
import { repoArgs } from './repo-args';
import { atOrBeneath } from './tree-places';
import { readWorkingFile } from './working-file';

export { repoArgs };

/**
 * The paths of a NUL-separated listing (`-z`), the only form git
 * emits verbatim — a newline listing C-quotes any path with a byte
 * outside ASCII (`core.quotePath`), and a quoted path handed back to
 * git as a pathspec matches nothing.
 */
export function nulSeparatedPaths(stdout: string): string[] {
  return stdout.split('\0').filter((entry) => entry.length > 0);
}

export function failureDetail(result: GitExecResult): string {
  const parts = [result.stderr.trim(), result.stdout.trim()].filter((part) => part.length > 0);
  return parts.join('\n') || `git exited with code ${result.code}`;
}

/**
 * Bring the user's index to the HEAD a pass just moved, inside the held
 * lock, and publish it. `paths` null resyncs the whole index (nothing
 * of the user's is staged): the entries the move did not change keep
 * their stat data. Otherwise those paths alone are set to HEAD's and
 * every other entry stays as found. The refresh gives the changed
 * entries the stat data of their files — no read of ours writes it back
 * later (the runner opts every invocation out of the optional lock).
 */
async function resyncHeldIndex(
  run: GitRunner,
  rootDir: string,
  lock: HeldIndexLock,
  paths: readonly string[] | null,
): Promise<void> {
  if (paths !== null && paths.length === 0) return;
  const options = { cwd: rootDir, env: lock.env };
  const moved = await run(
    [
      ...repoArgs(rootDir),
      ...(paths === null ? ['read-tree', '--reset', 'HEAD'] : ['reset', '-q', 'HEAD', '--', ...paths]),
    ],
    options,
  );
  if (moved.code !== 0) return;
  await run([...repoArgs(rootDir), 'update-index', '-q', '--refresh'], options);
  await lock.publish();
}

// ── Repo presence + init/adopt ───────────────────────────────────────

export async function isWorkspaceRepo(run: GitRunner, rootDir: string): Promise<boolean> {
  const result = await run([...repoArgs(rootDir), 'rev-parse', '--git-dir'], { cwd: rootDir });
  return result.code === 0;
}

export type EnsureWorkspaceRepoResult =
  | { ok: true; initialized: boolean }
  | { ok: false; reason: 'init-failed'; detail: string };

/**
 * Make the bound folder a repo: adopt an existing `.git` untouched, or
 * `git init` a fresh one (bind has already authored `.gitignore` +
 * `.gitattributes`, so the first commit can never take secrets or
 * CRLF-mangled bytes).
 */
export async function ensureWorkspaceRepo(run: GitRunner, rootDir: string): Promise<EnsureWorkspaceRepoResult> {
  if (await isWorkspaceRepo(run, rootDir)) return { ok: true, initialized: false };
  const init = await run(['init', rootDir], { cwd: rootDir });
  if (init.code !== 0) return { ok: false, reason: 'init-failed', detail: failureDetail(init) };
  return { ok: true, initialized: true };
}

// ── Commit identity (§11.3: git config first, synthetic fallback) ────

export interface SyntheticCommitIdentity {
  /** Display name of the synthetic identity row (OS username). */
  name: string;
  /** Best-effort OS-derived email; null mints the noreply form. */
  email: string | null;
}

export interface ResolvedCommitIdentity {
  /**
   * Env entries for the commit invocation — empty when the user's own
   * git config fully resolves (git then stamps identity itself, and
   * repo-local overrides keep winning naturally).
   */
  env: Record<string, string>;
  /** True when any component fell back to the synthetic identity. */
  synthetic: boolean;
}

function syntheticEmail(identity: SyntheticCommitIdentity): string {
  if (identity.email !== null && identity.email.length > 0) return identity.email;
  const slug =
    identity.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'openheaders';
  return `${slug}@users.noreply.openheaders.com`;
}

async function configValue(run: GitRunner, rootDir: string, key: string): Promise<string | null> {
  const result = await run([...repoArgs(rootDir), 'config', '--get', key], { cwd: rootDir });
  const value = result.stdout.trim();
  return result.code === 0 && value.length > 0 ? value : null;
}

/**
 * Resolve what identity the next engine commit runs under. Only the
 * missing halves are supplied via env — a configured `user.name` with
 * no `user.email` keeps the user's name and fills only the email.
 */
export async function resolveCommitIdentity(
  run: GitRunner,
  rootDir: string,
  fallback: SyntheticCommitIdentity,
): Promise<ResolvedCommitIdentity> {
  const configuredName = await configValue(run, rootDir, 'user.name');
  const configuredEmail = await configValue(run, rootDir, 'user.email');
  const env: Record<string, string> = {};
  if (configuredName === null) {
    const name = fallback.name.length > 0 ? fallback.name : 'OpenHeaders';
    env.GIT_AUTHOR_NAME = name;
    env.GIT_COMMITTER_NAME = name;
  }
  if (configuredEmail === null) {
    const email = syntheticEmail(fallback);
    env.GIT_AUTHOR_EMAIL = email;
    env.GIT_COMMITTER_EMAIL = email;
  }
  return { env, synthetic: Object.keys(env).length > 0 };
}

/** One contributing user's git-author identity (§23.6 attribution). */
export interface CommitUserAttribution {
  name: string;
  email: string;
}

/**
 * §23.6 authorship for a commit carrying other users' work: a single
 * contributing user becomes the commit AUTHOR (the committer stays
 * whatever {@link resolveCommitIdentity} settled — the operator);
 * several contributors keep the operator author and ride as
 * `Co-Authored-By:` trailers, the same convention the merge path uses
 * for foreign commits. No contributors → the env and message pass
 * through untouched.
 */
export function withCommitAttribution(
  identityEnv: Record<string, string>,
  message: string,
  contributors: readonly CommitUserAttribution[],
): { env: Record<string, string>; message: string } {
  if (contributors.length === 0) return { env: identityEnv, message };
  if (contributors.length === 1) {
    const author = contributors[0];
    return {
      env: { ...identityEnv, GIT_AUTHOR_NAME: author.name, GIT_AUTHOR_EMAIL: author.email },
      message,
    };
  }
  const trailers: string[] = [];
  for (const contributor of contributors) {
    const line = `Co-Authored-By: ${contributor.name} <${contributor.email}>`;
    if (!trailers.includes(line)) trailers.push(line);
  }
  return { env: identityEnv, message: `${message}\n\n${trailers.join('\n')}` };
}

// ── Status feeds (§3.3: git itself is the ledger) ────────────────────

/**
 * True when the USER's real staging area holds anything — the
 * auto-commit pause condition (§3.3: someone mid-`git add -p` is never
 * swept). Uses the real index, unlike every commit path below.
 */
/**
 * True when the user's real index holds staged content — the cadence
 * stands down on it. An intent-to-add entry (`git add -N`, the Commit
 * window's Add to VCS) is not staged content: it marks a file as
 * tracked and leaves the bytes to the commit, so it reads clean here.
 */
export async function userIndexHasStagedChanges(run: GitRunner, rootDir: string): Promise<boolean> {
  const result = await run([...repoArgs(rootDir), 'diff', '--cached', '--quiet', '--ita-invisible-in-index'], {
    cwd: rootDir,
  });
  return result.code === 1;
}

export type IntentToAddResult = { ok: true } | { ok: false; detail: string };

/**
 * Track `paths` as intent-to-add in the user's real index (`git add
 * -N`): the rows leave Unversioned Files for Changes as added with no
 * content staged, the temp-index commit reads the bytes from the
 * working tree as for any tracked file, and the post-commit refresh
 * keeps the entry (it lists the index with intent-to-add entries
 * visible) until the file is committed. A file no commit holds
 * (`never-committed.ts`) named among them is not tracked this way.
 */
export async function intentToAddPaths(
  run: GitRunner,
  rootDir: string,
  paths: readonly string[],
): Promise<IntentToAddResult> {
  const named = namedPaths(paths);
  if (named.length === 0) return { ok: true };
  const result = await run([...repoArgs(rootDir), 'add', '-N', '--', ...named], { cwd: rootDir });
  if (result.code !== 0) return { ok: false, detail: failureDetail(result) };
  return { ok: true };
}

/** Count entries in `git status --porcelain -z` (rename records carry a second path token — skipped). */
export function parsePorcelainCount(stdout: string): number {
  const tokens = stdout.split('\0').filter((token) => token.length > 0);
  let count = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    count += 1;
    const x = token[0];
    const y = token[1];
    if (x === 'R' || x === 'C' || y === 'R' || y === 'C') i += 1;
  }
  return count;
}

/**
 * "N uncommitted" for the status feed — straight from porcelain. A file
 * no commit holds (`never-committed.ts`) is no uncommitted work where
 * the folder's `.gitignore` no longer ignores it: git is asked without
 * those, so a directory that holds nothing else is no row either. Nor is
 * what git reads at a place a commit leaves as HEAD has it
 * (`leftAsHead`, as `commitWorkspaceTree` takes it) and beneath one: the
 * link added and the documents gone there are work no commit of ours
 * records.
 */
export async function countDirtyFiles(
  run: GitRunner,
  rootDir: string,
  leftAsHead: readonly string[] = [],
): Promise<number | null> {
  const result = await run([...repoArgs(rootDir), 'status', '--porcelain', '-z', '--', ...WHOLE_TREE_PATHSPECS], {
    cwd: rootDir,
  });
  if (result.code !== 0) return null;
  if (leftAsHead.length === 0) return parsePorcelainCount(result.stdout);
  const places = new Set(leftAsHead);
  return parseWorkingChanges(result.stdout).filter((change) => !atOrBeneath(places, change.path)).length;
}

// ── Working changes (the Commit tool window's tree feed) ─────────────

/** One row of the Commit window's changes tree — a porcelain entry. */
export interface WorkingChange {
  /** Repo-relative path where the file lives now. */
  path: string;
  /**
   * Merged display letter (worktree side wins over index side):
   * `A`/`M`/`D`/`T`/`R`/`C` for tracked rows, the raw `?`/`!` for
   * unversioned/ignored ones (the flags below are the real signal).
   */
  status: string;
  /** Porcelain `??` — the Unversioned Files group. */
  unversioned: boolean;
  /** Porcelain `!!` — listed only when the caller asked for ignored files. */
  ignored: boolean;
  /** Rename/copy origin (the old path) when the index carries one. */
  renamedFrom?: string;
  /** Ignored rows only: which ignore source matched (annotated by the runtime, not porcelain). */
  ignoreSource?: IgnoreProvenance;
  /**
   * The working-tree entry is a symbolic link (an `lstat` per present
   * row — porcelain types only a tracked type change as `T`, so an
   * untracked or newly added link would otherwise read as a file).
   */
  symlink?: boolean;
}

/**
 * Parse `git status --porcelain -z` into display rows. Rename/copy
 * records carry the origin as a second NUL token. Rows sort by path so
 * repeated reads of an unchanged tree are byte-identical (the status
 * feed hashes frames).
 */
export function parseWorkingChanges(stdout: string): WorkingChange[] {
  const tokens = stdout.split('\0');
  const changes: WorkingChange[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.length < 4) continue;
    const x = token[0];
    const y = token[1];
    const filePath = token.slice(3);
    if (filePath.length === 0) continue;
    if (x === '?') {
      changes.push({ path: filePath, status: '?', unversioned: true, ignored: false });
      continue;
    }
    if (x === '!') {
      changes.push({ path: filePath, status: '!', unversioned: false, ignored: true });
      continue;
    }
    let renamedFrom: string | undefined;
    if (x === 'R' || x === 'C' || y === 'R' || y === 'C') {
      const origin = tokens[i + 1];
      if (origin !== undefined && origin.length > 0) renamedFrom = origin;
      i += 1;
    }
    const status = y !== ' ' ? y : x;
    changes.push({
      path: filePath,
      status,
      unversioned: false,
      ignored: false,
      ...(renamedFrom !== undefined ? { renamedFrom } : {}),
    });
  }
  return changes.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * Git's rows of the working tree, file by file; null when porcelain
 * fails. `--untracked-files=all` expands untracked directories into
 * their individual files (the tree shows files, not `rules/`).
 */
async function readWorkingChanges(
  run: GitRunner,
  rootDir: string,
  includeIgnored: boolean,
): Promise<WorkingChange[] | null> {
  const result = await run(
    [
      ...repoArgs(rootDir),
      'status',
      '--porcelain',
      '-z',
      '--untracked-files=all',
      ...(includeIgnored ? ['--ignored'] : []),
    ],
    { cwd: rootDir },
  );
  if (result.code !== 0) return null;
  return parseWorkingChanges(result.stdout);
}

/** The Commit window's changes rows, each link among them flagged; null when porcelain fails. */
export async function listWorkingChanges(
  run: GitRunner,
  rootDir: string,
  options?: { includeIgnored?: boolean },
): Promise<WorkingChange[] | null> {
  const changes = await readWorkingChanges(run, rootDir, options?.includeIgnored === true);
  return changes === null ? null : markSymlinks(rootDir, changes);
}

/**
 * Of git's rows, the ones the Commit window lists: what a commit of the
 * working tree can record, and an ignored row where those were asked
 * for. A file no commit holds (`never-committed.ts`) that git lists
 * because the folder's `.gitignore` no longer ignores it is no row — the
 * window offers nothing no pass records. Nor is what git reads at a
 * place a commit leaves as HEAD has it (`leftAsHead`, as
 * `commitWorkspaceTree` takes it) and beneath one.
 */
export function listedChanges(changes: readonly WorkingChange[], leftAsHead: readonly string[]): WorkingChange[] {
  const places = new Set(leftAsHead);
  return changes.filter(
    (change) => change.ignored || (!isNeverCommittedPath(change.path) && !atOrBeneath(places, change.path)),
  );
}

/**
 * The rows the Commit window lists, as one stamp — the status frame's
 * fact that they changed where their count did not: one file put back
 * and another edited, a file added to a folder the count reads as one
 * untracked row. A hash and not the rows, as for the refs. A row is what
 * it shows — its letter, its path, where it was renamed from — so an
 * edit of a file already changed moves nothing. The ignored rows are not
 * in it. Null when the status cannot be read.
 */
export async function workingChangesStamp(
  run: GitRunner,
  rootDir: string,
  leftAsHead: readonly string[] = [],
): Promise<string | null> {
  const changes = await readWorkingChanges(run, rootDir, false);
  if (changes === null) return null;
  const hash = createHash('sha256');
  for (const change of listedChanges(changes, leftAsHead)) {
    hash.update(`${change.status}\0${change.path}\0${change.renamedFrom ?? ''}\0`, 'utf-8');
  }
  return hash.digest('hex');
}

/**
 * Flag the rows whose working-tree entry is a symbolic link. Deleted
 * rows have no entry; an unreadable entry stays unflagged.
 */
async function markSymlinks(rootDir: string, changes: WorkingChange[]): Promise<WorkingChange[]> {
  await Promise.all(
    changes.map(async (change) => {
      if (change.status === 'D') return;
      try {
        const stat = await fs.lstat(path.join(rootDir, change.path));
        if (stat.isSymbolicLink()) change.symlink = true;
      } catch {
        // The entry vanished between the status read and the probe — a plain row.
      }
    }),
  );
  return changes;
}

/** Parent shas of a commit (`rev-list --parents -n 1`); null when the ref is unknown. */
export async function commitParents(run: GitRunner, rootDir: string, ref: string): Promise<string[] | null> {
  const result = await run([...repoArgs(rootDir), 'rev-list', '--parents', '-n', '1', ref, '--'], { cwd: rootDir });
  if (result.code !== 0) return null;
  const shas = result.stdout
    .trim()
    .split(/\s+/)
    .filter((sha) => sha.length > 0);
  if (shas.length === 0) return null;
  return shas.slice(1);
}

// ── In-progress-op detection (§3.3: mid-op trees are never ingested) ─

/**
 * Markers of a git operation the user is mid-way through. While any of
 * these exists, watcher sweeps and pull passes hold reconcile — a
 * mid-rebase tree with conflict markers must never enter the engine.
 * `REVERT_HEAD` is a stopped revert; the `sequencer` directory is a
 * multi-commit cherry-pick or revert between its steps (present after
 * a resolved step is committed by hand, when the per-step `*_HEAD`
 * file is already gone and the remaining todo is still queued).
 */
const IN_PROGRESS_MARKERS = [
  'rebase-merge',
  'rebase-apply',
  'MERGE_HEAD',
  'CHERRY_PICK_HEAD',
  'REVERT_HEAD',
  'sequencer',
  'BISECT_LOG',
] as const;

/**
 * The first in-progress marker present in the per-working-tree git
 * directory (resolved through the gitfile of a worktree or submodule
 * checkout), or null when the repo is at rest.
 */
export async function gitOperationInProgress(rootDir: string): Promise<string | null> {
  const { gitDir } = await resolveGitDirs(rootDir);
  for (const marker of IN_PROGRESS_MARKERS) {
    try {
      await fs.access(path.join(gitDir, marker));
      return marker;
    } catch {
      // marker absent — keep probing
    }
  }
  return null;
}

// ── Remote feeds (Phase 4: fetch always non-mutating, §3.2) ──────────

export interface UpstreamState {
  /** Remote-tracking ref name, e.g. `origin/main`. */
  upstream: string;
  /** Resolved sha of the remote-tracking ref. */
  sha: string;
  /** Local commits the upstream lacks. */
  ahead: number;
  /** Upstream commits the local branch lacks. */
  behind: number;
}

/**
 * The current branch's upstream + ahead/behind counts — pure local
 * reads against the remote-tracking ref (no network). Null when no
 * upstream is configured (or HEAD is unborn/detached).
 */
export async function resolveUpstream(run: GitRunner, rootDir: string): Promise<UpstreamState | null> {
  const name = await run([...repoArgs(rootDir), 'rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'], {
    cwd: rootDir,
  });
  const upstream = name.stdout.trim();
  if (name.code !== 0 || upstream.length === 0) return null;
  const sha = await run([...repoArgs(rootDir), 'rev-parse', '@{u}'], { cwd: rootDir });
  if (sha.code !== 0) return null;
  const counts = await run([...repoArgs(rootDir), 'rev-list', '--left-right', '--count', 'HEAD...@{u}'], {
    cwd: rootDir,
  });
  if (counts.code !== 0) return null;
  const match = counts.stdout.trim().match(/^(\d+)\s+(\d+)$/);
  if (!match) return null;
  return { upstream, sha: sha.stdout.trim(), ahead: Number(match[1]), behind: Number(match[2]) };
}

export type FetchWorkspaceRemoteResult = { ok: true } | { ok: false; detail: string };

/**
 * `git fetch` against the branch's default remote. Non-mutating for
 * the working tree/engine; `GIT_TERMINAL_PROMPT=0` turns would-be
 * credential prompts into fast failures the caller surfaces.
 */
export async function fetchWorkspaceRemote(run: GitRunner, rootDir: string): Promise<FetchWorkspaceRemoteResult> {
  const result = await run([...repoArgs(rootDir), 'fetch', '--quiet'], { cwd: rootDir, timeoutMs: 120_000 });
  if (result.code !== 0) return { ok: false, detail: failureDetail(result) };
  return { ok: true };
}

/**
 * Whether the clone's history is truncated (`clone --depth`, §3.4).
 * A shallow repo answers a null merge base for any commit behind its
 * boundary, so the integration passes read this to name the cause.
 */
export async function isShallowRepository(run: GitRunner, rootDir: string): Promise<boolean> {
  const result = await run([...repoArgs(rootDir), 'rev-parse', '--is-shallow-repository'], { cwd: rootDir });
  return result.code === 0 && result.stdout.trim() === 'true';
}

/** Merge base of two refs; null when the histories are unrelated (or the base is behind a shallow boundary). */
export async function mergeBaseOf(run: GitRunner, rootDir: string, a: string, b: string): Promise<string | null> {
  const result = await run([...repoArgs(rootDir), 'merge-base', a, b], { cwd: rootDir });
  const sha = result.stdout.trim();
  return result.code === 0 && sha.length > 0 ? sha : null;
}

export interface ForeignTreeDiff {
  /** Paths added or modified on the foreign side relative to the base. */
  changed: Set<string>;
  /** Paths the foreign side deleted relative to the base. */
  removed: Set<string>;
}

/**
 * The foreign side's file-level delta against the merge base — the
 * changed/removed classification `synthesizeWorkspaceTreeDelta` runs
 * on (three-way discipline: only what the FOREIGN history touched is
 * tree-authored; everything else stays engine-owned). A null base
 * (unrelated histories / first pull) classifies every foreign file as
 * changed and nothing as removed.
 */
export async function diffForeignPaths(
  run: GitRunner,
  rootDir: string,
  baseRef: string | null,
  foreignRef: string,
): Promise<ForeignTreeDiff | null> {
  const changed = new Set<string>();
  const removed = new Set<string>();
  if (baseRef === null) {
    const listing = await run([...repoArgs(rootDir), 'ls-tree', '-r', '-z', '--name-only', foreignRef], {
      cwd: rootDir,
    });
    if (listing.code !== 0) return null;
    for (const entry of listing.stdout.split('\0')) {
      if (entry.length > 0) changed.add(entry);
    }
    return { changed, removed };
  }
  const diff = await run(
    [...repoArgs(rootDir), 'diff-tree', '-r', '-z', '--no-renames', '--name-status', baseRef, foreignRef],
    { cwd: rootDir },
  );
  if (diff.code !== 0) return null;
  const tokens = diff.stdout.split('\0');
  for (let i = 0; i + 1 < tokens.length; i += 2) {
    const status = tokens[i];
    const filePath = tokens[i + 1];
    if (status.length === 0 || filePath.length === 0) continue;
    if (status[0] === 'D') removed.add(filePath);
    else changed.add(filePath);
  }
  return { changed, removed };
}

/**
 * Unique `Name <email>` authors of the foreign-only commits — the
 * `Co-Authored-By:` trailer feed for the merge commit (§23.6/§23.7).
 */
export async function listForeignAuthors(
  run: GitRunner,
  rootDir: string,
  localRef: string,
  foreignRef: string,
): Promise<string[]> {
  const log = await run([...repoArgs(rootDir), 'log', '--format=%an <%ae>', `${localRef}..${foreignRef}`], {
    cwd: rootDir,
  });
  if (log.code !== 0) return [];
  const seen = new Set<string>();
  const authors: string[] = [];
  for (const line of log.stdout.split('\n')) {
    const author = line.trim();
    if (author.length === 0 || seen.has(author)) continue;
    seen.add(author);
    authors.push(author);
  }
  return authors;
}

export type FastForwardResult =
  | { ok: true }
  | { ok: false; reason: 'index-locked' | 'ref-update-failed'; detail: string };

/**
 * Move the current branch to `foreignSha` — the pull leg for a local
 * branch that has NOT diverged (plain `git pull` semantics: no merge
 * bubble), and the deliberate ref move of a §16 trichotomy resolution
 * (there the target is the rewritten remote head, ancestry or not —
 * the user chose it in the dialog). CAS on the old HEAD so a
 * concurrent move fails loudly instead of clobbering; afterwards the
 * REAL index is resynced to the new HEAD with the same §3.3
 * discipline as the temp-index commit — paths the user had staged
 * stay exactly as found. The index's lock is taken before the ref
 * moves (`indexLock`: the one the caller's pass holds), so a busy
 * index refuses with the branch where it was.
 */
export async function fastForwardWorkspaceBranch(
  run: GitRunner,
  rootDir: string,
  foreignSha: string,
  indexLock?: HeldIndexLock,
): Promise<FastForwardResult> {
  return withIndexLock<FastForwardResult>(
    run,
    rootDir,
    (refusal) => ({
      ok: false,
      reason: refusal.reason === 'index-locked' ? 'index-locked' : 'ref-update-failed',
      detail: refusal.detail,
    }),
    (lock) => fastForwardHoldingIndex(run, rootDir, foreignSha, lock),
    indexLock,
  );
}

async function fastForwardHoldingIndex(
  run: GitRunner,
  rootDir: string,
  foreignSha: string,
  lock: HeldIndexLock,
): Promise<FastForwardResult> {
  const head = await run([...repoArgs(rootDir), 'rev-parse', '--verify', '--quiet', 'HEAD'], { cwd: rootDir });
  if (head.code !== 0) return { ok: false, reason: 'ref-update-failed', detail: 'no local HEAD to fast-forward' };
  const oldHead = head.stdout.trim();

  const stagedProbe = await run(
    [...repoArgs(rootDir), 'diff', '--cached', '--name-only', '-z', '--ita-visible-in-index'],
    { cwd: rootDir },
  );
  const userStagedPaths = new Set(nulSeparatedPaths(stagedProbe.stdout));

  const moved = await run([...repoArgs(rootDir), 'update-ref', 'HEAD', foreignSha, oldHead], { cwd: rootDir });
  if (moved.code !== 0) return { ok: false, reason: 'ref-update-failed', detail: failureDetail(moved) };

  if (userStagedPaths.size === 0) {
    await resyncHeldIndex(run, rootDir, lock, null);
  } else {
    const changed = await run(
      [...repoArgs(rootDir), 'diff-tree', '--no-commit-id', '--name-only', '-r', '-z', oldHead, foreignSha],
      { cwd: rootDir },
    );
    await resyncHeldIndex(
      run,
      rootDir,
      lock,
      nulSeparatedPaths(changed.stdout).filter((entry) => !userStagedPaths.has(entry)),
    );
  }
  return { ok: true };
}

// ── Push + force-push safety (Phase 5: G5/G6/G11, §16 / §8.2) ────────

/** True when `ancestor` is reachable from `descendant` (`merge-base --is-ancestor`); unknown objects read as false. */
export async function isAncestorOf(
  run: GitRunner,
  rootDir: string,
  ancestor: string,
  descendant: string,
): Promise<boolean> {
  const result = await run([...repoArgs(rootDir), 'merge-base', '--is-ancestor', ancestor, descendant], {
    cwd: rootDir,
  });
  return result.code === 0;
}

/** The current HEAD sha; null on an unborn branch. */
export async function localHeadSha(run: GitRunner, rootDir: string): Promise<string | null> {
  const result = await run([...repoArgs(rootDir), 'rev-parse', '--verify', '--quiet', 'HEAD'], { cwd: rootDir });
  const sha = result.stdout.trim();
  return result.code === 0 && sha.length > 0 ? sha : null;
}

/** All `.yaml` paths in a commit's tree — the removal side of a full-tree convergence. */
export async function listTreeYamlPaths(run: GitRunner, rootDir: string, ref: string): Promise<string[] | null> {
  const listing = await run([...repoArgs(rootDir), 'ls-tree', '-r', '-z', '--name-only', ref], { cwd: rootDir });
  if (listing.code !== 0) return null;
  return listing.stdout.split('\0').filter((entry) => entry.length > 0 && entry.endsWith('.yaml'));
}

export type PushWorkspaceBranchResult =
  | { ok: true; pushed: boolean; remoteSha: string }
  | { ok: false; reason: 'no-upstream' | 'rejected' | 'no-permission' | 'push-failed'; detail: string };

/**
 * Classify a failed push honestly (§8.2): a non-fast-forward rejection
 * gets the pull-first nudge; a permission/auth refusal gets the
 * read-only-remote affordance; everything else surfaces as-is.
 */
function classifyPushFailure(result: GitExecResult): 'rejected' | 'no-permission' | 'push-failed' {
  const text = `${result.stderr}\n${result.stdout}`;
  if (/non-fast-forward|fetch first|\[rejected\]/i.test(text)) return 'rejected';
  if (/denied|read.?only|not authorized|authenticat|authoriz|protected|declined|remote rejected|\b40[13]\b/i.test(text))
    return 'no-permission';
  return 'push-failed';
}

/**
 * Push the current branch to its upstream — the explicit Push gesture
 * (§3.2: push is a deliberate act; the runtime's auto-push toggle is
 * the only automation). With no upstream but exactly ONE remote, the
 * first push establishes tracking (`push -u <remote> HEAD`); with no
 * remote at all it refuses. Nothing to push is a clean no-op that
 * never touches the network.
 */
export async function pushWorkspaceBranch(run: GitRunner, rootDir: string): Promise<PushWorkspaceBranchResult> {
  const upstream = await resolveUpstream(run, rootDir);
  const head = await localHeadSha(run, rootDir);
  if (head === null) return { ok: false, reason: 'push-failed', detail: 'no local HEAD to push' };
  if (upstream !== null) {
    if (upstream.ahead === 0) return { ok: true, pushed: false, remoteSha: upstream.sha };
    const result = await run([...repoArgs(rootDir), 'push', '--quiet'], { cwd: rootDir, timeoutMs: 120_000 });
    if (result.code !== 0) return { ok: false, reason: classifyPushFailure(result), detail: failureDetail(result) };
    return { ok: true, pushed: true, remoteSha: head };
  }
  const remotes = await run([...repoArgs(rootDir), 'remote'], { cwd: rootDir });
  const names = remotes.stdout.split('\n').filter((line) => line.trim().length > 0);
  if (remotes.code !== 0 || names.length !== 1) {
    return { ok: false, reason: 'no-upstream', detail: 'no upstream configured' };
  }
  const result = await run([...repoArgs(rootDir), 'push', '--quiet', '-u', names[0].trim(), 'HEAD'], {
    cwd: rootDir,
    timeoutMs: 120_000,
  });
  if (result.code !== 0) return { ok: false, reason: classifyPushFailure(result), detail: failureDetail(result) };
  return { ok: true, pushed: true, remoteSha: head };
}

export type PushRemoteResult = { ok: true; remote: string } | { ok: false; reason: 'no-remote' | 'several-remotes' };

/**
 * The remote a push that names no branch of the remote's goes to: the
 * current branch's upstream's, else the only remote the repo has.
 */
export async function resolvePushRemote(run: GitRunner, rootDir: string): Promise<PushRemoteResult> {
  const upstream = await resolveUpstream(run, rootDir);
  if (upstream !== null) return { ok: true, remote: upstream.upstream.split('/')[0] };
  const remotes = await run([...repoArgs(rootDir), 'remote'], { cwd: rootDir });
  const names = remotes.stdout.split('\n').filter((line) => line.trim().length > 0);
  if (remotes.code !== 0 || names.length === 0) return { ok: false, reason: 'no-remote' };
  if (names.length > 1) return { ok: false, reason: 'several-remotes' };
  return { ok: true, remote: names[0].trim() };
}

/**
 * Publish local HEAD as a NEW branch on the upstream's remote — the
 * §8.2 read-only-remote affordance (a write-protected base branch can
 * still receive the work as a merge request from the user's git host).
 */
export async function pushHeadToNewBranch(
  run: GitRunner,
  rootDir: string,
  branch: string,
): Promise<PushWorkspaceBranchResult> {
  const valid = await run(['check-ref-format', '--branch', branch], { cwd: rootDir });
  if (valid.code !== 0) return { ok: false, reason: 'push-failed', detail: `invalid branch name: ${branch}` };
  const head = await localHeadSha(run, rootDir);
  if (head === null) return { ok: false, reason: 'push-failed', detail: 'no local HEAD to push' };
  const target = await resolvePushRemote(run, rootDir);
  if (!target.ok) return { ok: false, reason: 'no-upstream', detail: 'no remote configured' };
  const result = await run([...repoArgs(rootDir), 'push', '--quiet', target.remote, `HEAD:refs/heads/${branch}`], {
    cwd: rootDir,
    timeoutMs: 120_000,
  });
  if (result.code !== 0) return { ok: false, reason: classifyPushFailure(result), detail: failureDetail(result) };
  return { ok: true, pushed: true, remoteSha: head };
}

export type CreateRescueBranchResult = { ok: true } | { ok: false; detail: string };

/**
 * Preserve `sha` on a NEW local branch (§16's "Preserve on
 * `oh-rescue-<ts>`") — `update-ref` with a must-not-exist guard, so a
 * rescue is only ever a new ref, never a history edit.
 */
export async function createRescueBranch(
  run: GitRunner,
  rootDir: string,
  branch: string,
  sha: string,
): Promise<CreateRescueBranchResult> {
  const result = await run([...repoArgs(rootDir), 'update-ref', `refs/heads/${branch}`, sha, ''], { cwd: rootDir });
  if (result.code !== 0) return { ok: false, detail: failureDetail(result) };
  return { ok: true };
}

// ── Branches (Phase 6: G3/G4, §6) ────────────────────────────────────

/**
 * The branch HEAD points at (`symbolic-ref`, so an unborn branch still
 * answers); null on a detached HEAD.
 */
export async function currentBranch(run: GitRunner, rootDir: string): Promise<string | null> {
  const result = await run([...repoArgs(rootDir), 'symbolic-ref', '--short', '-q', 'HEAD'], { cwd: rootDir });
  const name = result.stdout.trim();
  return result.code === 0 && name.length > 0 ? name : null;
}

/** Local branch names, sorted — rescue/fork branches appear here naturally. */
export async function listLocalBranches(run: GitRunner, rootDir: string): Promise<string[]> {
  const result = await run(
    [...repoArgs(rootDir), 'for-each-ref', '--format=%(refname:short)', '--sort=refname', 'refs/heads'],
    { cwd: rootDir },
  );
  if (result.code !== 0) return [];
  return result.stdout.split('\n').filter((line) => line.trim().length > 0);
}

/**
 * Whether the repo holds a local branch of exactly this name — asked of
 * the ref itself, so a revision expression that resolves through a
 * branch (`main~1`) is not one, and a branch that shares its name with a
 * tag still is (its short name would read `heads/<name>`).
 */
export async function hasLocalBranch(run: GitRunner, rootDir: string, branch: string): Promise<boolean> {
  const result = await run([...repoArgs(rootDir), 'show-ref', '--verify', '--quiet', `refs/heads/${branch}`], {
    cwd: rootDir,
  });
  return result.code === 0;
}

/** Tag names (`refs/tags`), sorted — the status frame's tag fact, so a minted tag moves the frame. */
export async function listTags(run: GitRunner, rootDir: string): Promise<string[]> {
  const result = await run(
    [...repoArgs(rootDir), 'for-each-ref', '--format=%(refname:short)', '--sort=refname', 'refs/tags'],
    { cwd: rootDir },
  );
  if (result.code !== 0) return [];
  return result.stdout.split('\n').filter((line) => line.trim().length > 0);
}

/**
 * Where every branch, remote branch and tag points, as one stamp — the
 * status frame's fact that a ref moved, whichever it is: a remote
 * branch, or a branch moved with its name where it was, changes no name
 * the frame lists. A hash and not the list, since a clone can hold
 * thousands of remote refs. Null when the refs cannot be read.
 */
export async function refsStamp(run: GitRunner, rootDir: string): Promise<string | null> {
  const result = await run(
    [
      ...repoArgs(rootDir),
      'for-each-ref',
      '--format=%(objectname) %(refname)',
      'refs/heads',
      'refs/remotes',
      'refs/tags',
    ],
    { cwd: rootDir },
  );
  if (result.code !== 0) return null;
  return createHash('sha256').update(result.stdout, 'utf-8').digest('hex');
}

/** Resolve any ref (branch, remote-tracking, sha) to its commit sha; null when unknown. */
export async function resolveRefSha(run: GitRunner, rootDir: string, ref: string): Promise<string | null> {
  const result = await run([...repoArgs(rootDir), 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`], {
    cwd: rootDir,
  });
  const sha = result.stdout.trim();
  return result.code === 0 && sha.length > 0 ? sha : null;
}

export interface LeftRightCounts {
  /** Commits `localRef` has that `foreignRef` lacks. */
  ahead: number;
  /** Commits `foreignRef` has that `localRef` lacks. */
  behind: number;
}

/**
 * Ahead/behind between two arbitrary refs — the branch-merge analogue
 * of {@link resolveUpstream}'s upstream counts.
 */
export async function countLeftRight(
  run: GitRunner,
  rootDir: string,
  localRef: string,
  foreignRef: string,
): Promise<LeftRightCounts | null> {
  const result = await run(
    [...repoArgs(rootDir), 'rev-list', '--left-right', '--count', `${localRef}...${foreignRef}`],
    { cwd: rootDir },
  );
  if (result.code !== 0) return null;
  const match = result.stdout.trim().match(/^(\d+)\s+(\d+)$/);
  if (!match) return null;
  return { ahead: Number(match[1]), behind: Number(match[2]) };
}

export type BranchOpResult = { ok: true } | { ok: false; detail: string };

/**
 * Create a branch at HEAD and switch to it (`checkout -b`) — the
 * create gesture. A dirty tree rides along untouched, exactly like the
 * terminal gesture, so no uncommitted-changes prompt is needed.
 */
export async function createAndSwitchBranch(run: GitRunner, rootDir: string, branch: string): Promise<BranchOpResult> {
  const valid = await run(['check-ref-format', '--branch', branch], { cwd: rootDir });
  if (valid.code !== 0) return { ok: false, detail: `invalid branch name: ${branch}` };
  const result = await run([...repoArgs(rootDir), 'checkout', '-b', branch], { cwd: rootDir });
  if (result.code !== 0) return { ok: false, detail: failureDetail(result) };
  return { ok: true };
}

/**
 * The wrapped checkout behind the in-app switch gesture (§6.2). Plain
 * by default — git itself refuses when uncommitted work would be
 * clobbered (the caller's dirty prompt should have handled it);
 * `force` is the user's explicit Discard choice; `detach` checks a
 * commit out as a detached HEAD (Checkout Revision).
 */
export async function checkoutWorkspaceBranch(
  run: GitRunner,
  rootDir: string,
  branch: string,
  options?: { force?: boolean; detach?: boolean },
): Promise<BranchOpResult> {
  const result = await run(
    [
      ...repoArgs(rootDir),
      'checkout',
      ...(options?.force === true ? ['--force'] : []),
      ...(options?.detach === true ? ['--detach'] : []),
      branch,
    ],
    { cwd: rootDir },
  );
  if (result.code !== 0) return { ok: false, detail: failureDetail(result) };
  return { ok: true };
}

/**
 * Stash the working tree including untracked files — the Stash choice
 * of the §6.2 switch prompt. The entry lands on the user's ordinary
 * stash stack, recoverable with their own `git stash pop`. The sidecar
 * and the secret files stay on disk whatever an ignore file says
 * (`never-committed.ts`): the engine works from them across the switch.
 */
export async function stashWorkspaceTree(run: GitRunner, rootDir: string, message: string): Promise<BranchOpResult> {
  const result = await run(
    [...repoArgs(rootDir), 'stash', 'push', '--include-untracked', '-m', message, '--', ...WHOLE_TREE_PATHSPECS],
    { cwd: rootDir },
  );
  if (result.code !== 0) return { ok: false, detail: failureDetail(result) };
  return { ok: true };
}

/**
 * Remove untracked files/directories (`clean -fd`). Gitignored paths
 * survive, and the sidecar and the secret files do whatever an ignore
 * file says (`never-committed.ts`) — a secret removed here is in no
 * commit to come back from. Only ever run as the second half of the
 * user's explicit Discard choice, after `checkout --force`.
 */
export async function cleanUntracked(run: GitRunner, rootDir: string): Promise<BranchOpResult> {
  const result = await run([...repoArgs(rootDir), 'clean', '-fd', ...NEVER_CLEANED_OPTIONS], { cwd: rootDir });
  if (result.code !== 0) return { ok: false, detail: failureDetail(result) };
  return { ok: true };
}

// ── History feeds (Phase 7: §9 history view, §7.1 audit trail) ───────

/** One changed path in a log entry; rename/copy records report the new path. */
export interface CommitLogFileChange {
  /** Porcelain status letter (`A`/`M`/`D`/`T`, `R`/`C` for rename/copy). */
  status: string;
  path: string;
}

export interface CommitLogEntry {
  sha: string;
  /** Parent shas in `%P` order (first parent first) — the log graph's edge feed;
   *  two or more mark a merge commit, none the root. */
  parents: string[];
  authorName: string;
  authorEmail: string;
  /** Author date, strict ISO-8601 (`%aI`). */
  authoredAt: string;
  subject: string;
  /** `Co-Authored-By:` trailer values (`Name <email>`) — §23.6 attribution. */
  coAuthors: string[];
  /** Changed paths; empty for a path-scoped log (the diff wasn't asked for). */
  files: CommitLogFileChange[];
  /** Reachable from HEAD — the log view's current-branch band. Present on
   *  {@link listCommitLog} answers (the HEAD walk marks every row; a ref or
   *  all-refs scope asks `rev-list <scope> --not HEAD` once); absent on
   *  path and range logs, which never band. */
  onHead?: boolean;
}

/**
 * Record separator idiom: each commit begins `\x1e`, header fields ride
 * `\x1f`, and `-z` NUL-separates the header from the `--name-status`
 * tokens (status and path are separate tokens; renames carry old+new).
 * Trailers are parsed from `%b` app-side — the `%(trailers:…)` pretty
 * options postdate the 2.20 version floor.
 */
export const LOG_FORMAT = '%x1e%H%x1f%P%x1f%an%x1f%ae%x1f%aI%x1f%s%x1f%b';

/**
 * The log's row order. Git's default sorts by commit time alone and
 * promises nothing about a commit and its parent: two that share a
 * second, or dates that run backwards, can list the parent first — and
 * the graph draws an edge only into a row further down. This is the
 * same sort with that one promise: no parent before all its children.
 */
export const LOG_ORDER = '--date-order';

/**
 * The checked-out commit as a member of a log scope. Safe beside ref
 * names: git itself refuses `HEAD` as a branch or tag name.
 */
export const LOG_SCOPE_HEAD = 'HEAD';

const CO_AUTHOR_TRAILER = /^co-authored-by:\s*(.+)$/gim;

/** `-z --name-status` tokens as changed paths: a status, then its path — a rename or copy carries old then new. */
export function parseNameStatus(tokens: readonly string[]): CommitLogFileChange[] {
  const files: CommitLogFileChange[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const status = tokens[i].replace(/^\n/, '');
    if (!/^[A-Z]\d*$/.test(status)) continue;
    // Rename/copy records carry old then new — report where the file lives now.
    const pathIndex = status[0] === 'R' || status[0] === 'C' ? i + 2 : i + 1;
    const filePath = tokens[pathIndex];
    if (filePath === undefined || filePath.length === 0) continue;
    files.push({ status: status[0], path: filePath });
    i = pathIndex;
  }
  return files;
}

/** The co-authors a commit's body (`%b`) names in its `Co-Authored-By:` lines, each once, in the order written. */
export function coAuthorsOf(body: string): string[] {
  const coAuthors: string[] = [];
  for (const match of body.matchAll(CO_AUTHOR_TRAILER)) {
    const author = match[1].trim();
    if (author.length > 0 && !coAuthors.includes(author)) coAuthors.push(author);
  }
  return coAuthors;
}

/** A commit without its changed paths — what its own object says of it. */
export type CommitLogHead = Omit<CommitLogEntry, 'files'>;

export function parseCommitLog(stdout: string): CommitLogEntry[] {
  const entries: CommitLogEntry[] = [];
  for (const record of stdout.split('\x1e')) {
    if (record.length === 0) continue;
    const tokens = record.split('\0');
    const header = tokens[0].split('\x1f');
    if (header.length < 7) continue;
    entries.push({
      sha: header[0],
      parents: header[1].split(' ').filter((parent) => parent.length > 0),
      authorName: header[2],
      authorEmail: header[3],
      authoredAt: header[4],
      subject: header[5],
      coAuthors: coAuthorsOf(header.slice(6).join('\x1f')),
      files: parseNameStatus(tokens.slice(1)),
    });
  }
  return entries;
}

/**
 * Row filters for {@link listCommitLog} — the log toolbar's User /
 * Date / Paths chips and Graph Options riding the walk itself, so
 * answers are honest over real history rather than the loaded window.
 * `author` — and each of `authors`, any of whom matches — is a literal
 * substring (escaped before git's regex machinery, case-insensitive); dates are ISO-8601 strings the
 * dispatch layer validated; `paths` are validated tree paths.
 */
export interface CommitLogFilters {
  author?: string;
  authors?: string[];
  since?: string;
  until?: string;
  paths?: string[];
  noMerges?: boolean;
  firstParent?: boolean;
  topoOrder?: boolean;
  /** Walk every ref (branches + tags + remotes + HEAD) instead of one
   *  scope — the IDE log's unfiltered view. Composes rev ARGS, not
   *  filter flags; mutually exclusive with a `ref` scope. */
  allRefs?: boolean;
}

function escapeAuthorPattern(author: string): string {
  return author.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The `User: me` filter's value — the same resolution order the commit
 * pass runs under (§11.3 git config first, synthetic fallback): the
 * configured `user.email`, else `user.name`, else the synthetic name.
 */
export async function resolveAuthorFilterValue(
  run: GitRunner,
  rootDir: string,
  fallback: SyntheticCommitIdentity,
): Promise<string> {
  const email = await configValue(run, rootDir, 'user.email');
  if (email !== null) return email;
  const name = await configValue(run, rootDir, 'user.name');
  if (name !== null) return name;
  return fallback.name.length > 0 ? fallback.name : 'OpenHeaders';
}

/**
 * What a log walk starts from and leaves out, as git takes it — shared
 * by the timeline's read and the search over the same history, so both
 * walk one scope under one set of row filters.
 */
export interface CommitWalk {
  /** The row filters, the revisions walked, then `--` and the paths. */
  args: string[];
  /** The scope names refs (the checked-out commit aside). */
  named: string[];
  /** Every ref is walked. */
  allRefs: boolean;
  /** Under `allRefs`, HEAD does not resolve: a repo with no refs fails the spawn and reads as empty. */
  mayBeEmpty: boolean;
}

/**
 * The walk of a scope under row filters. `scope` walks branches and
 * tags TOGETHER instead of HEAD — the union of their histories; each
 * member a validated ref NAME ({@link isSafeRefName}), never a revision
 * expression, or {@link LOG_SCOPE_HEAD} for the checked-out commit
 * beside them. Null for a member that is no ref name; `'empty'` when
 * there is nothing to walk (an unborn HEAD alone).
 */
export async function resolveCommitWalk(
  run: GitRunner,
  rootDir: string,
  scope?: readonly string[],
  filters?: CommitLogFilters,
): Promise<CommitWalk | 'empty' | null> {
  const named = [...new Set(scope ?? [])].filter((ref) => ref !== LOG_SCOPE_HEAD);
  if (!named.every(isSafeRefName)) return null;
  const scoped = named.length > 0;
  const allRefs = !scoped && filters?.allRefs === true;
  // HEAD is the default walk root; under `allRefs`, and as a member of
  // a scope, it rides along explicitly — but only when it resolves: an
  // unborn HEAD would fail the whole spawn, while other refs may still
  // exist.
  const headSha = !scoped || scope?.includes(LOG_SCOPE_HEAD) === true ? await localHeadSha(run, rootDir) : null;
  if (!scoped && !allRefs && headSha === null) return 'empty';
  const authors = [...(filters?.author !== undefined ? [filters.author] : []), ...(filters?.authors ?? [])];
  return {
    args: [
      ...(filters?.noMerges === true ? ['--no-merges'] : []),
      ...(filters?.firstParent === true ? ['--first-parent'] : []),
      ...authors.map((author) => `--author=${escapeAuthorPattern(author)}`),
      ...(authors.length > 0 ? ['--regexp-ignore-case'] : []),
      ...(filters?.since !== undefined ? [`--since=${filters.since}`] : []),
      ...(filters?.until !== undefined ? [`--until=${filters.until}`] : []),
      ...(scoped
        ? [...named, ...(headSha !== null ? ['HEAD'] : [])]
        : allRefs
          ? ['--branches', '--tags', '--remotes', ...(headSha !== null ? ['HEAD'] : [])]
          : []),
      '--',
      ...(filters?.paths ?? []),
    ],
    named,
    allRefs,
    mayBeEmpty: allRefs && headSha === null,
  };
}

/**
 * Recent commits with their changed paths — the §9 history view's
 * workspace timeline. One invocation regardless of `limit`; an unborn
 * HEAD answers an empty list (a fresh repo has no history yet). The
 * scope and the row filters are {@link resolveCommitWalk}'s.
 */
export async function listCommitLog(
  run: GitRunner,
  rootDir: string,
  limit: number,
  scope?: readonly string[],
  filters?: CommitLogFilters,
): Promise<CommitLogEntry[] | null> {
  const walk = await resolveCommitWalk(run, rootDir, scope, filters);
  if (walk === null) return null;
  if (walk === 'empty') return [];
  const result = await run(
    [
      ...repoArgs(rootDir),
      'log',
      '-z',
      '--name-status',
      '-M',
      `-n`,
      String(limit),
      `--format=${LOG_FORMAT}`,
      filters?.topoOrder === true ? '--topo-order' : LOG_ORDER,
      ...walk.args,
    ],
    { cwd: rootDir },
  );
  if (result.code !== 0) {
    // All-refs over an empty repo (no refs, unborn HEAD): rev machinery
    // falls back to the unresolvable HEAD default — an empty timeline,
    // not a failure.
    return walk.mayBeEmpty ? [] : null;
  }
  const entries = parseCommitLog(result.stdout);
  const scoped = walk.named.length > 0;
  if (!scoped && !walk.allRefs) {
    for (const entry of entries) entry.onHead = true;
    return entries;
  }
  const offHead = await shasNotOnHead(run, rootDir, scoped ? walk.named : ['--branches', '--tags', '--remotes']);
  for (const entry of entries) entry.onHead = offHead !== null && !offHead.has(entry.sha);
  return entries;
}

/**
 * The commits of a scope that HEAD does not reach (`rev-list <scope>
 * --not HEAD`) — the complement marks the scope's rows that are already
 * on the current branch. Null when HEAD does not resolve (unborn):
 * nothing is on it.
 */
async function shasNotOnHead(run: GitRunner, rootDir: string, scope: string[]): Promise<Set<string> | null> {
  const result = await run([...repoArgs(rootDir), 'rev-list', ...scope, '--not', 'HEAD'], { cwd: rootDir });
  if (result.code !== 0) return null;
  return new Set(result.stdout.split('\n').filter((sha) => sha.length > 0));
}

/**
 * A single path's timeline (`--follow`, so a §11.7 rename keeps the
 * entity's earlier history) — the blame answer: the newest entry is
 * "who last touched this". No diff is asked for; `files` stays empty.
 */
export async function listFileLog(
  run: GitRunner,
  rootDir: string,
  filePath: string,
  limit: number,
): Promise<CommitLogEntry[] | null> {
  if ((await localHeadSha(run, rootDir)) === null) return [];
  const result = await run(
    [...repoArgs(rootDir), 'log', '-z', '--follow', `-n`, String(limit), `--format=${LOG_FORMAT}`, '--', filePath],
    { cwd: rootDir },
  );
  if (result.code !== 0) return null;
  return parseCommitLog(result.stdout);
}

// ── Ref tree (Phase 7 slice 2: §9 log view's left rail) ──────────────

/** One ref in the log view's tree, grouped by namespace. */
export interface RepoRef {
  /** Short name (`main`, `origin/main`, `v1.0`). */
  name: string;
  kind: 'local' | 'remote' | 'tag';
  sha: string;
}

/**
 * Strict refname gate for caller-supplied log scopes: a plain ref NAME
 * only — never a revision expression. Rejects range/exclusion syntax
 * (`..`, `^`, `~`), reflog syntax (`@{`), option injection (leading
 * `-`), and everything else `check-ref-format` would — without a spawn,
 * so the dispatch layer can refuse before touching git.
 */
export function isSafeRefName(ref: string): boolean {
  if (ref.length === 0 || ref.length > 512) return false;
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(ref)) return false;
  return !ref.includes('..') && !ref.includes('//') && !ref.endsWith('/') && !ref.endsWith('.lock');
}

/**
 * Every branch and tag of the repo — `for-each-ref` over the three
 * namespaces in one invocation. Annotated tags report the PEELED commit
 * sha (the log target), and the symbolic `<remote>/HEAD` pointer is
 * dropped (it duplicates the remote's default branch). A fresh repo
 * with no commits answers an empty list.
 */
export async function listRepoRefs(run: GitRunner, rootDir: string): Promise<RepoRef[] | null> {
  const result = await run(
    [
      ...repoArgs(rootDir),
      'for-each-ref',
      '--format=%(refname)%1f%(objectname)%1f%(*objectname)',
      '--sort=refname',
      'refs/heads',
      'refs/remotes',
      'refs/tags',
    ],
    { cwd: rootDir },
  );
  if (result.code !== 0) return null;
  const refs: RepoRef[] = [];
  for (const line of result.stdout.split('\n')) {
    if (line.length === 0) continue;
    const [refname, sha, peeled] = line.split('\x1f');
    if (refname === undefined || sha === undefined) continue;
    if (refname.startsWith('refs/heads/')) {
      refs.push({ name: refname.slice('refs/heads/'.length), kind: 'local', sha });
    } else if (refname.startsWith('refs/remotes/')) {
      const name = refname.slice('refs/remotes/'.length);
      if (name.endsWith('/HEAD')) continue;
      refs.push({ name, kind: 'remote', sha });
    } else if (refname.startsWith('refs/tags/')) {
      refs.push({
        name: refname.slice('refs/tags/'.length),
        kind: 'tag',
        sha: peeled !== undefined && peeled.length > 0 ? peeled : sha,
      });
    }
  }
  return refs;
}

/**
 * The members of a caller's log scope the repo does not list — a name
 * that is no plain ref name among them. {@link LOG_SCOPE_HEAD} is always
 * a member. Null when the refs cannot be read.
 */
export async function unlistedScopeRefs(
  run: GitRunner,
  rootDir: string,
  scope: readonly string[],
): Promise<string[] | null> {
  const named = scope.filter((ref) => ref !== LOG_SCOPE_HEAD);
  if (named.length === 0) return [];
  const refs = await listRepoRefs(run, rootDir);
  if (refs === null) return null;
  const listed = new Set(refs.map((ref) => ref.name));
  return named.filter((ref) => !isSafeRefName(ref) || !listed.has(ref));
}

// ── Commit file diff (Phase 7 slice 3: §9 log view's diff pane) ──────

/** Per-side blob cap for the diff pane — bigger blobs answer `tooLarge` with no contents. */
export const COMMIT_FILE_DIFF_MAX_BYTES = 1_048_576;

/**
 * Strict commit-hash gate for caller-supplied diff targets: a FULL hex
 * object name only (40 for SHA-1, 64 for SHA-256 repos) — never an
 * abbreviation, ref name, or revision expression.
 */
export function isCommitSha(sha: string): boolean {
  return /^[0-9a-f]{40}$/.test(sha) || /^[0-9a-f]{64}$/.test(sha);
}

/**
 * The commit a hash, or the start of one, names — hex alone, from
 * git's own shortest abbreviation up, so never a revision expression.
 * Null when no commit starts so, when several do, and when the text
 * resolved through a ref that happens to be spelled in hex.
 */
export async function resolveCommitByHashStart(run: GitRunner, rootDir: string, start: string): Promise<string | null> {
  if (!/^[0-9a-f]{4,64}$/.test(start)) return null;
  const sha = await resolveRefSha(run, rootDir, start);
  return sha?.startsWith(start) ? sha : null;
}

/**
 * Strict tree-path gate for caller-supplied diff targets: a plain
 * repo-relative file path — no option injection (leading `-`), no
 * absolute paths, no `.`/`..` segments, no trailing slash, no control
 * characters (a newline would otherwise ride into `.gitignore` content
 * writes via `addIgnoreEntry`, and into log lines).
 */
export function isSafeTreePath(filePath: string): boolean {
  if (filePath.length === 0 || filePath.length > 4096) return false;
  for (let i = 0; i < filePath.length; i++) {
    const code = filePath.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return false;
  }
  if (filePath.startsWith('-') || filePath.startsWith('/') || filePath.endsWith('/')) {
    return false;
  }
  return !filePath.split('/').some((segment) => segment === '' || segment === '.' || segment === '..');
}

/** One file's old/new blob pair in one commit — the Monaco diff pane's feed. */
export interface CommitFileDiff {
  path: string;
  /** Old blob text; null when the commit added the file (or binary/over-cap). */
  oldContent: string | null;
  /** New blob text; null when the commit deleted the file (or binary/over-cap). */
  newContent: string | null;
  /** True when git reports the change as binary — no text contents ride along. */
  binary: boolean;
  /** True when either side exceeds the size cap — no contents ride along. */
  tooLarge: boolean;
  /** Byte size per side; null on an absent side. */
  oldSize: number | null;
  newSize: number | null;
}

export type CommitFileDiffResult =
  | { ok: true; diff: CommitFileDiff }
  | { ok: false; reason: 'unknown-commit' | 'unknown-path' | 'diff-failed'; detail?: string };

/** A blob side of the diff (`<sha>:<path>` / `<sha>^:<path>`); absent when that side doesn't exist. */
export async function readBlobSize(run: GitRunner, rootDir: string, rev: string): Promise<number | null> {
  const result = await run([...repoArgs(rootDir), 'cat-file', '-s', rev], { cwd: rootDir });
  const size = Number(result.stdout.trim());
  return result.code === 0 && Number.isFinite(size) ? size : null;
}

/**
 * One file's change in one commit as an old/new blob pair — the slice-3
 * diff read. The old side is the FIRST parent's blob (`<sha>^:<path>`),
 * so an added file answers a null old side and a deleted file a null
 * new side; a rename's old-name blob is not chased (the record already
 * reports where the file lives now, like {@link listCommitLog}). With
 * `baseSha` the old side is THAT commit's blob instead — one path's
 * change across a range (the Push window: the upstream's blob against
 * the local head). The caller supplies validated full shas
 * ({@link isCommitSha}) and a plain tree path ({@link isSafeTreePath});
 * all are re-checked here as defense in depth. Binary changes (git's
 * own `--numstat` verdict) and blobs over `maxBytes` answer typed flags
 * with sizes but no contents.
 */
export async function readCommitFileDiff(
  run: GitRunner,
  rootDir: string,
  sha: string,
  filePath: string,
  maxBytes: number = COMMIT_FILE_DIFF_MAX_BYTES,
  baseSha?: string,
): Promise<CommitFileDiffResult> {
  if (!isCommitSha(sha)) return { ok: false, reason: 'unknown-commit' };
  if (baseSha !== undefined && !isCommitSha(baseSha)) return { ok: false, reason: 'unknown-commit' };
  if (!isSafeTreePath(filePath)) return { ok: false, reason: 'unknown-path' };
  for (const target of baseSha === undefined ? [sha] : [sha, baseSha]) {
    const commit = await run([...repoArgs(rootDir), 'rev-parse', '--verify', '--quiet', `${target}^{commit}`], {
      cwd: rootDir,
    });
    if (commit.code !== 0) return { ok: false, reason: 'unknown-commit' };
  }

  const numstat = await run(
    baseSha === undefined
      ? [...repoArgs(rootDir), 'diff-tree', '-r', '-z', '--root', '--no-commit-id', '--numstat', sha, '--', filePath]
      : [...repoArgs(rootDir), 'diff-tree', '-r', '-z', '--numstat', baseSha, sha, '--', filePath],
    { cwd: rootDir },
  );
  if (numstat.code !== 0) return { ok: false, reason: 'diff-failed', detail: failureDetail(numstat) };
  const record = numstat.stdout.split('\0').find((token) => token.length > 0);
  if (record === undefined) return { ok: false, reason: 'unknown-path' };
  const binary = record.startsWith('-\t-\t');

  const oldRev = baseSha === undefined ? `${sha}^:${filePath}` : `${baseSha}:${filePath}`;
  const newRev = `${sha}:${filePath}`;
  const oldSize = await readBlobSize(run, rootDir, oldRev);
  const newSize = await readBlobSize(run, rootDir, newRev);
  if (oldSize === null && newSize === null) return { ok: false, reason: 'unknown-path' };
  const tooLarge = (oldSize ?? 0) > maxBytes || (newSize ?? 0) > maxBytes;

  const base: CommitFileDiff = {
    path: filePath,
    oldContent: null,
    newContent: null,
    binary,
    tooLarge,
    oldSize,
    newSize,
  };
  if (binary || tooLarge) return { ok: true, diff: base };

  let oldContent: string | null = null;
  if (oldSize !== null) {
    const blob = await run([...repoArgs(rootDir), 'show', oldRev], { cwd: rootDir });
    if (blob.code !== 0) return { ok: false, reason: 'diff-failed', detail: failureDetail(blob) };
    oldContent = blob.stdout;
  }
  let newContent: string | null = null;
  if (newSize !== null) {
    const blob = await run([...repoArgs(rootDir), 'show', newRev], { cwd: rootDir });
    if (blob.code !== 0) return { ok: false, reason: 'diff-failed', detail: failureDetail(blob) };
    newContent = blob.stdout;
  }
  return { ok: true, diff: { ...base, oldContent, newContent } };
}

/** Git's own binary heuristic: a NUL in the first 8000 bytes. */
export function looksBinary(content: string): boolean {
  return content.slice(0, 8000).includes('\0');
}

/**
 * One file's change between HEAD and the WORKING TREE — the Commit
 * window's diff feed. The old side is HEAD's blob (null when the file
 * is new/unversioned or HEAD is unborn), the new side what a commit of
 * the working tree would record at the path (`working-file.ts`; null
 * when no file of the tree stands there). A path no commit can hold is
 * refused before git or the disk is asked. Same caps and typed flags as
 * {@link readCommitFileDiff}; the caller supplies a validated tree
 * path, re-checked here as defense in depth.
 */
export async function readWorkingFileDiff(
  run: GitRunner,
  rootDir: string,
  filePath: string,
  maxBytes: number = COMMIT_FILE_DIFF_MAX_BYTES,
): Promise<CommitFileDiffResult> {
  if (!isSafeTreePath(filePath)) return { ok: false, reason: 'unknown-path' };
  const working = await readWorkingFile(rootDir, filePath, maxBytes);
  if (working.kind === 'refused') return { ok: false, reason: 'unknown-path', detail: working.detail };
  if (working.kind === 'unread') return { ok: false, reason: 'diff-failed', detail: working.detail };
  const headRev = `HEAD:${filePath}`;
  const oldSize = await readBlobSize(run, rootDir, headRev);
  const newSize = working.kind === 'absent' ? null : working.size;
  if (oldSize === null && newSize === null) return { ok: false, reason: 'unknown-path' };
  const tooLarge = (oldSize ?? 0) > maxBytes || working.kind === 'too-large';

  const base: CommitFileDiff = {
    path: filePath,
    oldContent: null,
    newContent: null,
    binary: false,
    tooLarge,
    oldSize,
    newSize,
  };
  if (tooLarge) return { ok: true, diff: base };

  let oldContent: string | null = null;
  if (oldSize !== null) {
    const blob = await run([...repoArgs(rootDir), 'show', headRev], { cwd: rootDir });
    if (blob.code !== 0) return { ok: false, reason: 'diff-failed', detail: failureDetail(blob) };
    oldContent = blob.stdout;
  }
  const newContent = working.kind === 'text' ? working.text : null;
  if ((oldContent !== null && looksBinary(oldContent)) || (newContent !== null && looksBinary(newContent))) {
    return { ok: true, diff: { ...base, binary: true } };
  }
  return { ok: true, diff: { ...base, oldContent, newContent } };
}

// ── Temp-index commit (§3.3 / §23.4) ─────────────────────────────────

export interface CommitWorkspaceTreeOptions {
  run: GitRunner;
  rootDir: string;
  message: string;
  /** Env from {@link resolveCommitIdentity} — merged into the commit invocation. */
  identityEnv: Record<string, string>;
  /** The explicit user setting behind `--no-verify`; default false. */
  bypassHooks?: boolean;
  /**
   * Second parent for a merge commit (§11.4: the foreign head). The
   * engine writes the converged tree; git only records the parents —
   * `MERGE_HEAD` is placed so `git commit` itself mints the two-parent
   * commit with hooks and signing running exactly as configured. An
   * unchanged tree still commits (recording the merge IS the point).
   * Only meaningful when the histories genuinely diverged: git reduces
   * redundant parents, so an un-diverged branch belongs to
   * {@link fastForwardWorkspaceBranch} instead.
   */
  mergeParent?: string;
  /**
   * Commit only these validated tree paths (the Commit window's
   * checked set) instead of the whole tree. `git add -A` scoped to the
   * pathspec — modifications, deletions, and untracked files within
   * the set all stage; `.gitignore` still applies, and a file no commit
   * holds is not staged — named among them, or in a directory that is.
   * An EMPTY array
   * skips staging entirely (the seeded HEAD tree commits as-is — the
   * message-only Amend gesture). Absent = the historic `-A .` pass.
   */
  paths?: readonly string[];
  /**
   * Take `paths` as this tree object holds them instead of from the
   * working tree: the tree's file where it has the path, no file where
   * it has none. The commit then records a state the working tree may
   * have moved past (a `snapshotWorkingTree` taken earlier) and leaves
   * every other path at HEAD. Requires `paths`.
   */
  fromTree?: string;
  /**
   * The commit of part of a file: for a path among `paths`, the text
   * the commit records in place of the file the working tree holds —
   * stored as git stores a file at that path, under the mode the path
   * has. The file itself is not written. Requires `paths`; not with
   * `fromTree`.
   */
  contents?: ReadonlyArray<{ path: string; text: string }>;
  /**
   * A commit of the working tree leaves these places, and all that lies
   * beneath each, as HEAD has them: where the engine's flush was refused
   * — a link standing at a document's directory or at its own name. Git
   * reads the link added and the documents gone there, while the engine
   * holds them; recorded, that would reach every peer as a deletion
   * nobody made. Of the whole tree, and of `paths` too: a path named at
   * such a place or beneath one is not staged, and a directory named
   * above one brings nothing of it. Not with `fromTree`.
   */
  leftAsHead?: readonly string[];
  /**
   * User-explicit Amend (the Commit window carve-out — never FROM the
   * engine): `git commit --amend` on the temp index. The CALLER owns
   * the refusal conditions (unborn/merge/pushed HEAD); an unchanged
   * tree still commits (a message-only amend is the point). Mutually
   * exclusive with `mergeParent`.
   */
  amend?: boolean;
  /** Per-commit `Signed-off-by` trailer (`--signoff`) — the gear's Sign-off option. */
  signOff?: boolean;
  /**
   * The real index's lock when the caller's pass already holds it — a
   * pass that writes before it commits takes the lock before its first
   * write. Absent: the commit takes the lock for itself.
   */
  indexLock?: HeldIndexLock;
}

/** Paths per plumbing invocation — keeps the arg vector under every platform's limit. */
const TREE_PATHS_PER_CALL = 100;

/**
 * Set `paths` in the index `env` names to what `tree` holds: its entry
 * where the tree has the path, none where it has not. Index plumbing
 * only — the working tree is not read. Null on success, else the
 * failed invocation.
 */
async function stagePathsFromTree(
  run: GitRunner,
  rootDir: string,
  env: Record<string, string>,
  tree: string,
  paths: readonly string[],
): Promise<GitExecResult | null> {
  for (let start = 0; start < paths.length; start += TREE_PATHS_PER_CALL) {
    const chunk = paths.slice(start, start + TREE_PATHS_PER_CALL);
    const listing = await run(
      [...repoArgs(rootDir), '--literal-pathspecs', 'ls-tree', '-r', '-z', tree, '--', ...chunk],
      {
        cwd: rootDir,
      },
    );
    if (listing.code !== 0) return listing;
    const held = new Map<string, string>();
    for (const record of listing.stdout.split('\0')) {
      const tab = record.indexOf('\t');
      if (tab === -1) continue;
      const [mode, , sha] = record.slice(0, tab).split(' ');
      held.set(record.slice(tab + 1), `${mode},${sha}`);
    }
    const present = chunk.filter((filePath) => held.has(filePath));
    const absent = chunk.filter((filePath) => !held.has(filePath));
    const update = await run(
      [
        ...repoArgs(rootDir),
        'update-index',
        '--add',
        ...present.flatMap((filePath) => ['--cacheinfo', `${held.get(filePath)},${filePath}`]),
        ...(absent.length > 0 ? ['--force-remove', '--', ...absent] : []),
      ],
      { cwd: rootDir, env },
    );
    if (update.code !== 0) return update;
  }
  return null;
}

/**
 * Put back, as HEAD has them, the files no commit holds
 * (`never-committed.ts`) that the index `env` names holds otherwise —
 * what a directory among a commit's named paths brought with it. A file
 * HEAD does not hold leaves the index. Null on success, else the failed
 * invocation.
 */
async function restoreNeverCommitted(
  run: GitRunner,
  rootDir: string,
  env: Record<string, string>,
  hasHead: boolean,
): Promise<GitExecResult | null> {
  const staged = await run([...repoArgs(rootDir), 'diff', '--cached', '--name-only', '--no-renames', '-z'], {
    cwd: rootDir,
    env,
  });
  if (staged.code !== 0) return staged;
  const never = nulSeparatedPaths(staged.stdout).filter(isNeverCommittedPath);
  if (never.length === 0) return null;
  if (hasHead) return stagePathsFromTree(run, rootDir, env, 'HEAD', never);
  for (let start = 0; start < never.length; start += TREE_PATHS_PER_CALL) {
    const removed = await run(
      [
        ...repoArgs(rootDir),
        'update-index',
        '--force-remove',
        '--',
        ...never.slice(start, start + TREE_PATHS_PER_CALL),
      ],
      { cwd: rootDir, env },
    );
    if (removed.code !== 0) return removed;
  }
  return null;
}

/**
 * Put `places`, and all that lies beneath each, back as HEAD has them in
 * the index `env` names: what the add staged there — a link added, the
 * files beneath it gone — leaves the index. After the add,
 * never as an exclude on it: git fails an add whose pathspec names a
 * path an ignore file ignores, an exclude too, and such a place may be
 * one. A place is a name, never a pattern: read as one it would put
 * back a sibling it happens to match. Where there is no commit yet HEAD
 * holds nothing, and nothing stays staged there. Null on success, else
 * the failed invocation.
 */
async function leaveAsHead(
  run: GitRunner,
  rootDir: string,
  env: Record<string, string>,
  places: readonly string[],
): Promise<GitExecResult | null> {
  for (let start = 0; start < places.length; start += TREE_PATHS_PER_CALL) {
    const chunk = places.slice(start, start + TREE_PATHS_PER_CALL);
    const put = await run([...repoArgs(rootDir), '--literal-pathspecs', 'reset', '-q', 'HEAD', '--', ...chunk], {
      cwd: rootDir,
      env,
    });
    if (put.code !== 0) return put;
  }
  return null;
}

/**
 * Set each path, in the index `env` names, to the text given for it: the
 * text is written to the object store as an add of a file at that path
 * would write it (the path's filters apply), and the index entry takes
 * it under the mode the path has there — a plain file's where it has
 * none. The working tree is not read or written. Null on success, else
 * the failed invocation.
 */
async function stagePathContents(
  run: GitRunner,
  rootDir: string,
  env: Record<string, string>,
  contents: ReadonlyArray<{ path: string; text: string }>,
): Promise<GitExecResult | null> {
  if (contents.length === 0) return null;
  const textDir = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-commit-text-'));
  try {
    for (const [index, content] of contents.entries()) {
      const textPath = path.join(textDir, String(index));
      await fs.writeFile(textPath, content.text, 'utf-8');
      const written = await run([...repoArgs(rootDir), 'hash-object', '-w', `--path=${content.path}`, '--', textPath], {
        cwd: rootDir,
      });
      if (written.code !== 0) return written;
      const entry = await run(
        [...repoArgs(rootDir), '--literal-pathspecs', 'ls-files', '--stage', '-z', '--', content.path],
        { cwd: rootDir, env },
      );
      if (entry.code !== 0) return entry;
      const mode = entry.stdout.split(' ')[0] || '100644';
      const update = await run(
        [
          ...repoArgs(rootDir),
          'update-index',
          '--add',
          '--cacheinfo',
          `${mode},${written.stdout.trim()},${content.path}`,
        ],
        { cwd: rootDir, env },
      );
      if (update.code !== 0) return update;
    }
    return null;
  } finally {
    await fs.rm(textDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

export type CommitWorkspaceTreeResult =
  | { ok: true; committed: false }
  | { ok: true; committed: true; sha: string }
  | { ok: false; reason: 'not-a-repo' | 'index-locked' | 'stage-failed' | 'commit-failed'; detail: string };

/**
 * One engine commit of the working tree's current bytes, through a
 * throwaway index in the system tmpdir — OUTSIDE the work tree, so the
 * index file itself can never be swept into a commit even on a repo
 * whose `.gitignore` went missing. `git add -A` inside that index
 * respects `.gitignore`, and is told beside it what no commit holds
 * (`never-committed.ts`): a secret and the sidecar are never staged,
 * whatever an ignore file says. Hooks and signing run on `git commit`
 * exactly as configured, and the user's real index never participates
 * in the commit. Its lock is held from before the commit until the
 * index has followed it to the new HEAD: a real index another git
 * process is writing refuses the commit (`index-locked`) with nothing
 * recorded.
 */
export async function commitWorkspaceTree(options: CommitWorkspaceTreeOptions): Promise<CommitWorkspaceTreeResult> {
  const { run, rootDir } = options;
  if (!(await isWorkspaceRepo(run, rootDir))) {
    return { ok: false, reason: 'not-a-repo', detail: `${rootDir} is not a git repository` };
  }
  return withIndexLock<CommitWorkspaceTreeResult>(
    run,
    rootDir,
    (refusal) => ({ ok: false, reason: lockRefusalReason(refusal), detail: refusal.detail }),
    (lock) => commitHoldingIndex(options, lock),
    options.indexLock,
  );
}

async function commitHoldingIndex(
  options: CommitWorkspaceTreeOptions,
  lock: HeldIndexLock,
): Promise<CommitWorkspaceTreeResult> {
  const { run, rootDir, message } = options;

  const mergeParent = options.mergeParent;
  const mergeHeadPath = path.join((await resolveGitDirs(rootDir)).gitDir, 'MERGE_HEAD');
  if (mergeParent !== undefined) {
    // Refuse to clobber a real in-progress merge — the caller's
    // in-progress-op hold should have caught this already (§3.3).
    try {
      await fs.access(mergeHeadPath);
      return { ok: false, reason: 'commit-failed', detail: 'a merge is already in progress' };
    } catch {
      // no MERGE_HEAD — ours to place
    }
  }

  const indexDir = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-commit-index-'));
  const indexPath = path.join(indexDir, 'index');
  const indexEnv = { GIT_INDEX_FILE: indexPath };
  let mergeHeadPlaced = false;
  try {
    const headProbe = await run([...repoArgs(rootDir), 'rev-parse', '--verify', '--quiet', 'HEAD'], { cwd: rootDir });
    const hasHead = headProbe.code === 0;
    const headBefore = hasHead ? headProbe.stdout.trim() : undefined;

    // Snapshot what the USER has staged in the real index before the
    // commit moves HEAD — the post-commit index refresh below leaves
    // the staged paths this commit did not touch exactly as found. An
    // intent-to-add entry (Add to VCS) is the user's too, and git
    // hides it from the staged listing unless asked. On an unborn
    // HEAD anything in the index is a staged entry.
    const stagedProbe = hasHead
      ? await run([...repoArgs(rootDir), 'diff', '--cached', '--name-only', '-z', '--ita-visible-in-index'], {
          cwd: rootDir,
        })
      : await run([...repoArgs(rootDir), 'ls-files', '-z'], { cwd: rootDir });
    const userStagedPaths = new Set(nulSeparatedPaths(stagedProbe.stdout));

    const seed = await run([...repoArgs(rootDir), 'read-tree', ...(hasHead ? ['HEAD'] : ['--empty'])], {
      cwd: rootDir,
      env: indexEnv,
    });
    if (seed.code !== 0) return { ok: false, reason: 'stage-failed', detail: failureDetail(seed) };

    if (options.fromTree !== undefined) {
      const stage = await stagePathsFromTree(run, rootDir, indexEnv, options.fromTree, options.paths ?? []);
      if (stage !== null) return { ok: false, reason: 'stage-failed', detail: failureDetail(stage) };
    } else if (options.paths === undefined) {
      const stage = await run([...repoArgs(rootDir), 'add', '-A', '--', ...WHOLE_TREE_PATHSPECS], {
        cwd: rootDir,
        env: indexEnv,
      });
      if (stage.code !== 0) return { ok: false, reason: 'stage-failed', detail: failureDetail(stage) };
      const left = await leaveAsHead(run, rootDir, indexEnv, options.leftAsHead ?? []);
      if (left !== null) return { ok: false, reason: 'stage-failed', detail: failureDetail(left) };
    } else {
      // A name at a place left as HEAD has it, or beneath one, is not handed to git: it fails an add beyond a link.
      const places = new Set(options.leftAsHead ?? []);
      const named = namedPaths(options.paths).filter((filePath) => !atOrBeneath(places, filePath));
      if (named.length > 0) {
        const stage = await run([...repoArgs(rootDir), 'add', '-A', '--', ...named], { cwd: rootDir, env: indexEnv });
        if (stage.code !== 0) return { ok: false, reason: 'stage-failed', detail: failureDetail(stage) };
        const restore = await restoreNeverCommitted(run, rootDir, indexEnv, hasHead);
        if (restore !== null) return { ok: false, reason: 'stage-failed', detail: failureDetail(restore) };
        const left = await leaveAsHead(run, rootDir, indexEnv, options.leftAsHead ?? []);
        if (left !== null) return { ok: false, reason: 'stage-failed', detail: failureDetail(left) };
        const texts = (options.contents ?? []).filter((content) => named.includes(content.path));
        const given = await stagePathContents(run, rootDir, indexEnv, texts);
        if (given !== null) return { ok: false, reason: 'stage-failed', detail: failureDetail(given) };
      }
    }

    const diff = await run([...repoArgs(rootDir), 'diff', '--cached', '--quiet'], { cwd: rootDir, env: indexEnv });
    if (diff.code === 0 && mergeParent === undefined && options.amend !== true) return { ok: true, committed: false };

    if (mergeParent !== undefined) {
      await fs.writeFile(mergeHeadPath, `${mergeParent}\n`, 'utf-8');
      mergeHeadPlaced = true;
    }

    const commit = await run(
      [
        ...repoArgs(rootDir),
        'commit',
        '-m',
        message,
        ...(options.amend === true ? ['--amend'] : []),
        ...(options.signOff === true ? ['--signoff'] : []),
        ...(options.bypassHooks === true ? ['--no-verify'] : []),
      ],
      { cwd: rootDir, env: { ...indexEnv, ...options.identityEnv } },
    );
    if (commit.code !== 0) return { ok: false, reason: 'commit-failed', detail: failureDetail(commit) };

    const sha = await run([...repoArgs(rootDir), 'rev-parse', 'HEAD'], { cwd: rootDir });
    const commitSha = sha.code === 0 ? sha.stdout.trim() : '';

    // Keep the repo NORMAL after a temp-index commit: git's own commit
    // would have left index == HEAD, so ours must too — otherwise the
    // user's next `git status` shows phantom staged deletions for every
    // file this commit touched. Every path this commit changed is
    // refreshed from HEAD, staged or not: the commit consumed the
    // path's working-tree bytes, so an older staged snapshot left
    // behind it would read as a modification the Commit window can
    // never commit and a terminal `git commit` would silently revert.
    // Staged paths the commit did not touch stay exactly as found (a
    // mid-`git add -p` partial staging elsewhere survives, §3.3).
    if (userStagedPaths.size === 0) {
      await resyncHeldIndex(run, rootDir, lock, null);
    } else if (commitSha.length > 0) {
      const changed = await run(
        [
          ...repoArgs(rootDir),
          'diff-tree',
          '--name-only',
          '-r',
          '-z',
          ...(headBefore !== undefined ? [headBefore, commitSha] : ['--root', '--no-commit-id', commitSha]),
        ],
        { cwd: rootDir },
      );
      await resyncHeldIndex(run, rootDir, lock, nulSeparatedPaths(changed.stdout));
    }

    return { ok: true, committed: true, sha: commitSha };
  } finally {
    // A successful merge `git commit` consumes MERGE_HEAD itself; a
    // failed one (blocking hook) must not leave the repo looking
    // mid-merge — the marker is ours, so it goes.
    if (mergeHeadPlaced) await fs.rm(mergeHeadPath, { force: true }).catch(() => undefined);
    await fs.rm(indexDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
