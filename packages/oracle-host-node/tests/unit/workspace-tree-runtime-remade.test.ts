/**
 * The bound folder's follow of an undo, on the REAL runtime (the
 * Permissions plan, section 5). Writes the server did not accept leave
 * the workspace by log surgery and no envelope says so: the folder's
 * files are put back at once on every cadence, the pending draft says
 * the undo wherever it is read, a commit is made at once under `auto`,
 * and an undo that leaves nothing to commit spends the draft. The
 * folder gains no document for what the workspace never held.
 *
 * The draft keeps the undo where the folder cannot be read as clean —
 * git held it as its files were put back, its repo is gone, git is not
 * there — the status is said where the undo moves no file, and a folder
 * being unbound, or whose runtime is being disposed, is left as it
 * stands.
 */

import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { seedCollection } from '@openheaders/core/sync-builders/projections/collection-projection';
import type { Collection } from '@openheaders/core/types';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { undoRefusedWrites } from '@openheaders/oracle/sync/refusal';
import { getOrCreateWorkspaceService, releaseWorkspaceService } from '@openheaders/oracle/sync/service';
import { getActiveWorkspaceId, peekActiveWorkspaceId } from '@openheaders/oracle/workspace/extension-workspace-store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GitRunner } from '../../src/git/git-exec';
import { openRuntimeHarness, type RuntimeHarness, until } from './_runtime-harness';

const UNDO_MESSAGE = 'Undo changes the server did not accept';
/** The undo as a draft says it last: alone, or after the writes beside it. */
const SAYS_THE_UNDO_LAST = /(^U|, u)ndo changes the server did not accept$/;

const REFUSED_UID = 'col0000a';
const REFUSED_FILE = `rules/api-${REFUSED_UID}/_collection.yaml`;
const KEPT_UID = 'col0000b';
const KEPT_FILE = `rules/billing-${KEPT_UID}/_collection.yaml`;
/** The workspace's manifest: it lists the collections in their order, so it moves with each one made or undone. */
const MANIFEST = 'workspace.yaml';

/** The tree watch's quiescence (400 ms after the last write) and its pass, several times over. */
const TREE_AT_REST_MS = 2_000;

/** A machine with no git: every command is answered as a binary that could not be started. */
const gitNotThere: GitRunner = async () => ({ code: -1, stdout: '', stderr: '', spawnFailed: true, timedOut: false });

const collection = (uid: string, name: string): Collection => ({
  schemaVersion: 5,
  uid,
  path: `rules/${name.toLowerCase()}-${uid}`,
  name,
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
});

let harness: RuntimeHarness;

/** The host's hooks as its boot wires them: a committed write reaches the runtime, and the word of a re-make goes to `remade`. */
function wire(remade: (workspaceId: string) => void): void {
  setOracleHostHooks({
    getActiveWorkspaceId,
    peekActiveWorkspaceId,
    broadcastSyncEvent: (event) => harness.runtime.onSyncEvent(event),
    broadcastScopeRemade: remade,
  });
}

async function open(options: Parameters<typeof openRuntimeHarness>[0] = {}): Promise<void> {
  harness = await openRuntimeHarness(options);
  wire((workspaceId) => harness.runtime.onScopeRemade(workspaceId));
}

/** Keeps the word of a re-make from the runtime, for a test to hand it at a moment of its own; answers what was said. */
function holdTheWordOfARemake(): string[] {
  const said: string[] = [];
  wire((workspaceId) => {
    said.push(workspaceId);
  });
  return said;
}

afterEach(async () => {
  await harness.dispose();
});

const isThere = (relative: string, rootDir: string = harness.rootDir): Promise<boolean> =>
  fs.access(path.join(rootDir, ...relative.split('/'))).then(
    () => true,
    () => false,
  );

/** A collection made in a workspace as `maker`'s write; answers the write's ids. */
async function make(
  uid: string,
  name: string,
  maker: 'person' | 'host',
  workspaceId: string = harness.workspaceId,
): Promise<string[]> {
  const service = getOrCreateWorkspaceService(workspaceId);
  try {
    const batch = seedCollection(collection(uid, name), service.context.next({ surfaceId: 'workbench' }));
    expect(await service.oracle.apply(batch, maker)).toMatchObject({ ok: true });
    return batch.mutations.map((envelope) => envelope.mutationId);
  } finally {
    releaseWorkspaceService(workspaceId);
  }
}

/** The person's collection, written to the folder; answers its write's ids. */
async function makeTheRefusedCollection(): Promise<string[]> {
  const ids = await make(REFUSED_UID, 'API', 'person');
  await until('the collection is written to the folder', () => isThere(REFUSED_FILE), 5_000);
  return ids;
}

async function undo(ids: readonly string[], workspaceId: string = harness.workspaceId): Promise<void> {
  const undone = await undoRefusedWrites(workspaceId, ids);
  expect(undone.removed.map((envelope) => envelope.mutationId)).toEqual(ids);
}

/**
 * A pass of the folder's own, asked for now and answered once it has run: behind every pass queued before it, the
 * follow of an undo among them, and it writes nothing to the tree.
 */
async function thePassesQueuedAreOver(): Promise<void> {
  expect(await harness.runtime.fetch(harness.workspaceId)).not.toMatchObject({ reason: 'not-bound' });
}

async function draft(): Promise<string | null> {
  const status = await harness.runtime.gitStatus(harness.workspaceId);
  return status.bound ? status.suggestedMessage : null;
}

/** The draft of the last status the runtime sent unasked; `null` while the last is of no bound folder. */
function draftSent(): string | null {
  const last = harness.frames.at(-1);
  return last?.bound ? last.suggestedMessage : null;
}

const head = (): Promise<string> => harness.git('rev-parse', 'HEAD');
/** Whether the last commit holds `file` — false too while the folder has no commit. */
const committed = (file: string): Promise<boolean> =>
  harness.git('ls-tree', '-r', '--name-only', 'HEAD', '--', file).then(
    (listed) => listed === file,
    () => false,
  );
const subject = (): Promise<string> => harness.git('log', '-1', '--format=%s');

const lockFile = (): string => path.join(harness.rootDir, '.git', 'index.lock');

/** The index's lock as another git process takes it: created exclusively, never over one of the runtime's own passes. */
async function takeTheLockAsAnotherGit(): Promise<void> {
  await until(
    'the index lock free to take',
    async () => {
      try {
        await (await fs.open(lockFile(), 'wx')).close();
        return true;
      } catch {
        return false;
      }
    },
    5_000,
  );
}

describe('a bound folder, after writes the server did not accept are undone', () => {
  beforeEach(() => open());

  it('has its files put back with no commit, and the draft says the undo', { timeout: 30_000 }, async () => {
    const ids = await makeTheRefusedCollection();
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    const seed = await head();

    await undo(ids);

    await until('the collection leaves the folder', async () => !(await isThere(REFUSED_FILE)), 5_000);
    await until('the draft says the undo', async () => (await draft()) === UNDO_MESSAGE, 5_000);
    expect(await harness.git('status', '--porcelain')).toBe(`D ${REFUSED_FILE}\n M ${MANIFEST}`);
    expect(await head()).toBe(seed);
  });

  it('is committed at once under auto, the undo alone in its commit', { timeout: 30_000 }, async () => {
    await harness.runtime.setCommitCadence(harness.workspaceId, 'auto');
    const ids = await makeTheRefusedCollection();
    await until('the write is committed', () => committed(REFUSED_FILE), 10_000);
    const written = await head();

    await undo(ids);

    await until('the undo is committed', async () => (await subject()) === UNDO_MESSAGE, 10_000);
    expect(await harness.git('rev-parse', 'HEAD~1')).toBe(written);
    expect(await harness.git('show', '--format=', '--name-status', 'HEAD')).toBe(`D\t${REFUSED_FILE}\nM\t${MANIFEST}`);
    // The pass brings the index up to its commit after HEAD moves.
    await until('the folder reads clean', async () => (await harness.git('status', '--porcelain')) === '', 5_000);
    expect(await draft()).toBe('Update workspace');
  });

  it('spends the draft where the undo leaves nothing to commit', { timeout: 30_000 }, async () => {
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true });
    const ids = await makeTheRefusedCollection();
    await until('the draft tells of the write', async () => (await draft()) !== 'Update workspace', 5_000);

    await undo(ids);

    await until('the collection leaves the folder', async () => !(await isThere(REFUSED_FILE)), 5_000);
    await until('the draft is spent', async () => (await draft()) === 'Update workspace', 5_000);
    expect(await harness.git('status', '--porcelain')).toBe('');
  });

  it('says the undo after a write still to commit', { timeout: 30_000 }, async () => {
    const ids = await makeTheRefusedCollection();
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    await make(KEPT_UID, 'Billing', 'host');
    await until('the kept collection is written to the folder', () => isThere(KEPT_FILE), 5_000);
    const pending = await draft();
    expect(pending).not.toBe('Update workspace');

    await undo(ids);

    await until(
      'the draft says the write, then the undo',
      async () => (await draft()) === `${pending}, undo changes the server did not accept`,
      5_000,
    );
    expect(await isThere(REFUSED_FILE)).toBe(false);
    expect(await isThere(KEPT_FILE)).toBe(true);
  });

  it('keeps the undo in its draft where git holds the folder as its files are put back', {
    timeout: 30_000,
  }, async () => {
    const ids = await makeTheRefusedCollection();
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    await takeTheLockAsAnotherGit();
    try {
      await undo(ids);
      await thePassesQueuedAreOver();

      // What git held is still in the folder and in its last commit: the folder reads clean, and is not.
      expect(await isThere(REFUSED_FILE)).toBe(true);
      expect(await draft()).toBe(UNDO_MESSAGE);
    } finally {
      await fs.rm(lockFile(), { force: true });
    }
  });

  it('keeps the undo in its draft where its repo is gone', { timeout: 30_000 }, async () => {
    const ids = await makeTheRefusedCollection();
    await fs.rm(path.join(harness.rootDir, '.git'), { recursive: true });
    // A head that is gone reads as a checkout, whose pass spends the draft: it is over before the undo.
    await until(
      'the folder is read with its head gone',
      () => harness.logged.some((line) => line.includes('external checkout reconciled')),
      5_000,
    );

    await undo(ids);
    await thePassesQueuedAreOver();

    expect(await draft()).toBe(UNDO_MESSAGE);
  });

  it('has its status said again where the undo moves no file', { timeout: 30_000 }, async () => {
    await make(REFUSED_UID, 'API', 'host');
    await until('the collection is written to the folder', () => isThere(REFUSED_FILE), 5_000);
    expect(await harness.runtime.commit(harness.workspaceId, 'seed')).toMatchObject({ ok: true, committed: true });
    // The watch's own pass for those files says the status too: it is over before the write to undo.
    await delay(TREE_AT_REST_MS);
    // The collection written again as it stands: the write and its undo move no file.
    const ids = await make(REFUSED_UID, 'API', 'person');
    await until(
      'the status sent tells of the write',
      () => (draftSent() ?? 'Update workspace') !== 'Update workspace',
      5_000,
    );

    await undo(ids);

    await until('the status sent has the draft spent', () => draftSent() === 'Update workspace', 5_000);
    expect(await harness.git('status', '--porcelain')).toBe('');
  });

  it('is left as it stands where the word of the undo comes as it is unbound', { timeout: 30_000 }, async () => {
    const ids = await makeTheRefusedCollection();
    // The watch's own pass for the collection's files is over: nothing else is to write the folder.
    await delay(TREE_AT_REST_MS);
    const said = holdTheWordOfARemake();
    await undo(ids);
    expect(said).toEqual([harness.workspaceId]);

    const unbound = harness.runtime.unbind(harness.workspaceId);
    harness.runtime.onScopeRemade(harness.workspaceId);
    await thePassesQueuedAreOver();

    expect(await unbound).toEqual({ ok: true });
    expect(await isThere(REFUSED_FILE)).toBe(true);
  });

  it('is left as it stands where the word of the undo comes as its runtime is disposed', {
    timeout: 30_000,
  }, async () => {
    const second = await harness.bindAnother('Second workspace');
    const ids = await make(REFUSED_UID, 'API', 'person', second.workspaceId);
    await until('the collection is written to the second folder', () => isThere(REFUSED_FILE, second.rootDir), 5_000);
    await delay(TREE_AT_REST_MS);
    const said = holdTheWordOfARemake();
    await undo(ids, second.workspaceId);
    expect(said).toEqual([second.workspaceId]);

    // The folders close one at a time, the first bound first: the word comes while the second is still open,
    // and the dispose ends behind every pass the second holds.
    const disposed = harness.runtime.dispose();
    harness.runtime.onScopeRemade(second.workspaceId);
    await disposed;

    expect(await isThere(REFUSED_FILE, second.rootDir)).toBe(true);
  });
});

describe('a bound folder on a machine with no git, after writes the server did not accept are undone', () => {
  beforeEach(() => open({ gitRunner: gitNotThere }));

  it('keeps the undo in its draft, with no git to ask what the folder holds', { timeout: 30_000 }, async () => {
    const ids = await makeTheRefusedCollection();

    await undo(ids);
    await thePassesQueuedAreOver();

    expect(await draft()).toMatch(SAYS_THE_UNDO_LAST);
  });
});
