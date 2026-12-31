/**
 * The real runtime's three verbs that take a folder of the host from a
 * caller — bind, adopt (a folder opened as a workspace) and probe — each
 * asked by a caller who is not the host's operator: beneath the folder
 * the host declares the folder is theirs to bind, and anywhere else
 * nothing is read, made or minted; on a host that declares no folder
 * such a caller binds none. The operator's own folder stands where they
 * name it, and for every asker one bound folder never stands inside
 * another. A binding kept from before stays bound, and is said in the
 * host's log.
 */

import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { WORKSPACE_MANIFEST_FILE } from '@openheaders/core/workspace-tree';
import { listWorkspaces, seedWorkspace } from '@openheaders/oracle/workspace/extension-workspace-store';
import { afterEach, describe, expect, it } from 'vitest';
import type { TreeFolderAsker } from '../../src/workspace-tree/folder-ground';
import { createWorkspaceTreeRuntime } from '../../src/workspace-tree/runtime';
import { openRuntimeHarness, type RuntimeHarness } from './_runtime-harness';

const OPERATOR: TreeFolderAsker = { operator: true };
const AN_ADMIN: TreeFolderAsker = { operator: false };

const SOMEONE_ELSES_UID = 'wsel000b';
const SOMEONE_ELSES_MANIFEST = `schemaVersion: 5\nuid: ${SOMEONE_ELSES_UID}\nname: Someone else's\n`;

let harness: RuntimeHarness;
const scratch: string[] = [];

afterEach(async () => {
  await harness.dispose();
  for (const dir of scratch.splice(0)) await fs.rm(dir, { recursive: true, force: true });
});

/** A server's disk: its data folder with its store in it, and the folder it declares for workspaces. */
async function serversDisk(): Promise<{ dataDir: string; foldersRoot: string }> {
  const disk = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-ground-')));
  scratch.push(disk);
  const dataDir = path.join(disk, 'data');
  const foldersRoot = path.join(dataDir, 'workspaces');
  await fs.mkdir(foldersRoot, { recursive: true });
  await fs.writeFile(path.join(dataDir, 'oracle.db'), 'the store');
  return { dataDir, foldersRoot };
}

const stands = (target: string): Promise<boolean> =>
  fs.lstat(target).then(
    () => true,
    () => false,
  );

const unbound = async (name: string): Promise<string> => (await seedWorkspace({ name })).id;

describe('on a host that declares a folder for workspaces, a caller who is not its operator', () => {
  it('binds a workspace beneath it: the folder is made, and kept as the bound one', { timeout: 30_000 }, async () => {
    const { foldersRoot } = await serversDisk();
    harness = await openRuntimeHarness({ foldersRoot });
    const workspaceId = await unbound('Payments');
    const folder = path.join(foldersRoot, 'acme', 'payments');

    expect(await harness.runtime.bind(workspaceId, folder, AN_ADMIN)).toMatchObject({ ok: true, initialized: true });
    expect(harness.runtime.list()).toContainEqual({ workspaceId, rootDir: folder });
    expect(await stands(path.join(folder, WORKSPACE_MANIFEST_FILE))).toBe(true);
  });

  it('is refused the host’s own data folder: nothing is written there and no binding is kept', {
    timeout: 30_000,
  }, async () => {
    const { dataDir, foldersRoot } = await serversDisk();
    harness = await openRuntimeHarness({ foldersRoot });
    const workspaceId = await unbound('Payments');

    expect(await harness.runtime.bind(workspaceId, dataDir, AN_ADMIN)).toEqual({
      ok: false,
      reason: 'folder-refused',
      folder: { why: 'outside-root', root: foldersRoot },
    });
    expect((await fs.readdir(dataDir)).sort()).toEqual(['oracle.db', 'workspaces']);
    expect(harness.runtime.list().map((record) => record.workspaceId)).toEqual([harness.workspaceId]);
  });

  it('is refused a folder that is not there outside it: the folder is not made', { timeout: 30_000 }, async () => {
    const { dataDir, foldersRoot } = await serversDisk();
    harness = await openRuntimeHarness({ foldersRoot });
    const outside = path.join(dataDir, 'made-by-a-bind');

    expect(await harness.runtime.bind(await unbound('Payments'), outside, AN_ADMIN)).toMatchObject({
      ok: false,
      reason: 'folder-refused',
    });
    expect(await stands(outside)).toBe(false);
  });

  it('is refused a folder inside another bound folder’s git directory, and inside the bound folder', {
    timeout: 30_000,
  }, async () => {
    const { foldersRoot } = await serversDisk();
    harness = await openRuntimeHarness({ foldersRoot });
    const outer = path.join(foldersRoot, 'orders');
    expect(await harness.runtime.bind(await unbound('Orders'), outer, AN_ADMIN)).toMatchObject({ ok: true });
    const workspaceId = await unbound('Payments');

    expect(await harness.runtime.bind(workspaceId, path.join(outer, '.git', 'hooks'), AN_ADMIN)).toEqual({
      ok: false,
      reason: 'folder-refused',
      folder: { why: 'reserved-name' },
    });
    expect(await harness.runtime.bind(workspaceId, path.join(outer, 'inner'), AN_ADMIN)).toEqual({
      ok: false,
      reason: 'folder-refused',
      folder: { why: 'overlaps-binding' },
    });
    expect(await stands(path.join(outer, '.git', 'hooks', WORKSPACE_MANIFEST_FILE))).toBe(false);
    expect(await stands(path.join(outer, 'inner'))).toBe(false);
  });

  it('a probe outside it says the refusal and nothing of the folder — one that holds a workspace included', {
    timeout: 30_000,
  }, async () => {
    const { dataDir, foldersRoot } = await serversDisk();
    harness = await openRuntimeHarness({ foldersRoot });
    const refused = { present: false, refused: { why: 'outside-root', root: foldersRoot } };

    // The harness's own folder holds a manifest, and stands outside the declared folder.
    expect(await harness.runtime.probe(harness.rootDir, AN_ADMIN)).toEqual(refused);
    expect(await harness.runtime.probe(path.join(dataDir, 'not-there'), AN_ADMIN)).toEqual(refused);
    expect(await harness.runtime.probe(path.join(foldersRoot, 'new'), AN_ADMIN)).toEqual({
      present: false,
      missingFolder: path.join(foldersRoot, 'new'),
    });
  });

  it('opens no folder outside it as a workspace: none is minted, and the folder is left as it was', {
    timeout: 30_000,
  }, async () => {
    const { dataDir, foldersRoot } = await serversDisk();
    harness = await openRuntimeHarness({ foldersRoot });
    const folder = path.join(dataDir, 'a-clone');
    await fs.mkdir(folder);
    await fs.writeFile(path.join(folder, WORKSPACE_MANIFEST_FILE), SOMEONE_ELSES_MANIFEST);
    const known = listWorkspaces().map((workspace) => workspace.id);

    expect(await harness.runtime.adopt(folder, AN_ADMIN)).toEqual({
      ok: false,
      reason: 'folder-refused',
      folder: { why: 'outside-root', root: foldersRoot },
    });
    expect(listWorkspaces().map((workspace) => workspace.id)).toEqual(known);
    expect(await fs.readdir(folder)).toEqual([WORKSPACE_MANIFEST_FILE]);
  });

  it('opens a folder beneath it as a workspace', { timeout: 30_000 }, async () => {
    const { foldersRoot } = await serversDisk();
    harness = await openRuntimeHarness({ foldersRoot });
    const folder = path.join(foldersRoot, 'a-clone');
    await fs.mkdir(folder);
    await fs.writeFile(path.join(folder, WORKSPACE_MANIFEST_FILE), SOMEONE_ELSES_MANIFEST);

    expect(await harness.runtime.adopt(folder, AN_ADMIN)).toMatchObject({ ok: true, workspaceId: SOMEONE_ELSES_UID });
    expect(harness.runtime.list()).toContainEqual({ workspaceId: SOMEONE_ELSES_UID, rootDir: folder, adopted: true });
  });
});

describe('on a host that declares no folder for workspaces', () => {
  it('a caller who is not its operator binds, opens and probes no folder', { timeout: 30_000 }, async () => {
    harness = await openRuntimeHarness();
    const { dataDir } = await serversDisk();
    const folder = path.join(dataDir, 'team');
    const refusal = { why: 'no-root' };

    expect(await harness.runtime.bind(await unbound('Payments'), folder, AN_ADMIN)).toEqual({
      ok: false,
      reason: 'folder-refused',
      folder: refusal,
    });
    expect(await harness.runtime.adopt(harness.rootDir, AN_ADMIN)).toEqual({
      ok: false,
      reason: 'folder-refused',
      folder: refusal,
    });
    expect(await harness.runtime.probe(harness.rootDir, AN_ADMIN)).toEqual({ present: false, refused: refusal });
    expect(await stands(folder)).toBe(false);
  });

  it('its operator binds any folder, and probes one', { timeout: 30_000 }, async () => {
    harness = await openRuntimeHarness();
    const { dataDir } = await serversDisk();
    const folder = path.join(dataDir, 'team');

    expect(await harness.runtime.probe(folder, OPERATOR)).toEqual({ present: false, missingFolder: folder });
    expect(await harness.runtime.bind(await unbound('Payments'), folder, OPERATOR)).toMatchObject({ ok: true });
  });
});

describe('for every asker, the operator included', () => {
  it('a folder inside a bound one, and the bound one itself, bind no second workspace', {
    timeout: 30_000,
  }, async () => {
    harness = await openRuntimeHarness();
    const workspaceId = await unbound('Payments');
    const refused = { ok: false, reason: 'folder-refused', folder: { why: 'overlaps-binding' } };

    expect(await harness.runtime.bind(workspaceId, path.join(harness.rootDir, 'inner'), OPERATOR)).toEqual(refused);
    expect(await harness.runtime.bind(workspaceId, harness.rootDir, OPERATOR)).toEqual(refused);
    expect(await harness.runtime.bind(workspaceId, path.dirname(harness.rootDir), OPERATOR)).toEqual(refused);
    expect(await harness.runtime.probe(path.join(harness.rootDir, 'inner'), OPERATOR)).toEqual({
      present: false,
      refused: { why: 'overlaps-binding' },
    });
    expect(await stands(path.join(harness.rootDir, 'inner'))).toBe(false);
  });

  it('a workspace already bound is said to be so before its folder is asked about', { timeout: 30_000 }, async () => {
    harness = await openRuntimeHarness();
    expect(await harness.runtime.bind(harness.workspaceId, harness.rootDir, OPERATOR)).toEqual({
      ok: false,
      reason: 'already-bound',
    });
  });
});

describe('a binding kept from before the host declared its folder', () => {
  it('stays bound at the next start, and the host’s log says where it stands', { timeout: 30_000 }, async () => {
    harness = await openRuntimeHarness();
    const { foldersRoot } = await serversDisk();
    await harness.runtime.dispose();

    const restarted = createWorkspaceTreeRuntime({ hostId: 'host-harness', foldersRoot });
    try {
      await restarted.start();
      expect(restarted.list()).toEqual([{ workspaceId: harness.workspaceId, rootDir: harness.rootDir }]);
      expect(restarted.openCount()).toBe(1);
      expect(harness.logged.filter((line) => line.includes('stands outside the folder for workspaces'))).toEqual([
        expect.stringContaining(harness.rootDir),
      ]);
    } finally {
      await restarted.dispose();
    }
  });
});
