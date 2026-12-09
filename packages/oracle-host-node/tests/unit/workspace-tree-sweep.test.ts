/**
 * Tree-wins sweep on a real (tmp) filesystem — the §11.2 cold-boot
 * contract: close-app → vim-edit → reopen, and the edit wins.
 *
 * Also pins the three-way discipline the hashed baseline buys:
 *   - a stale materialization (engine ahead, file untouched) never
 *     synthesizes reverting batches;
 *   - the materializer's rung-2 write guard never stomps a hand edit
 *     the sweep hasn't ingested;
 *   - deletions only fire for files the materializer wrote;
 *   - after ingest + re-baseline, the next flush normalizes the
 *     hand-edited formatting to canonical bytes.
 */

import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { SPEC_RULES_TEXT_MAX_LENGTH } from '@openheaders/core/schemas';
import type { MutatorContext } from '@openheaders/core/sync';
import type { EmissionBatch } from '@openheaders/core/sync-builders/mutations/workspace-import-emission';
import type { Collection, Folder, Mock, Rule, Spec, Workspace } from '@openheaders/core/types';
import {
  applyTreeOrder,
  SPEC_RULES_FILE,
  TREE_FILE_MAX_BYTES,
  type WorkspaceTreeState,
} from '@openheaders/core/workspace-tree';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readTreeIssueRows } from '../../src/workspace-tree/issue-rows';
import { WorkspaceTreeMaterializer } from '../../src/workspace-tree/materializer';
import { readMaterializedIndex } from '../../src/workspace-tree/sidecar';
import { sweepWorkspaceTree } from '../../src/workspace-tree/sweep';

const ORG_ID = '019637a2-7b9a-7b9a-8b9a-1234567890ab';

function makeWorkspace(): Workspace {
  return { schemaVersion: 5, uid: 'wsaaaaaa', name: 'Probe Workspace', orgId: ORG_ID };
}

function makeRule(uid: string, name: string): Rule {
  return {
    schemaVersion: 5,
    uid,
    path: `${API.path}/${name.toLowerCase().replace(/\s+/g, '-')}-${uid}`,
    name,
    type: 'block',
    enabled: true,
    conditions: [],
    action: {},
  } as Rule;
}

function makeCollection(uid: string, name: string): Collection {
  return {
    schemaVersion: 5,
    uid,
    path: `rules/${name.toLowerCase()}-${uid}`,
    name,
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
  };
}

/** The collection every `makeRule` rule is in — a leaf is of the tree only inside a container. */
const API = makeCollection('colapi00', 'Api');

function makeFolder(uid: string, name: string, parentPath: string): Folder {
  return { schemaVersion: 5, uid, path: `${parentPath}/${name.toLowerCase()}-${uid}`, name };
}

function ruleUnder(uid: string, name: string, parentPath: string): Rule {
  return { ...makeRule(uid, name), path: `${parentPath}/${name.toLowerCase().replace(/\s+/g, '-')}-${uid}` } as Rule;
}

function emptyState(): WorkspaceTreeState {
  return {
    workspace: makeWorkspace(),
    rules: [],
    collections: [API],
    folders: [],
    requests: [],
    grpcRequests: [],
    websocketRequests: [],
    mqttRequests: [],
    graphqlRequests: [],
    requestCollections: [],
    requestFolders: [],
    templates: [],
    templateCollections: [],
    templateFolders: [],
    environments: [],
    workspaceVariables: null,
    vault: null,
    trustedRoots: null,
    specRules: null,
    specs: [],
    mocks: [],
    liveWorkflows: [],
    liveVariables: [],
  };
}

let tmpDir: string;
let state: WorkspaceTreeState;
let hlcMs: number;
/** The uids the engine holds deleted. */
let deleted: Set<string>;

const nextCtx = (): MutatorContext => {
  hlcMs += 1_000;
  return {
    workspaceId: 'wsaaaaaa',
    orgId: ORG_ID,
    hlc: { physicalMs: hlcMs, logical: 0, nodeId: 'node-tree' },
    surfaceId: 'tree',
    deviceId: 'device-a',
  };
};

function makeMaterializer(): WorkspaceTreeMaterializer {
  return new WorkspaceTreeMaterializer({ rootDir: tmpDir, readSnapshot: async () => ({ state }) });
}

/** `gitWriting` answers, as each watch is opened, whether the stretch it watches meets git's writing. */
async function runSweep(
  applied: EmissionBatch[],
  gitWriting?: boolean | (() => boolean),
  settledReading?: string,
): Promise<Awaited<ReturnType<typeof sweepWorkspaceTree>>> {
  const meets = typeof gitWriting === 'function' ? gitWriting : () => gitWriting === true;
  return sweepWorkspaceTree({
    rootDir: tmpDir,
    workspaceUid: 'wsaaaaaa',
    snapshot: state,
    nextCtx,
    liveSetEntries: () => [],
    apply: async (batches) => {
      applied.push(...batches);
    },
    isDeleted: (_type, id) => deleted.has(id),
    ...(gitWriting !== undefined
      ? {
          watchTreeWrites: async () => {
            const met = meets();
            return { met: async () => met };
          },
        }
      : {}),
    ...(settledReading !== undefined ? { settledReading } : {}),
  });
}

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-sweep-'));
  state = emptyState();
  hlcMs = 1_000;
  deleted = new Set();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await fs.rm(tmpDir, { recursive: true, force: true });
});

const posixOnly = it.runIf(process.platform !== 'win32');

/**
 * `fs.open` answering the system's `code` for the paths `refused` picks
 * — a file another program holds (`EBUSY`), one denied (`EPERM` on
 * Windows), one gone since it was listed. Every open is kept on the spy.
 */
function refuseOpen(code: string, refused: (filePath: string) => boolean) {
  const open = fs.open.bind(fs);
  return vi
    .spyOn(fs, 'open')
    .mockImplementation((...args: Parameters<typeof fs.open>) =>
      refused(String(args[0])) ? Promise.reject(Object.assign(new Error(code), { code })) : open(...args),
    );
}

const RULE_FILE = `${API.path}/block-probes-aaaaaaaa/rule.yaml`;
const HAND_RULE_YAML =
  'schemaVersion: 5\nuid: cccccccc\nname: Hand made\ntype: block\nenabled: true\nconditions: []\naction: {}\n';
const NOT_CONTAINED = 'rule inside no collection or folder of the workspace — skipped';

async function writeByHand(relative: string, text: string): Promise<void> {
  const target = path.join(tmpDir, ...relative.split('/'));
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, text, 'utf-8');
}

describe('sweepWorkspaceTree', () => {
  it('close-app → vim-edit → reopen: the hand edit wins', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();

    const ruleFile = path.join(tmpDir, ...RULE_FILE.split('/'));
    const yaml = await fs.readFile(ruleFile, 'utf-8');
    await fs.writeFile(ruleFile, yaml.replace('name: Block probes', 'name: Block probes (vim)'), 'utf-8');

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.changed).toBe(1);
    expect(applied).toHaveLength(1);
    expect(applied[0].batch.mutations.map((m) => m.body)).toContainEqual({
      kind: 'setField',
      type: 'rule',
      id: 'aaaaaaaa',
      path: 'name',
      value: 'Block probes (vim)',
    });
  });

  it('after ingest, the next flush normalizes the hand-edited file to canonical bytes', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    const materializer = makeMaterializer();
    await materializer.flush();
    const ruleFile = path.join(tmpDir, ...RULE_FILE.split('/'));
    const canonical = await fs.readFile(ruleFile, 'utf-8');
    // Hand edit with non-canonical spacing.
    await fs.writeFile(
      ruleFile,
      `${canonical.replace('name: Block probes', "name: 'Block probes (vim)'")}\n\n`,
      'utf-8',
    );

    const applied: EmissionBatch[] = [];
    await runSweep(applied);
    // Simulate the engine having applied the sweep's batches (a name
    // setField — the mutator-maintained path is untouched).
    state.rules = [{ ...state.rules[0], name: 'Block probes (vim)' } as Rule];

    const pass = await materializer.flush();
    expect(pass.written).toContain(RULE_FILE);
    const normalized = await fs.readFile(ruleFile, 'utf-8');
    expect(normalized).toContain('name: Block probes (vim)');
    expect(normalized.endsWith('\n\n')).toBe(false);

    // Converged: a second sweep sees no external input.
    const applied2: EmissionBatch[] = [];
    const second = await runSweep(applied2);
    expect(second.ok && second.changed === 0 && applied2.length === 0).toBe(true);
  });

  it('a stale materialization (engine ahead, file untouched) synthesizes nothing', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();
    // Engine moves ahead; the tree still holds the old bytes.
    state.rules = [makeRule('aaaaaaaa', 'Block probes (engine edit)')];

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result.ok).toBe(true);
    expect(applied).toHaveLength(0);
  });

  it('the materializer never stomps a hand edit the sweep has not ingested', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    const materializer = makeMaterializer();
    await materializer.flush();

    const ruleFile = path.join(tmpDir, ...RULE_FILE.split('/'));
    const yaml = await fs.readFile(ruleFile, 'utf-8');
    const edited = yaml.replace('name: Block probes', 'name: Block probes (vim)');
    await fs.writeFile(ruleFile, edited, 'utf-8');

    // Engine also moved — without the guard this pass would overwrite
    // the pending hand edit with the engine value.
    state.rules = [makeRule('aaaaaaaa', 'Block probes (engine edit)')];
    await materializer.flush();
    await expect(fs.readFile(ruleFile, 'utf-8')).resolves.toBe(edited);
  });

  it('an externally deleted materialized file tombstones; an unmaterialized entity does not', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();
    await fs.rm(path.join(tmpDir, ...RULE_FILE.split('/')));
    // A second engine entity the tree never held.
    state.rules.push(makeRule('bbbbbbbb', 'Delay probes'));

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result.ok).toBe(true);
    expect(applied).toHaveLength(1);
    expect(applied[0].batch.mutations.map((m) => m.body)).toMatchObject([
      { kind: 'removeFromSet', type: 'collection', id: API.uid, path: 'items', itemId: 'aaaaaaaa' },
      { kind: 'delete', type: 'rule', id: 'aaaaaaaa' },
    ]);
  });

  it('a hand delete met by a flush before its sweep is still a tombstone', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    const materializer = makeMaterializer();
    await materializer.flush();
    const ruleFile = path.join(tmpDir, ...RULE_FILE.split('/'));
    await fs.rm(ruleFile);

    await materializer.flush();
    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result.ok && result.removed === 1).toBe(true);
    expect(applied).toHaveLength(1);
    expect(applied[0].batch.mutations.map((m) => m.body)).toMatchObject([
      { kind: 'removeFromSet', type: 'collection', id: API.uid, path: 'items', itemId: 'aaaaaaaa' },
      { kind: 'delete', type: 'rule', id: 'aaaaaaaa' },
    ]);
    await expect(fs.access(ruleFile)).rejects.toThrow();
  });

  it('a file back under a uid the engine deleted restores it: its create marked, the file on the baseline, left by the flush', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes'), makeRule('bbbbbbbb', 'Delay probes')];
    const materializer = makeMaterializer();
    await materializer.flush();
    const ruleFile = path.join(tmpDir, ...RULE_FILE.split('/'));
    const yaml = await fs.readFile(ruleFile, 'utf-8');

    // Deleted in the engine, its file removed by the flush — then the file returns, as a checkout brings it.
    state.rules = [state.rules[1]];
    expect((await materializer.flush()).deleted).toEqual([RULE_FILE]);
    deleted.add('aaaaaaaa');
    await fs.mkdir(path.dirname(ruleFile), { recursive: true });
    await fs.writeFile(ruleFile, yaml, 'utf-8');

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({ ok: true, applied: 1, changed: 1, issues: [] });
    expect(applied.map((entry) => entry.label)).toEqual(['rule:aaaaaaaa (create)']);
    expect(applied[0].batch.mutations[0].body).toMatchObject({ kind: 'create', id: 'aaaaaaaa', restore: true });
    expect((await readMaterializedIndex(tmpDir))[RULE_FILE]).toBeDefined();

    // The engine holds it again, and the flush leaves the file as it returned.
    deleted.delete('aaaaaaaa');
    state.rules = [makeRule('aaaaaaaa', 'Block probes'), ...state.rules];
    expect((await materializer.flush()).deleted).toEqual([]);
    await expect(fs.readFile(ruleFile, 'utf-8')).resolves.toBe(yaml);

    const again: EmissionBatch[] = [];
    expect(await runSweep(again)).toMatchObject({ ok: true, applied: 0, issues: [] });
    expect(again).toEqual([]);
  });

  it('a hand-deleted manifest refuses the sweep and is authored again by the flush after it', async () => {
    const materializer = makeMaterializer();
    await materializer.flush();
    const manifest = path.join(tmpDir, 'workspace.yaml');
    const canonical = await fs.readFile(manifest, 'utf-8');
    await fs.rm(manifest);

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('unreadable-manifest');
    expect(applied).toHaveLength(0);

    const pass = await materializer.flush();
    expect(pass.written).toEqual(['workspace.yaml']);
    await expect(fs.readFile(manifest, 'utf-8')).resolves.toBe(canonical);
  });

  it('a file gone while git wrote the tree concludes nothing; read at rest it is a tombstone', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes'), makeRule('bbbbbbbb', 'Delay probes')];
    await makeMaterializer().flush();
    const baseline = await readMaterializedIndex(tmpDir);
    await fs.rm(path.join(tmpDir, ...RULE_FILE.split('/')));
    const other = path.join(tmpDir, ...API.path.split('/'), 'delay-probes-bbbbbbbb', 'rule.yaml');
    const yaml = await fs.readFile(other, 'utf-8');
    await fs.writeFile(other, yaml.replace('name: Delay probes', 'name: Delay probes (vim)'), 'utf-8');

    const applied: EmissionBatch[] = [];
    const held = await runSweep(applied, true);
    expect(held).toEqual({
      ok: true,
      applied: 0,
      changed: 0,
      removed: 0,
      issues: [],
      kept: [],
      held: { files: 2, reading: expect.any(String) },
    });
    expect(applied).toHaveLength(0);
    expect(await readMaterializedIndex(tmpDir)).toEqual(baseline);

    const atRest = await runSweep(applied, false);
    expect(atRest).toMatchObject({ ok: true, changed: 1, removed: 1 });
    expect(atRest.ok && atRest.held).toBeUndefined();
    expect(applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body.kind))).toContain('delete');
  });

  it('a change read while git wrote the tree concludes nothing, until a reading that agrees with one before it', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();
    const baseline = await readMaterializedIndex(tmpDir);
    const ruleFile = path.join(tmpDir, ...RULE_FILE.split('/'));
    const yaml = await fs.readFile(ruleFile, 'utf-8');
    await fs.writeFile(ruleFile, yaml.replace('name: Block probes', 'name: Block probes (vim)'), 'utf-8');

    const applied: EmissionBatch[] = [];
    const first = await runSweep(applied, true);
    expect(first).toEqual({
      ok: true,
      applied: 0,
      changed: 0,
      removed: 0,
      issues: [],
      kept: [],
      held: { files: 1, reading: expect.any(String) },
    });
    const firstReading = first.ok ? first.held?.reading : undefined;

    // The file moved on — git wrote more of it: the reading before it does not settle this one.
    await fs.writeFile(ruleFile, yaml.replace('name: Block probes', 'name: Block probes (vim, whole)'), 'utf-8');
    const second = await runSweep(applied, true, firstReading);
    const secondReading = second.ok ? second.held?.reading : undefined;
    expect(secondReading).toBeTypeOf('string');
    expect(secondReading).not.toBe(firstReading);
    expect(applied).toHaveLength(0);
    expect(await readMaterializedIndex(tmpDir)).toEqual(baseline);

    // Read the same again: a lock nobody gives up writes no file, and the tree is concluded under it.
    const settled = await runSweep(applied, true, secondReading);
    expect(settled).toMatchObject({ ok: true, changed: 1, removed: 0 });
    expect(settled.ok && settled.held).toBeUndefined();
    expect(applied).toHaveLength(1);
  });

  it('a file of the user’s own beside a manifest alone concludes nothing and holds nothing while git writes the tree', async () => {
    await makeMaterializer().flush();
    await writeByHand(`${API.path}/notes.md`, '# mine\n');

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied, true);
    expect(result).toMatchObject({ ok: true, applied: 0, changed: 1, removed: 0 });
    expect(result.ok && result.held).toBeUndefined();
  });

  it('a reading that met a command since ended is taken again at once', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();
    const ruleFile = path.join(tmpDir, ...RULE_FILE.split('/'));
    const yaml = await fs.readFile(ruleFile, 'utf-8');
    await fs.writeFile(ruleFile, yaml.replace('name: Block probes', 'name: Block probes (vim)'), 'utf-8');

    // The first reading's watch meets git; the look after it and the reading after that do not.
    let watches = 0;
    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied, () => {
      watches += 1;
      return watches === 1;
    });
    expect(watches).toBe(3);
    expect(result).toMatchObject({ ok: true, changed: 1, removed: 0 });
    expect(result.ok && result.held).toBeUndefined();
    expect(applied).toHaveLength(1);
  });

  it('the third reading in a row that met a command since ended goes back to the owner', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();
    const ruleFile = path.join(tmpDir, ...RULE_FILE.split('/'));
    const yaml = await fs.readFile(ruleFile, 'utf-8');
    await fs.writeFile(ruleFile, yaml.replace('name: Block probes', 'name: Block probes (vim)'), 'utf-8');

    // Every reading's watch meets git, every look after one does not: three readings, two looks.
    let watches = 0;
    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied, () => {
      watches += 1;
      return watches % 2 === 1;
    });
    expect(watches).toBe(5);
    expect(result).toMatchObject({ ok: true, held: { files: 1 } });
    expect(applied).toHaveLength(0);
  });

  it('a manifest gone while git wrote the tree is held, its baseline entry kept', async () => {
    await makeMaterializer().flush();
    const baseline = await readMaterializedIndex(tmpDir);
    await fs.rm(path.join(tmpDir, 'workspace.yaml'));

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied, true);
    expect(result).toMatchObject({ ok: true, held: { files: 1 } });
    expect(await readMaterializedIndex(tmpDir)).toEqual(baseline);
  });

  it('a manifest that does not read while git wrote the tree is held; read at rest the sweep is refused', async () => {
    await makeMaterializer().flush();
    await fs.writeFile(path.join(tmpDir, 'workspace.yaml'), 'schemaVersion: 5\n', 'utf-8');

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied, true)).toMatchObject({ ok: true, held: { files: 1 } });
    expect(await runSweep(applied, false)).toMatchObject({ ok: false, reason: 'unreadable-manifest' });
  });

  it('a listed file gone at its read is gone: at rest, a tombstone', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();
    refuseOpen('ENOENT', (filePath) => filePath.endsWith('rule.yaml'));

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({ ok: true, removed: 1, issues: [] });
    expect(applied.map((entry) => entry.label)).toEqual(['rule:aaaaaaaa (delete)']);
  });

  it('a hand-added entity file seeds through the pipeline', async () => {
    await makeMaterializer().flush();
    const handRule = makeRule('cccccccc', 'Hand made');
    const dir = path.join(tmpDir, ...API.path.split('/'), 'hand-made-cccccccc');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(
      path.join(dir, 'rule.yaml'),
      [
        'schemaVersion: 5',
        'uid: cccccccc',
        'name: Hand made',
        'type: block',
        'enabled: true',
        'conditions: []',
        'action: {}',
        '',
      ].join('\n'),
      'utf-8',
    );
    void handRule;

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result.ok).toBe(true);
    expect(applied).toHaveLength(1);
    expect(applied[0].batch.mutations[0].body.kind).toBe('create');
    expect(applied[0].batch.mutations.map((m) => m.body)).toContainEqual(
      expect.objectContaining({ kind: 'addToSet', type: 'collection', id: API.uid, path: 'items', itemId: 'cccccccc' }),
    );
  });

  it('a leaf file in no collection or folder is not taken in: a row, the file off the baseline, left by the flush', async () => {
    const materializer = makeMaterializer();
    await materializer.flush();
    const stray = 'rules/hand-made-cccccccc/rule.yaml';
    const strayFile = path.join(tmpDir, ...stray.split('/'));
    const yaml =
      'schemaVersion: 5\nuid: cccccccc\nname: Hand made\ntype: block\nenabled: true\nconditions: []\naction: {}\n';
    await fs.mkdir(path.dirname(strayFile), { recursive: true });
    await fs.writeFile(strayFile, yaml, 'utf-8');

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({
      ok: true,
      applied: 0,
      changed: 1,
      issues: [{ path: stray, message: 'rule in no collection or folder — skipped' }],
    });
    expect(applied).toEqual([]);
    expect((await readMaterializedIndex(tmpDir))[stray]).toBeUndefined();

    const pass = await materializer.flush();
    expect([pass.written, pass.deleted]).toEqual([[], []]);
    await expect(fs.readFile(strayFile, 'utf-8')).resolves.toBe(yaml);
  });

  it("the engine's own leaf at a tree's root raises no row while its bytes are the baseline's, and one once edited by hand", async () => {
    state.collections = [];
    state.rules = [ruleUnder('aaaaaaaa', 'Old client', 'rules')];
    await makeMaterializer().flush();
    const own = 'rules/old-client-aaaaaaaa/rule.yaml';
    const ownFile = path.join(tmpDir, ...own.split('/'));
    const written = await fs.readFile(ownFile, 'utf-8');

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({ ok: true, applied: 0, changed: 0, issues: [] });

    await fs.writeFile(ownFile, written.replace('name: Old client', 'name: Old client (vim)'), 'utf-8');
    expect(await runSweep(applied)).toMatchObject({
      ok: true,
      applied: 0,
      changed: 1,
      issues: [{ path: own, message: 'rule in no collection or folder — skipped' }],
    });
    expect(applied).toEqual([]);
  });

  it("a held collection's manifest removed by hand while its leaf's file is left is no deletion: kept, no row, written again", async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    const materializer = makeMaterializer();
    await materializer.flush();
    const manifest = `${API.path}/_collection.yaml`;
    const manifestFile = path.join(tmpDir, ...manifest.split('/'));
    const written = await fs.readFile(manifestFile, 'utf-8');
    await fs.rm(manifestFile);

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toEqual({
      ok: true,
      applied: 0,
      changed: 0,
      removed: 1,
      issues: [],
      kept: [manifest],
    });
    expect(applied).toEqual([]);

    const pass = await materializer.flush();
    expect([pass.written, pass.deleted]).toEqual([[manifest], []]);
    await expect(fs.readFile(manifestFile, 'utf-8')).resolves.toBe(written);
    expect(await runSweep(applied)).toEqual({ ok: true, applied: 0, changed: 0, removed: 0, issues: [], kept: [] });
    expect(applied).toEqual([]);
  });

  it("a held folder's manifest removed by hand while its leaf's file is left is no deletion either", async () => {
    const folder = makeFolder('folauth0', 'Auth', API.path);
    state.folders = [folder];
    state.rules = [ruleUnder('aaaaaaaa', 'Block probes', folder.path)];
    const materializer = makeMaterializer();
    await materializer.flush();
    const manifest = `${folder.path}/_folder.yaml`;
    await fs.rm(path.join(tmpDir, ...manifest.split('/')));

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({ ok: true, applied: 0, removed: 1, issues: [], kept: [manifest] });
    expect(applied).toEqual([]);
    expect((await materializer.flush()).written).toEqual([manifest]);
  });

  it('a held collection removed by hand with everything in it is deleted, leaves first', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();
    await fs.rm(path.join(tmpDir, ...API.path.split('/')), { recursive: true });

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({ ok: true, applied: 2, removed: 2, issues: [], kept: [] });
    expect(applied.map((entry) => entry.label)).toEqual(['rule:aaaaaaaa (delete)', `collection:${API.uid} (delete)`]);
  });

  it('a held leaf moved by hand out of its container is deleted with the row raised, and restored when put in one', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    const materializer = makeMaterializer();
    await materializer.flush();
    const held = path.dirname(path.join(tmpDir, ...RULE_FILE.split('/')));
    const stray = 'rules/block-probes-aaaaaaaa/rule.yaml';
    const out = path.dirname(path.join(tmpDir, ...stray.split('/')));
    await fs.rename(held, out);

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({ ok: true, applied: 1, removed: 1, issues: [{ path: stray }] });
    expect(applied.map((entry) => entry.label)).toEqual(['rule:aaaaaaaa (delete)']);
    const bodies = applied[0].batch.mutations.map((m) => m.body);
    expect(bodies).toContainEqual(
      expect.objectContaining({ kind: 'removeFromSet', type: 'collection', id: API.uid, itemId: 'aaaaaaaa' }),
    );
    expect(bodies).toContainEqual({ kind: 'delete', type: 'rule', id: 'aaaaaaaa' });

    // The engine holds it deleted; the flush leaves the file where the hand put it.
    state.rules = [];
    deleted.add('aaaaaaaa');
    expect((await materializer.flush()).deleted).toEqual([]);
    await expect(fs.access(path.join(out, 'rule.yaml'))).resolves.toBeUndefined();

    await fs.rename(out, held);
    const back: EmissionBatch[] = [];
    expect(await runSweep(back)).toMatchObject({ ok: true, applied: 1, issues: [] });
    expect(back.map((entry) => entry.label)).toEqual(['rule:aaaaaaaa (create)']);
    const returned = back[0].batch.mutations.map((m) => m.body);
    expect(returned[0]).toMatchObject({ kind: 'create', id: 'aaaaaaaa', restore: true });
    expect(returned).toContainEqual(
      expect.objectContaining({ kind: 'addToSet', type: 'collection', id: API.uid, path: 'items', itemId: 'aaaaaaaa' }),
    );
  });

  it('a leaf under a new collection whose manifest does not read is not taken in, and is with its collection once it reads', async () => {
    const materializer = makeMaterializer();
    await materializer.flush();
    const manifest = 'rules/fresh-colnew00/_collection.yaml';
    const leaf = 'rules/fresh-colnew00/hand-made-cccccccc/rule.yaml';
    await writeByHand(manifest, 'schemaVersion: 5\nuid: [broken\n');
    await writeByHand(leaf, HAND_RULE_YAML);

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({
      ok: true,
      applied: 0,
      changed: 2,
      issues: [{ path: manifest }, { path: leaf, message: NOT_CONTAINED }],
    });
    expect(applied).toEqual([]);
    const baseline = await readMaterializedIndex(tmpDir);
    expect([baseline[manifest], baseline[leaf]]).toEqual([undefined, undefined]);
    const pass = await materializer.flush();
    expect([pass.written, pass.deleted]).toEqual([[], []]);
    await expect(fs.readFile(path.join(tmpDir, ...leaf.split('/')), 'utf-8')).resolves.toBe(HAND_RULE_YAML);

    await writeByHand(manifest, 'schemaVersion: 5\nuid: colnew00\nname: Fresh\nvariables: []\n');
    const read: EmissionBatch[] = [];
    expect(await runSweep(read)).toMatchObject({ ok: true, changed: 2, issues: [] });
    const bodies = read.flatMap((entry) => entry.batch.mutations.map((m) => m.body));
    expect(bodies).toContainEqual(expect.objectContaining({ kind: 'create', type: 'collection', id: 'colnew00' }));
    expect(bodies).toContainEqual(expect.objectContaining({ kind: 'create', type: 'rule', id: 'cccccccc' }));
    expect(bodies).toContainEqual(
      expect.objectContaining({
        kind: 'addToSet',
        type: 'collection',
        id: 'colnew00',
        path: 'items',
        itemId: 'cccccccc',
      }),
    );
  });

  it('a leaf written into a collection the engine holds is taken in on it while its manifest does not read', async () => {
    await makeMaterializer().flush();
    const manifest = `${API.path}/_collection.yaml`;
    await writeByHand(manifest, 'schemaVersion: 5\nuid: [broken\n');
    await writeByHand(`${API.path}/hand-made-cccccccc/rule.yaml`, HAND_RULE_YAML);

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({ ok: true, applied: 1, issues: [{ path: manifest }] });
    expect(applied.map((entry) => entry.label)).toEqual(['rule:cccccccc (create)']);
    expect(applied[0].batch.mutations.map((m) => m.body)).toContainEqual(
      expect.objectContaining({ kind: 'addToSet', type: 'collection', id: API.uid, path: 'items', itemId: 'cccccccc' }),
    );
  });

  it('a held leaf moved by hand into a held collection whose manifest does not read is a move, not a deletion', async () => {
    const zed = makeCollection('colzed00', 'Zed');
    state.collections = [API, zed];
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();
    await writeByHand(`${zed.path}/_collection.yaml`, 'schemaVersion: 5\nuid: [broken\n');
    await fs.rename(
      path.dirname(path.join(tmpDir, ...RULE_FILE.split('/'))),
      path.join(tmpDir, ...zed.path.split('/'), 'block-probes-aaaaaaaa'),
    );

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({
      ok: true,
      applied: 1,
      issues: [{ path: `${zed.path}/_collection.yaml` }],
    });
    expect(applied.map((entry) => entry.label)).toEqual(['rule:aaaaaaaa (move)']);
    expect(applied[0].batch.mutations.map((m) => m.body)).toMatchObject([
      { kind: 'removeFromSet', type: 'collection', id: API.uid, path: 'items', itemId: 'aaaaaaaa' },
      { kind: 'addToSet', type: 'collection', id: zed.uid, path: 'items', itemId: 'aaaaaaaa' },
      { kind: 'setField', type: 'rule', id: 'aaaaaaaa', path: 'path' },
    ]);
  });

  it("a folder at the tree's root is not taken in, nor the leaf inside it: a row each, both files left by the flush", async () => {
    const materializer = makeMaterializer();
    await materializer.flush();
    const folder = 'rules/loose-folnew00/_folder.yaml';
    const leaf = 'rules/loose-folnew00/hand-made-cccccccc/rule.yaml';
    const folderYaml = 'schemaVersion: 5\nuid: folnew00\nname: Loose\n';
    await writeByHand(folder, folderYaml);
    await writeByHand(leaf, HAND_RULE_YAML);

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({
      ok: true,
      applied: 0,
      issues: [
        { path: folder, message: 'folder inside no collection or folder of the workspace — skipped' },
        { path: leaf, message: NOT_CONTAINED },
      ],
    });
    expect(applied).toEqual([]);

    const pass = await materializer.flush();
    expect([pass.written, pass.deleted]).toEqual([[], []]);
    await expect(fs.readFile(path.join(tmpDir, ...folder.split('/')), 'utf-8')).resolves.toBe(folderYaml);
    await expect(fs.readFile(path.join(tmpDir, ...leaf.split('/')), 'utf-8')).resolves.toBe(HAND_RULE_YAML);
  });

  it("a user's own stray file is never adopted into the baseline and never deleted", async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    const materializer = makeMaterializer();
    await materializer.flush();

    // A stray the read ignores (no entity convention) — at the root
    // and inside an entity directory. Both are the user's bytes.
    const rootStray = path.join(tmpDir, 'notes.txt');
    const nestedStray = path.join(path.dirname(path.join(tmpDir, ...RULE_FILE.split('/'))), 'notes.txt');
    await fs.writeFile(rootStray, 'user notes\n', 'utf-8');
    await fs.writeFile(nestedStray, 'more notes\n', 'utf-8');

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result.ok).toBe(true);

    // The next flush must not sweep the strays away as "stale
    // materializations" — they were never the materializer's to delete.
    const pass = await materializer.flush();
    expect(pass.deleted).toHaveLength(0);
    await expect(fs.readFile(rootStray, 'utf-8')).resolves.toBe('user notes\n');
    await expect(fs.readFile(nestedStray, 'utf-8')).resolves.toBe('more notes\n');
  });

  it('a tree claiming another workspace uid is refused', async () => {
    await makeMaterializer().flush();
    const manifest = path.join(tmpDir, 'workspace.yaml');
    const yaml = await fs.readFile(manifest, 'utf-8');
    await fs.writeFile(manifest, yaml.replace('uid: wsaaaaaa', 'uid: wsother1'), 'utf-8');

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('identity-mismatch');
    expect(applied).toHaveLength(0);
  });

  it('a quarantined (unparseable) entity file is skipped, reported, and left unnormalized', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    const materializer = makeMaterializer();
    await materializer.flush();
    const ruleFile = path.join(tmpDir, ...RULE_FILE.split('/'));
    await fs.writeFile(ruleFile, 'schemaVersion: 5\nuid: [broken\n', 'utf-8');

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.issues).toHaveLength(1);
    expect(applied).toHaveLength(0);

    // Still off-baseline → the write guard keeps protecting the bytes.
    await materializer.flush();
    await expect(fs.readFile(ruleFile, 'utf-8')).resolves.toBe('schemaVersion: 5\nuid: [broken\n');
  });

  it('a folder directory moved across collections is one slot transfer; its leaves keep their slot', async () => {
    const colA = makeCollection('col0000a', 'Alpha');
    const colB = makeCollection('col0000b', 'Beta');
    const folder = makeFolder('fol00001', 'Sub', colA.path);
    const rule = ruleUnder('rul00001', 'Block probes', folder.path);
    state.collections = [colA, colB];
    state.folders = [folder];
    state.rules = [rule];
    await makeMaterializer().flush();

    await fs.rename(path.join(tmpDir, ...folder.path.split('/')), path.join(tmpDir, colB.path, 'sub-fol00001'));

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result.ok).toBe(true);
    const folderMove = applied.find((batch) => batch.label === 'folder:fol00001 (move)');
    expect(folderMove?.batch.mutations.map((m) => m.body)).toMatchObject([
      { kind: 'removeFromSet', type: 'collection', id: 'col0000a', path: 'folders', itemId: 'fol00001' },
      { kind: 'addToSet', type: 'collection', id: 'col0000b', path: 'folders', itemId: 'fol00001' },
    ]);
    const ruleMove = applied.find((batch) => batch.label === 'rule:rul00001 (move)');
    expect(ruleMove?.batch.mutations.map((m) => m.body)).toEqual([
      {
        kind: 'setField',
        type: 'rule',
        id: 'rul00001',
        path: 'path',
        value: `${colB.path}/sub-fol00001/block-probes-rul00001`,
      },
    ]);
    expect(applied.some((batch) => batch.label.endsWith('(delete)'))).toBe(false);
  });

  it('a hand-edited order: on _collection.yaml becomes the minimum moveBefore set', async () => {
    const col = makeCollection('col0000a', 'Alpha');
    const first = ruleUnder('rul0000a', 'First', col.path);
    const second = ruleUnder('rul0000b', 'Second', col.path);
    state.collections = [col];
    state.rules = [first, second];
    const liveItems = [
      { itemId: 'rul0000a', orderKey: 'm', item: { uid: 'rul0000a', type: 'rule' } },
      { itemId: 'rul0000b', orderKey: 'n', item: { uid: 'rul0000b', type: 'rule' } },
    ];
    const snapshot = applyTreeOrder(state, (parent, setPath) =>
      parent.uid === 'col0000a' && setPath === 'items'
        ? liveItems.map((entry) => ({ uid: entry.itemId, orderKey: entry.orderKey }))
        : [],
    );
    await new WorkspaceTreeMaterializer({ rootDir: tmpDir, readSnapshot: async () => ({ state: snapshot }) }).flush();

    const manifest = path.join(tmpDir, col.path, '_collection.yaml');
    const yaml = await fs.readFile(manifest, 'utf-8');
    expect(yaml).toContain('order:\n  - first-rul0000a\n  - second-rul0000b\n');
    await fs.writeFile(
      manifest,
      yaml.replace('  - first-rul0000a\n  - second-rul0000b', '  - second-rul0000b\n  - first-rul0000a'),
      'utf-8',
    );

    const applied: EmissionBatch[] = [];
    const result = await sweepWorkspaceTree({
      rootDir: tmpDir,
      workspaceUid: 'wsaaaaaa',
      snapshot,
      nextCtx,
      liveSetEntries: (type, id, setPath) =>
        type === 'collection' && id === 'col0000a' && setPath === 'items' ? liveItems : [],
      apply: async (batches) => {
        applied.push(...batches);
      },
    });
    expect(result.ok).toBe(true);
    expect(applied.map((batch) => batch.label)).toEqual(['collection:col0000a (reorder)']);
    const bodies = applied[0].batch.mutations.map((m) => m.body);
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({
      kind: 'moveBefore',
      type: 'collection',
      id: 'col0000a',
      path: 'items',
      itemId: 'rul0000b',
    });
    if (bodies[0].kind === 'moveBefore') expect(bodies[0].orderKey < 'm').toBe(true);
  });
});

describe('sweepWorkspaceTree — a mock', () => {
  const MOCK_FILE = 'mocks/notes-mock0001/mock.yaml';
  const mock: Mock = {
    schemaVersion: 5,
    uid: 'mock0001',
    path: 'mocks/notes-mock0001',
    name: 'Notes',
    key: 'notes',
    port: 8141,
    allowedOrigins: [],
    routes: [{ uid: 'list0001', kind: 'list', path: '/notes', seedRows: '[]' }],
  };
  const handYaml = (route: string[]): string =>
    [
      'schemaVersion: 5',
      'uid: mock0001',
      'name: Notes',
      'key: notes',
      'port: 8141',
      'allowedOrigins: []',
      'routes:',
      ...route,
      '',
    ].join('\n');
  const mockFile = (): string => path.join(tmpDir, ...MOCK_FILE.split('/'));

  it('a mock the engine holds is written as one file, and a hand edit of it is taken in', async () => {
    state.mocks = [mock];
    await makeMaterializer().flush();
    const yaml = await fs.readFile(mockFile(), 'utf-8');
    expect(yaml).toBe(handYaml(['  - uid: list0001', '    kind: list', '    path: /notes', '    seedRows: "[]"']));
    await fs.writeFile(mockFile(), yaml.replace('port: 8141', 'port: 8150'), 'utf-8');

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result.ok).toBe(true);
    expect(applied.map((entry) => entry.label)).toEqual(['mock:mock0001 (update)']);
    expect(applied[0].batch.mutations.map((m) => m.body)).toEqual([
      { kind: 'setField', type: 'mock', id: 'mock0001', path: 'port', value: 8150 },
    ]);
  });

  it('a mock file added by hand is created; removed by hand once the tree wrote it, it is deleted', async () => {
    await makeMaterializer().flush();
    await writeByHand(
      MOCK_FILE,
      handYaml(['  - uid: list0001', '    kind: list', '    path: /notes', "    seedRows: '[]'"]),
    );

    const created: EmissionBatch[] = [];
    expect((await runSweep(created)).ok).toBe(true);
    expect(created.map((entry) => entry.label)).toEqual(['mock:mock0001 (create)']);

    state.mocks = [mock];
    await makeMaterializer().flush();
    await fs.rm(path.join(tmpDir, 'mocks'), { recursive: true });
    const removed: EmissionBatch[] = [];
    expect((await runSweep(removed)).ok).toBe(true);
    expect(removed.map((entry) => entry.batch.mutations.map((m) => m.body))).toEqual([
      [{ kind: 'delete', type: 'mock', id: 'mock0001' }],
    ]);
  });

  it('a hand-written mock whose route has no id is a row at its file, and the file is left as written', async () => {
    const materializer = makeMaterializer();
    await materializer.flush();
    const text = handYaml(['  - kind: list', '    path: /notes', "    seedRows: '[]'"]);
    await writeByHand(MOCK_FILE, text);

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(applied).toHaveLength(0);
    expect(result.issues.map((issue) => issue.path)).toEqual([MOCK_FILE]);
    expect(result.issues[0].message).toMatch(/^routes\.0\.uid — /);

    await materializer.flush();
    await expect(fs.readFile(mockFile(), 'utf-8')).resolves.toBe(text);
  });
});

describe('sweepWorkspaceTree — the hygiene files', () => {
  it('a hand-edited .gitignore and .gitattributes survive a sweep and the pass after it', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    const materializer = makeMaterializer();
    await materializer.flush();
    const ignore = '.oh/\n*.secret.yaml\n.env\nnode_modules/\n';
    const attributes = '*.yaml text eol=lf\n*.png binary\n';
    await fs.writeFile(path.join(tmpDir, '.gitignore'), ignore, 'utf-8');
    await fs.writeFile(path.join(tmpDir, '.gitattributes'), attributes, 'utf-8');

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({ ok: true, applied: 0 });
    const result = await materializer.flush();
    materializer.dispose();

    expect(result.written).toEqual([]);
    expect(await fs.readFile(path.join(tmpDir, '.gitignore'), 'utf-8')).toBe(ignore);
    expect(await fs.readFile(path.join(tmpDir, '.gitattributes'), 'utf-8')).toBe(attributes);
  });
});

describe('sweepWorkspaceTree — what a reading reads, and what stands unread', () => {
  const OTHER_RULE_FILE = `${API.path}/allow-health-bbbbbbbb/rule.yaml`;
  const at = (relative: string): string => path.join(tmpDir, ...relative.split('/'));
  const relativeOf = (filePath: string): string => path.relative(tmpDir, filePath).split(path.sep).join('/');

  function makeSpec(): Spec {
    return {
      schemaVersion: 5,
      uid: 'ssssssss',
      path: 'specs/pets-ssssssss',
      name: 'Pets',
      format: 'openapi-3.1',
      rootFileUid: 'ffffffff',
      files: [{ uid: 'ffffffff', fileName: 'index.yaml', content: 'openapi: 3.1.0\ninfo:\n  title: Pets\n' }],
    };
  }

  async function renameByHand(relative: string, from: string, to: string): Promise<void> {
    const yaml = await fs.readFile(at(relative), 'utf-8');
    await fs.writeFile(at(relative), yaml.replace(`name: ${from}`, `name: ${to}`), 'utf-8');
  }

  /** The names the batches write, as `uid: name`. */
  const namesWritten = (applied: readonly EmissionBatch[]): string[] =>
    applied.flatMap((entry) =>
      entry.batch.mutations.flatMap(({ body }) =>
        body.kind === 'setField' && body.path === 'name' ? [`${body.id}: ${String(body.value)}`] : [],
      ),
    );

  it('a file of the user’s own is never opened and never counted — one beside a manifest is read and counted', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();
    await writeByHand('README.md', '# mine\n');
    await writeByHand('assets/clips/demo.bin', 'bytes');
    const opened = refuseOpen('EIO', () => false);

    expect(await runSweep([])).toMatchObject({ ok: true, applied: 0, changed: 0, removed: 0, issues: [] });
    const openedPaths = opened.mock.calls.map(([filePath]) => relativeOf(String(filePath)));
    expect(openedPaths.filter((filePath) => ['README.md', 'assets/clips/demo.bin'].includes(filePath))).toEqual([]);

    await writeByHand(`${API.path}/notes.md`, 'why\n');
    expect(await runSweep([])).toMatchObject({ ok: true, applied: 0, changed: 1, removed: 0, issues: [] });
  });

  it('a sibling left after its manifest is removed by hand is not removed with it: on the baseline, and the flush’s to take', async () => {
    state.specs = [makeSpec()];
    const materializer = makeMaterializer();
    await materializer.flush();
    await fs.rm(at('specs/pets-ssssssss/spec.yaml'));

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({ ok: true, changed: 0, removed: 1 });
    expect(applied.map((entry) => entry.label)).toEqual(['spec:ssssssss (delete)']);
    expect(Object.keys(await readMaterializedIndex(tmpDir))).toContain('specs/pets-ssssssss/index.yaml');

    state.specs = [];
    expect((await materializer.flush()).deleted).toEqual(['specs/pets-ssssssss/index.yaml']);
    await expect(fs.access(at('specs/pets-ssssssss'))).rejects.toThrow();
  });

  describe('a link where a document stood', () => {
    const RULE_DIR = RULE_FILE.slice(0, RULE_FILE.lastIndexOf('/'));
    let outside: string;

    beforeEach(async () => {
      outside = await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-sweep-outside-'));
      state.rules = [makeRule('aaaaaaaa', 'Block probes'), makeRule('bbbbbbbb', 'Allow health')];
      await makeMaterializer().flush();
    });

    afterEach(async () => {
      await fs.rm(outside, { recursive: true, force: true });
    });

    /** What stands at `relative` moved out of the folder, and a link to where it went put at its name. */
    async function swapForALink(relative: string): Promise<void> {
      await fs.rename(at(relative), path.join(outside, 'moved'));
      await fs.symlink(path.join(outside, 'moved'), at(relative));
    }

    posixOnly.each([
      ['a rule’s directory', RULE_DIR],
      ['a rule’s own file', RULE_FILE],
      ['the collection’s directory', API.path],
    ])(
      'at %s is no deletion: nothing is concluded of what stands at it or beneath it, and the baseline holds',
      async (_what, relative) => {
        const baseline = await readMaterializedIndex(tmpDir);
        await swapForALink(relative);

        const applied: EmissionBatch[] = [];
        expect(await runSweep(applied)).toMatchObject({ ok: true, applied: 0, changed: 0, removed: 0, issues: [] });
        expect(applied).toEqual([]);
        expect(await readMaterializedIndex(tmpDir)).toEqual(baseline);
      },
    );

    posixOnly('taken away with nothing put back is the deletion by hand it reads as', async () => {
      await swapForALink(RULE_DIR);
      expect(await runSweep([])).toMatchObject({ ok: true, removed: 0 });

      await fs.rm(at(RULE_DIR));
      const applied: EmissionBatch[] = [];
      expect(await runSweep(applied)).toMatchObject({ ok: true, removed: 1 });
      expect(applied.map((entry) => entry.label)).toContain('rule:aaaaaaaa (delete)');
      expect(Object.keys(await readMaterializedIndex(tmpDir))).not.toContain(RULE_FILE);
    });
  });

  posixOnly('a directory that will not list is no deletion: a row, nothing beneath it concluded', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();
    await fs.chmod(at(API.path), 0o000);
    try {
      const applied: EmissionBatch[] = [];
      expect(await runSweep(applied)).toMatchObject({
        ok: true,
        changed: 0,
        removed: 0,
        issues: [{ path: `${API.path}/`, message: 'cannot be listed (EACCES) — skipped' }],
      });
      expect(applied).toEqual([]);
      expect(Object.keys(await readMaterializedIndex(tmpDir))).toContain(RULE_FILE);
    } finally {
      await fs.chmod(at(API.path), 0o755);
    }
  });

  it('a file that will not open is a row, no deletion, and the rest of the tree is taken in', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes'), makeRule('bbbbbbbb', 'Allow health')];
    await makeMaterializer().flush();
    await renameByHand(RULE_FILE, 'Block probes', 'Block probes (vim)');
    await renameByHand(OTHER_RULE_FILE, 'Allow health', 'Allow health (vim)');
    refuseOpen('EPERM', (filePath) => relativeOf(filePath) === RULE_FILE);

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result).toMatchObject({
      ok: true,
      changed: 1,
      removed: 0,
      issues: [{ path: RULE_FILE, message: 'cannot be read (EPERM) — skipped' }],
    });
    expect(result.busy).toBeUndefined();
    expect(namesWritten(applied)).toEqual(['bbbbbbbb: Allow health (vim)']);

    // Its entry stands as the engine wrote it: once it opens, the hand edit is taken in.
    vi.restoreAllMocks();
    const retaken: EmissionBatch[] = [];
    expect(await runSweep(retaken)).toMatchObject({ ok: true, changed: 1, issues: [] });
    expect(namesWritten(retaken)).toEqual(['aaaaaaaa: Block probes (vim)']);
  });

  it('a file another program holds is left out with its row, and the reading says how many', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();
    expect((await runSweep([])).busy).toBeUndefined();

    refuseOpen('EBUSY', (filePath) => relativeOf(filePath) === RULE_FILE);
    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({
      ok: true,
      removed: 0,
      busy: 1,
      issues: [{ path: RULE_FILE, message: 'cannot be read (EBUSY) — skipped' }],
    });
    expect(applied).toEqual([]);
  });

  posixOnly('a file whose mode lets nobody read it is a row, and the sweep goes on', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();
    await fs.chmod(at(RULE_FILE), 0o000);

    const applied: EmissionBatch[] = [];
    expect(await runSweep(applied)).toMatchObject({
      ok: true,
      removed: 0,
      issues: [{ path: RULE_FILE, message: 'cannot be read (EACCES) — skipped' }],
    });
    expect(applied).toEqual([]);
  });

  it('a file over the limit is a row and no deletion; the document beside it is skipped, its row showing once it holds a hand edit', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    const materializer = makeMaterializer();
    await materializer.flush();
    const capture = `${API.path}/block-probes-aaaaaaaa/capture.bin`;
    await writeByHand(capture, '');
    await fs.truncate(at(capture), TREE_FILE_MAX_BYTES + 1);

    // The rule's own file is the engine's write still: nothing of it is skipped.
    const atRest: EmissionBatch[] = [];
    expect(await runSweep(atRest)).toMatchObject({
      ok: true,
      changed: 0,
      removed: 0,
      issues: [{ path: capture, message: 'larger than 16 MB — skipped' }],
    });
    expect(atRest).toEqual([]);

    await renameByHand(RULE_FILE, 'Block probes', 'Block probes (vim)');
    const edited: EmissionBatch[] = [];
    const result = await runSweep(edited);
    expect(result.ok && result.issues).toEqual([
      { path: capture, message: 'larger than 16 MB — skipped' },
      { path: RULE_FILE, message: '"capture.bin" was not read — skipped' },
    ]);
    expect(edited).toEqual([]);
    // The hand edit is not adopted and not written over: it is taken in once the file beside it is gone.
    expect((await materializer.flush()).written).toEqual([]);
    await fs.rm(at(capture));
    const taken: EmissionBatch[] = [];
    expect(await runSweep(taken)).toMatchObject({ ok: true, issues: [] });
    expect(namesWritten(taken)).toEqual(['aaaaaaaa: Block probes (vim)']);
  });

  it('the rows read after an integration tell of a file that stands unread too', async () => {
    state.rules = [makeRule('aaaaaaaa', 'Block probes')];
    await makeMaterializer().flush();
    expect(await readTreeIssueRows(tmpDir, state)).toEqual([]);

    refuseOpen('EPERM', (filePath) => relativeOf(filePath) === RULE_FILE);
    expect(await readTreeIssueRows(tmpDir, state)).toEqual([
      { path: RULE_FILE, message: 'cannot be read (EPERM) — skipped' },
    ]);
  });

  it('a workspace.yaml that stands unread refuses the sweep and keeps its entry: no flush writes over it', async () => {
    const materializer = makeMaterializer();
    await materializer.flush();
    const manifest = await fs.readFile(at('workspace.yaml'), 'utf-8');
    refuseOpen('EPERM', (filePath) => relativeOf(filePath) === 'workspace.yaml');

    expect(await runSweep([])).toEqual({
      ok: false,
      reason: 'unreadable-manifest',
      issues: [{ path: 'workspace.yaml', message: 'cannot be read (EPERM) — skipped' }],
    });
    expect(Object.keys(await readMaterializedIndex(tmpDir))).toContain('workspace.yaml');
    expect((await materializer.flush()).written).toEqual([]);
    vi.restoreAllMocks();
    expect(await fs.readFile(at('workspace.yaml'), 'utf-8')).toBe(manifest);
  });
});

describe("sweepWorkspaceTree — the workspace's rules file", () => {
  const HOUSE = '# house rules\r\nrules:\n  house-owner: warn # by John Doe';
  const STRICTER = 'rules:\n  house-owner: error\n';
  const bodies = (applied: EmissionBatch[]) => applied.flatMap((entry) => entry.batch.mutations.map((m) => m.body));
  const textWrite = (value: string) => ({
    kind: 'setField',
    type: 'spec-rules',
    id: 'spec-rules',
    path: 'text',
    value,
  });
  const onDisk = (): Promise<string> => fs.readFile(path.join(tmpDir, SPEC_RULES_FILE), 'utf-8');

  it("a file put there by hand becomes the workspace's text, then is left to the byte and read as nothing new", async () => {
    const materializer = makeMaterializer();
    await materializer.flush();
    await writeByHand(SPEC_RULES_FILE, HOUSE);

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(result).toMatchObject({ ok: true, issues: [] });
    expect(bodies(applied)).toEqual([textWrite(HOUSE)]);

    state.specRules = { text: HOUSE };
    expect((await materializer.flush()).written).toEqual([]);
    expect(await onDisk()).toBe(HOUSE);

    const again: EmissionBatch[] = [];
    await runSweep(again);
    expect(again).toEqual([]);
  });

  it('a save in the app is written as the file; a newer text over an untouched file writes nothing back; a hand edit wins', async () => {
    const materializer = makeMaterializer();
    state.specRules = { text: HOUSE };
    expect((await materializer.flush()).written).toContain(SPEC_RULES_FILE);
    expect(await onDisk()).toBe(HOUSE);

    state.specRules = { text: STRICTER };
    const stale: EmissionBatch[] = [];
    await runSweep(stale);
    expect(stale).toEqual([]);
    await materializer.flush();
    expect(await onDisk()).toBe(STRICTER);

    const byHand = `${STRICTER}  house-tag: warn\n`;
    await writeByHand(SPEC_RULES_FILE, byHand);
    const applied: EmissionBatch[] = [];
    await runSweep(applied);
    expect(bodies(applied)).toEqual([textWrite(byHand)]);
  });

  it('the file removed by hand removes the rules file; removed in the app, the flush takes the file away', async () => {
    const materializer = makeMaterializer();
    state.specRules = { text: HOUSE };
    await materializer.flush();
    await fs.rm(path.join(tmpDir, SPEC_RULES_FILE));

    const applied: EmissionBatch[] = [];
    await runSweep(applied);
    expect(bodies(applied)).toEqual([{ kind: 'unsetField', type: 'spec-rules', id: 'spec-rules', path: 'text' }]);

    state.specRules = null;
    await materializer.flush();
    await expect(fs.access(path.join(tmpDir, SPEC_RULES_FILE))).rejects.toThrow();

    state.specRules = { text: HOUSE };
    await materializer.flush();
    expect(await onDisk()).toBe(HOUSE);
    state.specRules = null;
    expect((await materializer.flush()).deleted).toEqual([SPEC_RULES_FILE]);
    await expect(fs.access(path.join(tmpDir, SPEC_RULES_FILE))).rejects.toThrow();
  });

  it('a file longer than a rules text may be is left as it stands with a row, and the workspace keeps its text', async () => {
    const materializer = makeMaterializer();
    state.specRules = { text: HOUSE };
    await materializer.flush();
    const tooLong = '#'.repeat(SPEC_RULES_TEXT_MAX_LENGTH + 1);
    await writeByHand(SPEC_RULES_FILE, tooLong);

    const applied: EmissionBatch[] = [];
    const result = await runSweep(applied);
    expect(applied).toEqual([]);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].path).toBe(SPEC_RULES_FILE);
    expect(result.issues[0].message).toMatch(/^text — /);

    expect((await materializer.flush()).written).toEqual([]);
    expect(await onDisk()).toHaveLength(tooLong.length);
  });
});
