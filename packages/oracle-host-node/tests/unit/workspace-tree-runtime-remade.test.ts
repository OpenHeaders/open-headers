/**
 * The bound folder's follow of an undo, on the REAL runtime (the
 * Permissions plan, section 5). Writes the server did not accept leave
 * the workspace by log surgery and no envelope says so: the folder's
 * files are put back at once on every cadence, the pending draft says
 * the undo wherever it is read, a commit is made at once under `auto`,
 * and an undo that leaves nothing to commit spends the draft. The
 * folder gains no document for what the workspace never held.
 */

import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { seedCollection } from '@openheaders/core/sync-builders/projections/collection-projection';
import type { Collection } from '@openheaders/core/types';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { undoRefusedWrites } from '@openheaders/oracle/sync/refusal';
import { getOrCreateWorkspaceService, releaseWorkspaceService } from '@openheaders/oracle/sync/service';
import { getActiveWorkspaceId, peekActiveWorkspaceId } from '@openheaders/oracle/workspace/extension-workspace-store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openRuntimeHarness, type RuntimeHarness, until } from './_runtime-harness';

const UNDO_MESSAGE = 'Undo changes the server did not accept';

const REFUSED_UID = 'col0000a';
const REFUSED_FILE = `rules/api-${REFUSED_UID}/_collection.yaml`;
const KEPT_UID = 'col0000b';
const KEPT_FILE = `rules/billing-${KEPT_UID}/_collection.yaml`;
/** The workspace's manifest: it lists the collections in their order, so it moves with each one made or undone. */
const MANIFEST = 'workspace.yaml';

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

beforeEach(async () => {
  harness = await openRuntimeHarness();
  // As the host's boot wires them: a committed write and a re-make each reach the runtime.
  setOracleHostHooks({
    getActiveWorkspaceId,
    peekActiveWorkspaceId,
    broadcastSyncEvent: (event) => harness.runtime.onSyncEvent(event),
    broadcastScopeRemade: (workspaceId) => harness.runtime.onScopeRemade(workspaceId),
  });
});

afterEach(async () => {
  await harness.dispose();
});

const isThere = (relative: string): Promise<boolean> =>
  fs.access(path.join(harness.rootDir, ...relative.split('/'))).then(
    () => true,
    () => false,
  );

/** A collection made in the workspace as `maker`'s write; answers the write's ids. */
async function make(uid: string, name: string, maker: 'person' | 'host'): Promise<string[]> {
  const service = getOrCreateWorkspaceService(harness.workspaceId);
  try {
    const batch = seedCollection(collection(uid, name), service.context.next({ surfaceId: 'workbench' }));
    expect(await service.oracle.apply(batch, maker)).toMatchObject({ ok: true });
    return batch.mutations.map((envelope) => envelope.mutationId);
  } finally {
    releaseWorkspaceService(harness.workspaceId);
  }
}

/** The person's collection, written to the folder; answers its write's ids. */
async function makeTheRefusedCollection(): Promise<string[]> {
  const ids = await make(REFUSED_UID, 'API', 'person');
  await until('the collection is written to the folder', () => isThere(REFUSED_FILE), 5_000);
  return ids;
}

async function undo(ids: readonly string[]): Promise<void> {
  const undone = await undoRefusedWrites(harness.workspaceId, ids);
  expect(undone.removed.map((envelope) => envelope.mutationId)).toEqual(ids);
}

async function draft(): Promise<string | null> {
  const status = await harness.runtime.gitStatus(harness.workspaceId);
  return status.bound ? status.suggestedMessage : null;
}

const head = (): Promise<string> => harness.git('rev-parse', 'HEAD');
/** Whether the last commit holds `file` — false too while the folder has no commit. */
const committed = (file: string): Promise<boolean> =>
  harness.git('ls-tree', '-r', '--name-only', 'HEAD', '--', file).then(
    (listed) => listed === file,
    () => false,
  );
const subject = (): Promise<string> => harness.git('log', '-1', '--format=%s');

describe('a bound folder, after writes the server did not accept are undone', () => {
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
});
