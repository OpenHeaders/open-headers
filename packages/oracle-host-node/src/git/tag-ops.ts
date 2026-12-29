/**
 * Tag operations: a lightweight tag minted at a commit (the log's New
 * Tag… — `git tag <name> <sha>`), a local tag deleted (a tag row's
 * Delete — `git tag -d`) and one tag sent to a remote (a tag row's
 * Push). None is a history edit. A tag rides no branch's push: it
 * leaves by its own ref, on its own gesture, and is never forced. Same
 * discipline as `branch-ops.ts`: explicit repo addressing, the injected
 * {@link GitRunner} seam, caller-validated shapes re-checked here as
 * defense in depth, typed failures with git's own stderr.
 */

import type { GitRunner } from './git-exec';
import { failureDetail, isCommitSha, isSafeRefName, repoArgs, resolvePushRemote, resolveRefSha } from './repo';

export type TagCreateResult = { ok: true; sha: string } | { ok: false; detail: string };

/** Mint a lightweight tag `name` at the full commit `sha`; an existing name refuses through git's own guard. */
export async function createLightweightTag(
  run: GitRunner,
  rootDir: string,
  name: string,
  sha: string,
): Promise<TagCreateResult> {
  if (!isSafeRefName(name)) return { ok: false, detail: `invalid tag name: ${name}` };
  if (!isCommitSha(sha)) return { ok: false, detail: `invalid commit: ${sha}` };
  const valid = await run(['check-ref-format', `refs/tags/${name}`], { cwd: rootDir });
  if (valid.code !== 0) return { ok: false, detail: `invalid tag name: ${name}` };
  const target = await resolveRefSha(run, rootDir, sha);
  if (target === null) return { ok: false, detail: `unknown commit: ${sha}` };
  const result = await run([...repoArgs(rootDir), 'tag', name, sha], { cwd: rootDir });
  if (result.code !== 0) return { ok: false, detail: failureDetail(result) };
  return { ok: true, sha: target };
}

export type TagDeleteResult = { ok: true; sha: string } | { ok: false; detail: string };

/**
 * Delete the local tag `name`. The answer carries the object the tag
 * named — the tag object of an annotated tag, not the commit it peels
 * to — so a tag minted there again is the tag that was deleted.
 */
export async function deleteLocalTag(run: GitRunner, rootDir: string, name: string): Promise<TagDeleteResult> {
  if (!isSafeRefName(name)) return { ok: false, detail: `invalid tag name: ${name}` };
  const named = await run([...repoArgs(rootDir), 'rev-parse', '--verify', '--quiet', `refs/tags/${name}`], {
    cwd: rootDir,
  });
  const sha = named.stdout.trim();
  if (named.code !== 0 || sha.length === 0) return { ok: false, detail: `unknown tag: ${name}` };
  const result = await run([...repoArgs(rootDir), 'tag', '-d', name], { cwd: rootDir });
  if (result.code !== 0) return { ok: false, detail: failureDetail(result) };
  return { ok: true, sha };
}

export type TagPushResult =
  | { ok: true; remote: string; pushed: boolean }
  | { ok: false; reason: 'no-remote' | 'several-remotes' | 'exists' | 'push-failed'; detail: string };

/**
 * Send the tag `name` to a remote by its own ref (`refs/tags/<name>`),
 * the commits it needs with it and no branch. The remote is the current
 * branch's upstream's, else the only one the repo has. `pushed` is
 * false where the remote already held the tag at the same object; a tag
 * it holds at another object refuses `exists` — git moves no remote's
 * tag without force. The answer is read off git's own status line for
 * the ref (`--porcelain`: `=` up to date, `!` refused with its reason).
 */
export async function pushTagToRemote(run: GitRunner, rootDir: string, name: string): Promise<TagPushResult> {
  if (!isSafeRefName(name)) return { ok: false, reason: 'push-failed', detail: `invalid tag name: ${name}` };
  const target = await resolvePushRemote(run, rootDir);
  if (!target.ok) {
    return {
      ok: false,
      reason: target.reason,
      detail: target.reason === 'no-remote' ? 'no remote configured' : 'several remotes and no upstream',
    };
  }
  const ref = `refs/tags/${name}`;
  const result = await run([...repoArgs(rootDir), 'push', '--porcelain', target.remote, ref], {
    cwd: rootDir,
    timeoutMs: 120_000,
  });
  const status = result.stdout.split('\n').find((line) => line.slice(1).startsWith(`\t${ref}:${ref}\t`)) ?? '';
  if (result.code !== 0) {
    return {
      ok: false,
      reason: status.startsWith('!') && status.includes('(already exists)') ? 'exists' : 'push-failed',
      detail: failureDetail(result),
    };
  }
  return { ok: true, remote: target.remote, pushed: !status.startsWith('=') };
}
