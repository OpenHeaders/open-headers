/**
 * The real runtime's three verbs that take a remote's url from a
 * caller — the check, add, update — on a bound folder that is a real
 * repository, beside a second repository that stands in a folder of the
 * host: the operator names that folder as a remote, anyone else is
 * refused it with git never asked, and a refused ask writes nothing.
 */

import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TreeFolderAsker } from '../../src/workspace-tree/folder-ground';
import { openRuntimeHarness, type RuntimeHarness } from './_runtime-harness';

const run = promisify(execFile);

const OPERATOR: TreeFolderAsker = { operator: true };
const ANOTHER: TreeFolderAsker = { operator: false };
const NETWORK_URL = 'https://openheaders.io/team.git';
const REFUSED = { ok: false, reason: 'url-refused' };

let harness: RuntimeHarness;
let outside: string;
/** A repository that stands in a folder of the host, outside the bound one. */
let standing: string;

const check = (url: string, asker: TreeFolderAsker) => harness.runtime.checkRemoteUrl(harness.workspaceId, url, asker);
const add = (name: string, url: string, asker: TreeFolderAsker) =>
  harness.runtime.addRemote(harness.workspaceId, name, url, asker);
const update = (name: string, patch: { name?: string; url?: string }, asker: TreeFolderAsker) =>
  harness.runtime.updateRemote(harness.workspaceId, name, patch, asker);

async function remotes(): Promise<Array<{ name: string; url: string }>> {
  const listed = await harness.runtime.listRemotes(harness.workspaceId);
  if (!listed.ok) throw new Error(`the remotes could not be listed: ${listed.reason}`);
  return listed.remotes.map(({ name, url }) => ({ name, url }));
}

beforeEach(async () => {
  harness = await openRuntimeHarness();
  outside = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'oh-remote-address-outside-')));
  standing = path.join(outside, 'standing.git');
  await run('git', ['init', '--bare', standing]);
}, 30_000);

afterEach(async () => {
  await harness.dispose();
  await fs.rm(outside, { recursive: true, force: true });
});

describe('a folder of the host as a remote’s url', () => {
  it('is the operator’s to name: the check answers and the remote is written', { timeout: 30_000 }, async () => {
    expect(await check(standing, OPERATOR)).toEqual({ ok: true });
    expect(await check(`file://${standing}`, OPERATOR)).toEqual({ ok: true });
    expect(await add('local', standing, OPERATOR)).toEqual({ ok: true });
    expect(await update('local', { url: `file://${standing}` }, OPERATOR)).toEqual({ ok: true });
    expect(await remotes()).toEqual([{ name: 'local', url: `file://${standing}` }]);
  });

  it('is refused anyone else the same, whether a repository stands there or none', { timeout: 30_000 }, async () => {
    const nothing = path.join(outside, 'nothing-here.git');
    for (const url of [standing, `file://${standing}`, nothing, '../standing.git']) {
      expect(await check(url, ANOTHER)).toEqual(REFUSED);
      expect(await add('local', url, ANOTHER)).toEqual(REFUSED);
    }
    expect(await remotes()).toEqual([]);
  });

  it('leaves a remote as it was on a refused update: no rename lands ahead of the url', {
    timeout: 30_000,
  }, async () => {
    expect(await add('origin', NETWORK_URL, ANOTHER)).toEqual({ ok: true });

    expect(await update('origin', { name: 'moved', url: standing }, ANOTHER)).toEqual(REFUSED);
    expect(await update('origin', { url: 'ext::sh -c id' }, ANOTHER)).toEqual(REFUSED);
    expect(await remotes()).toEqual([{ name: 'origin', url: NETWORK_URL }]);
  });
});

describe('a network address as a remote’s url', () => {
  it('is anyone’s to name, and a rename alone asks nothing of the url it leaves', { timeout: 30_000 }, async () => {
    expect(await add('origin', NETWORK_URL, ANOTHER)).toEqual({ ok: true });
    expect(await update('origin', { url: 'git@openheaders.io:team/other.git' }, ANOTHER)).toEqual({ ok: true });

    // A remote the operator aimed at a folder keeps its url under another caller's rename.
    expect(await add('local', standing, OPERATOR)).toEqual({ ok: true });
    expect(await update('local', { name: 'mirror' }, ANOTHER)).toEqual({ ok: true });
    expect(await remotes()).toEqual([
      { name: 'mirror', url: standing },
      { name: 'origin', url: 'git@openheaders.io:team/other.git' },
    ]);
  });
});
