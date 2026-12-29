/**
 * Tag operations: a lightweight tag minted at a commit (the log's New
 * Tag… — `git tag <name> <sha>`), a local tag deleted (a tag row's
 * Delete — `git tag -d`) and one tag sent to a remote (a tag row's
 * Push) or many (the Push window's tick, once its branch has landed).
 * None is a history edit. A tag rides no branch's push: it leaves by
 * its own ref, in a push of tags alone, and is never forced. Same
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

/** Which tags go after a branch's push: every tag of the repo, or every tag on the checked-out branch's history. */
export type TagsPushScope = 'all' | 'branch';

export interface TagsPushOutcome {
  /** The tags the remote took. */
  sent: string[];
  /** The tags the remote holds at another object — git moves no remote's tag without force. */
  exists: string[];
  /** The tags could not be sent, or the remote refused one another way: git's own words. */
  failed?: string;
}

/** The ref arguments one push carries at most — under the shortest command line a host allows (Windows: 32,767 characters). */
const PUSH_REFS_BUDGET = 24_000;

/** `refs` in runs whose arguments fit one command line, in order. */
export function refRuns(refs: readonly string[], budget = PUSH_REFS_BUDGET): string[][] {
  const runs: string[][] = [];
  let current: string[] = [];
  let length = 0;
  for (const ref of refs) {
    if (current.length > 0 && length + ref.length + 1 > budget) {
      runs.push(current);
      current = [];
      length = 0;
    }
    current.push(ref);
    length += ref.length + 1;
  }
  if (current.length > 0) runs.push(current);
  return runs;
}

const TAG_REF = 'refs/tags/';

/**
 * Send the repo's tags to the remote a push that names none takes:
 * every tag (`all`), or every tag whose commit is on the checked-out
 * branch's history (`branch`) — lightweight and annotated alike, each
 * by its own ref, none forced. What became of each is read off git's
 * own status line for it (`--porcelain`: `*` new, `=` up to date, `!`
 * refused with its reason). With no tag to send, no network is touched.
 */
export async function pushTagsToRemote(
  run: GitRunner,
  rootDir: string,
  scope: TagsPushScope,
): Promise<TagsPushOutcome> {
  const outcome: TagsPushOutcome = { sent: [], exists: [] };
  const target = await resolvePushRemote(run, rootDir);
  if (!target.ok) {
    return {
      ...outcome,
      failed: target.reason === 'no-remote' ? 'no remote configured' : 'several remotes and no upstream',
    };
  }
  const listed = await run(
    [
      ...repoArgs(rootDir),
      'for-each-ref',
      '--format=%(refname)',
      ...(scope === 'branch' ? ['--merged=HEAD'] : []),
      TAG_REF,
    ],
    { cwd: rootDir },
  );
  if (listed.code !== 0) return { ...outcome, failed: failureDetail(listed) };
  const refs = listed.stdout.split('\n').filter((line) => line.startsWith(TAG_REF));
  for (const refsOfRun of refRuns(refs)) {
    const result = await run([...repoArgs(rootDir), 'push', '--porcelain', target.remote, ...refsOfRun], {
      cwd: rootDir,
      timeoutMs: 120_000,
    });
    let answered = 0;
    let refusedAnotherWay = false;
    for (const line of result.stdout.split('\n')) {
      const [flag, refspec, summary] = [line.slice(0, 1), ...line.slice(2).split('\t')];
      if (line.slice(1, 2) !== '\t' || !refspec?.startsWith(TAG_REF)) continue;
      answered += 1;
      const name = refspec.slice(TAG_REF.length, refspec.indexOf(':'));
      if (flag === '*') outcome.sent.push(name);
      else if (flag === '!' && summary?.includes('(already exists)')) outcome.exists.push(name);
      else if (flag === '!') refusedAnotherWay = true;
    }
    if (result.code !== 0 && (refusedAnotherWay || answered === 0)) {
      outcome.failed = failureDetail(result);
      // No line for any tag: the remote was not reached — a further run would fail the same way.
      if (answered === 0) break;
    }
  }
  return outcome;
}
