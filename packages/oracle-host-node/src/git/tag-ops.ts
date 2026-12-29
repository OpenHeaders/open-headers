/**
 * Tag operations: a lightweight tag minted at a commit (the log's New
 * Tag… — `git tag <name> <sha>`) and a local tag deleted (a tag row's
 * Delete — `git tag -d`). Neither is a history edit, and tags never
 * ride a push (the §8 law). Same discipline as `branch-ops.ts`:
 * explicit repo addressing, the injected {@link GitRunner} seam,
 * caller-validated shapes re-checked here as defense in depth, typed
 * failures with git's own stderr.
 */

import type { GitRunner } from './git-exec';
import { failureDetail, isCommitSha, isSafeRefName, repoArgs, resolveRefSha } from './repo';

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
