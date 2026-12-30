/**
 * The blob store's own boundary: it reads, writes and removes nowhere
 * but below its root, whatever id a caller hands it. A workspace's
 * removal purges its blobs by a recursive delete of its folder, so an id
 * that is not one folder of its own must build no path.
 */

import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FileSystemBlobBackend } from '../../src/files/fs-blob-backend';
import { createSqliteSyncPersistence } from '../../src/sync/sqlite-sync-persistence';

const NOT_BELOW_THE_ROOT = 'FileSystemBlobBackend: a name that is not one segment below the blobs root';

const NO_WORKSPACE_FOLDER: ReadonlyArray<readonly [what: string, id: string]> = [
  ['the folder above the root', '..'],
  ['the root itself', '.'],
  ['the empty string', ''],
  ['a path out and back in', '../blobs/ws-team'],
  ["another workspace's folder by a detour", 'ws-other/../ws-team'],
  ['a folder below a workspace', 'ws-team/nested'],
  ['an absolute path', path.join(os.tmpdir(), 'oh-blob-elsewhere')],
];

let dataDir: string;
let persistence: ReturnType<typeof createSqliteSyncPersistence>;
let backend: FileSystemBlobBackend;

async function exists(target: string): Promise<boolean> {
  return fs.stat(target).then(
    () => true,
    () => false,
  );
}

describe("the blob store's boundary", () => {
  beforeEach(async () => {
    dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-blob-boundary-'));
    persistence = createSqliteSyncPersistence({ dbPath: path.join(dataDir, 'oracle.db') });
    backend = new FileSystemBlobBackend({ rootDir: path.join(dataDir, 'blobs'), db: persistence.db });
    await backend.put('ws-team', { blob: new Blob(['kept']), filename: 'kept.txt' });
    await fs.writeFile(path.join(dataDir, 'storage.json'), '{}');
  });

  afterEach(async () => {
    persistence.close();
    await fs.rm(dataDir, { recursive: true, force: true });
  });

  it("clears one workspace's folder and its rows, and nothing beside it", async () => {
    await backend.put('ws-other', { blob: new Blob(['gone']), filename: 'gone.txt' });

    await backend.clearWorkspace('ws-other');

    expect(await exists(path.join(dataDir, 'blobs', 'ws-other'))).toBe(false);
    expect(await backend.list('ws-other')).toEqual([]);
    expect(await backend.list('ws-team')).toHaveLength(1);
    expect(await exists(path.join(dataDir, 'storage.json'))).toBe(true);
  });

  it.each(NO_WORKSPACE_FOLDER)('removes nothing for %s', async (_what, id) => {
    await expect(backend.clearWorkspace(id)).rejects.toThrow(NOT_BELOW_THE_ROOT);

    expect(await exists(path.join(dataDir, 'storage.json'))).toBe(true);
    expect(await exists(path.join(dataDir, 'oracle.db'))).toBe(true);
    expect(await backend.list('ws-team')).toHaveLength(1);
    const [kept] = await backend.list('ws-team');
    expect(await backend.get('ws-team', kept.fileId)).not.toBeNull();
  });

  it.each(NO_WORKSPACE_FOLDER)('writes nothing for %s', async (_what, id) => {
    await expect(backend.put(id, { blob: new Blob(['stray']), filename: 'stray.txt' })).rejects.toThrow(
      NOT_BELOW_THE_ROOT,
    );

    const besideTheStore = (await fs.readdir(dataDir)).filter((name) => !name.startsWith('oracle.db'));
    expect(besideTheStore.sort()).toEqual(['blobs', 'storage.json']);
    expect(await fs.readdir(path.join(dataDir, 'blobs'))).toEqual(['ws-team']);
    expect(await exists(path.join(os.tmpdir(), 'oh-blob-elsewhere'))).toBe(false);
  });

  it('takes the ids a build mints: a UUIDv7 workspace and a file id with its prefix', async () => {
    const workspaceId = '0193b7c2-4a51-7c3e-9d0a-5e6f7a8b9c0d';
    const ref = await backend.put(workspaceId, { blob: new Blob(['payload']), filename: 'payload.bin' });

    expect(ref.fileId.startsWith('file:')).toBe(true);
    expect(await backend.get(workspaceId, ref.fileId)).not.toBeNull();
    expect(await backend.delete(workspaceId, ref.fileId)).toBe(true);
  });
});
