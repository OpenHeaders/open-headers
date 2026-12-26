/**
 * Refused writes kept, then undone (the Permissions plan, section 5):
 * each item's entry is written to its workspace's "Not accepted" record
 * before the writes leave the log; where an entry is not written nothing
 * is undone; and the workspace list's refusals are kept in the record of
 * the workspace each names — a removal's too, named once the workspace
 * is back in the list.
 */

import {
  ENVIRONMENT_ENTITY_TYPE,
  ENVIRONMENT_MUTATOR_VERSION,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type ExtensionWorkspaceSlot,
  type MutationBatch,
  type MutationEnvelope,
  type MutatorContext,
  moveExtensionWorkspaceBefore,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  type NotAcceptedEntry,
  notAcceptedEntriesOf,
  removeExtensionWorkspace,
  renameEnvironment,
  setExtensionWorkspace,
} from '@openheaders/core/sync';
import { seedEnvironment } from '@openheaders/core/sync-builders/projections/env-projection';
import type { Environment } from '@openheaders/core/types';
import { getEnvironmentsForWorkspace } from '@openheaders/oracle/entity/environment-store';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import {
  __initGlobalSyncServiceForTests,
  disposeGlobal,
  getGlobalMutationLog,
  getGlobalOracle,
  whenGlobalHydrated,
} from '@openheaders/oracle/sync/global-service';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { __resetMutationStreamBridgeForTests } from '@openheaders/oracle/sync/mutation-stream-bridge';
import type { EntityOracle } from '@openheaders/oracle/sync/oracle';
import { InMemoryPendingIntents } from '@openheaders/oracle/sync/pending-intents';
import { keepAndUndoRefusedWrites } from '@openheaders/oracle/sync/refusal';
import {
  __initSyncServiceForTests,
  __setWireDepsFactoryForTests,
  dispose as disposeSyncService,
  getOracleForWorkspace,
} from '@openheaders/oracle/sync/service';
import type { WriteMaker } from '@openheaders/oracle/sync/write-source';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installBackingStorage, installHostStorage } from '../../helpers/chrome-storage-backing';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../../helpers/identity-snapshot';

const NOW = '2026-12-01T00:00:00.000Z';
const AT = 1_800_000_000_000;
const HOUR_MS = 60 * 60 * 1000;

let clock = 0;
const ctxFor = (workspaceId: string): MutatorContext => {
  clock += 1;
  return {
    workspaceId,
    orgId: 'org-test',
    hlc: { physicalMs: 1_000 + clock, logical: 0, nodeId: 'node-a' },
    surfaceId: 'workbench',
    deviceId: 'device-a',
  };
};

const environment = (uid: string, name: string): Environment => ({
  schemaVersion: 5,
  uid,
  path: `environments/${name.toLowerCase()}-${uid}`,
  name,
  variables: [],
});

const idsOf = (...batches: MutationBatch[]): string[] =>
  batches.flatMap((batch) => batch.mutations.map((env) => env.mutationId));

async function rowsOf(log: InMemoryMutationLog): Promise<MutationEnvelope[]> {
  const rows: MutationEnvelope[] = [];
  for await (const env of log.readAll()) rows.push(env);
  return rows;
}

const ofTheRecord = (env: MutationEnvelope): boolean => env.body.type === NOT_ACCEPTED_ENTITY_TYPE;

/** The entries a log holds of the record, read off its rows in the order written. */
const entriesWrittenTo = async (log: InMemoryMutationLog): Promise<unknown[]> =>
  (await rowsOf(log)).filter(ofTheRecord).map(({ body }) => (body.kind === 'addToSet' ? body.item : body.kind));

/** A log that says what it held of the record when a removal began, and whose append of the record can be made to fail. */
class SteppedLog extends InMemoryMutationLog {
  keepFails = false;
  recordRowsAtRemoval: number | null = null;

  override async appendAll(envs: MutationEnvelope[], madeBy?: WriteMaker): Promise<void> {
    if (this.keepFails && envs.some(ofTheRecord)) throw new Error('the log cannot append');
    return super.appendAll(envs, madeBy);
  }

  override async removeMutations(mutationIds: readonly string[]): Promise<MutationEnvelope[]> {
    this.recordRowsAtRemoval = (await rowsOf(this)).filter(ofTheRecord).length;
    return super.removeMutations(mutationIds);
  }
}

function entriesIn(oracle: EntityOracle): NotAcceptedEntry[] {
  return notAcceptedEntriesOf(
    oracle.liveOrderedSetItems(NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ID, NOT_ACCEPTED_ENTRIES_PATH),
  );
}

let said: string[];

beforeEach(async () => {
  installBackingStorage();
  await installHostStorage();
  installTestIdentitySnapshot('org-test');
  clock = 0;
  __resetMutationStreamBridgeForTests();
  said = [];
  setOracleHostHooks({ broadcastScopeRemade: (workspaceId) => said.push(workspaceId) });
});

afterEach(() => {
  vi.restoreAllMocks();
  disposeSyncService();
  disposeGlobal();
  setOracleHostHooks({});
  clearTestIdentitySnapshot();
});

describe("refused writes of a workspace's scope, kept then undone", () => {
  const WS = 'ws-1';
  let log: SteppedLog;
  let oracle: EntityOracle;

  const staging = (): MutationBatch => seedEnvironment(environment('env00001', 'Staging'), ctxFor(WS));
  const production = (): MutationBatch => seedEnvironment(environment('env00002', 'Production'), ctxFor(WS));
  const renamed = (envId: string, name: string): MutationBatch => renameEnvironment(ctxFor(WS), { envId, name }).batch;
  const deleted = (envId: string, workspaceId = WS): MutationBatch => {
    const ctx = ctxFor(workspaceId);
    return {
      batchId: `b-delete-${envId}`,
      mutations: [
        {
          mutationId: `m-delete-${envId}`,
          hlc: ctx.hlc,
          origin: { surfaceId: 'workbench', deviceId: 'device-a' },
          workspaceId,
          orgId: 'org-test',
          mutatorVersion: ENVIRONMENT_MUTATOR_VERSION,
          body: { kind: 'delete', type: ENVIRONMENT_ENTITY_TYPE, id: envId },
        },
      ],
    };
  };
  const nameOf = (envId: string): string | undefined =>
    getEnvironmentsForWorkspace(WS).find((e) => e.uid === envId)?.name;

  beforeEach(async () => {
    log = new SteppedLog();
    __initSyncServiceForTests(WS, { log });
    const engine = getOracleForWorkspace(WS);
    if (!engine) throw new Error('the workspace has no engine');
    oracle = engine;
    await oracle.apply(staging(), 'inbound');
  });

  it("writes the item's entry as the host, then takes the writes out", async () => {
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(refused, 'person');

    const result = await keepAndUndoRefusedWrites(WS, idsOf(refused), { act: 'environment:update' }, () => AT);

    const entry: NotAcceptedEntry = {
      itemType: ENVIRONMENT_ENTITY_TYPE,
      itemId: 'env00001',
      name: 'Renamed',
      writes: refused.mutations,
      refusedAt: AT,
      act: 'environment:update',
    };
    expect(entriesIn(oracle)).toEqual([entry]);
    expect(result.kept).toEqual([{ workspaceId: WS, entry }]);
    expect(result.removed).toEqual(refused.mutations);
    expect(nameOf('env00001')).toBe('Staging');
    expect(said).toEqual([WS]);

    const kept = (await rowsOf(log)).filter(ofTheRecord);
    expect(kept).toHaveLength(1);
    expect([...(await log.makersOf(kept.map((env) => env.mutationId))).values()]).toEqual(['host']);
    expect(log.recordRowsAtRemoval).toBe(1);
  });

  it('keeps an item a person made by the name they gave it', async () => {
    const refused = production();
    await oracle.apply(refused, 'person');

    await keepAndUndoRefusedWrites(WS, idsOf(refused), {}, () => AT);

    expect(entriesIn(oracle)).toMatchObject([
      { itemType: ENVIRONMENT_ENTITY_TYPE, itemId: 'env00002', name: 'Production', refusedAt: AT },
    ]);
    expect('act' in entriesIn(oracle)[0]).toBe(false);
    expect(oracle.materializeOne(ENVIRONMENT_ENTITY_TYPE, 'env00002')).toBeNull();
  });

  it('is one entry an item, each with its own writes', async () => {
    const made = production();
    await oracle.apply(made, 'inbound');
    const first = renamed('env00002', 'Live');
    const second = renamed('env00001', 'Test');
    const third = renamed('env00002', 'Prod');
    for (const batch of [first, second, third]) await oracle.apply(batch, 'person');

    await keepAndUndoRefusedWrites(WS, idsOf(first, second, third), {}, () => AT);

    expect(entriesIn(oracle).map((entry) => [entry.itemId, entry.name, entry.writes])).toEqual([
      ['env00001', 'Test', second.mutations],
      ['env00002', 'Prod', [...first.mutations, ...third.mutations]],
    ]);
  });

  it("joins a second refusal of an item to the item's entry", async () => {
    const first = renamed('env00001', 'Renamed');
    await oracle.apply(first, 'person');
    await keepAndUndoRefusedWrites(WS, idsOf(first), { act: 'environment:update' }, () => AT);
    const second = renamed('env00001', 'Renamed again');
    await oracle.apply(second, 'person');

    await keepAndUndoRefusedWrites(WS, idsOf(second), { act: 'environment:delete' }, () => AT + HOUR_MS);

    expect(entriesIn(oracle)).toEqual([
      {
        itemType: ENVIRONMENT_ENTITY_TYPE,
        itemId: 'env00001',
        name: 'Renamed again',
        writes: [...first.mutations, ...second.mutations],
        refusedAt: AT + HOUR_MS,
        act: 'environment:delete',
      },
    ]);
    expect(nameOf('env00001')).toBe('Staging');
  });

  it('names an item a person deleted by what it reads as once the delete is out', async () => {
    const refused = deleted('env00001');
    await oracle.apply(refused, 'person');
    expect(nameOf('env00001')).toBeUndefined();

    const result = await keepAndUndoRefusedWrites(WS, idsOf(refused), { act: 'environment:delete' }, () => AT);

    const entry: NotAcceptedEntry = {
      itemType: ENVIRONMENT_ENTITY_TYPE,
      itemId: 'env00001',
      name: 'Staging',
      writes: refused.mutations,
      refusedAt: AT,
      act: 'environment:delete',
    };
    expect(entriesIn(oracle)).toEqual([entry]);
    expect(result.kept).toEqual([{ workspaceId: WS, entry }]);
    expect(nameOf('env00001')).toBe('Staging');
    expect(log.recordRowsAtRemoval).toBe(1);
  });

  it('names an item a person deleted in a workspace that is not resident, and lets its scope go', async () => {
    const OTHER = 'ws-2';
    const made = seedEnvironment(environment('env00009', 'Staging'), ctxFor(OTHER));
    const refused = deleted('env00009', OTHER);
    const others = new InMemoryMutationLog();
    await others.appendAll(made.mutations, 'inbound');
    await others.appendAll(refused.mutations, 'person');
    __initSyncServiceForTests(WS, { log: others });
    expect(getOracleForWorkspace(OTHER)).toBeNull();

    const result = await keepAndUndoRefusedWrites(OTHER, idsOf(refused), { act: 'environment:delete' }, () => AT);

    const asWritten: NotAcceptedEntry = {
      itemType: ENVIRONMENT_ENTITY_TYPE,
      itemId: 'env00009',
      writes: refused.mutations,
      refusedAt: AT,
      act: 'environment:delete',
    };
    const entry: NotAcceptedEntry = { ...asWritten, name: 'Staging' };
    expect(await entriesWrittenTo(others)).toEqual([asWritten, entry]);
    expect(result.kept).toEqual([{ workspaceId: OTHER, entry }]);
    expect(getOracleForWorkspace(OTHER)).toBeNull();
  });

  it("leaves an entry without its name, and answers it as written, where the name's write is refused", async () => {
    const refused = deleted('env00001');
    await oracle.apply(refused, 'person');
    // The entry's own write goes through; the write of its name, once the delete is out, is answered as not written.
    const apply = oracle.apply.bind(oracle);
    vi.spyOn(oracle, 'apply')
      .mockImplementationOnce(apply)
      .mockResolvedValueOnce({
        ok: false,
        outcomes: [],
        failure: { mutationId: 'm-named', status: 'schema-rejected', detail: 'the record takes no such name' },
      });

    const result = await keepAndUndoRefusedWrites(WS, idsOf(refused), { act: 'environment:delete' }, () => AT);

    const asWritten: NotAcceptedEntry = {
      itemType: ENVIRONMENT_ENTITY_TYPE,
      itemId: 'env00001',
      writes: refused.mutations,
      refusedAt: AT,
      act: 'environment:delete',
    };
    expect(result.kept).toEqual([{ workspaceId: WS, entry: asWritten }]);
    expect(result.removed).toEqual(refused.mutations);
    expect(entriesIn(oracle)).toEqual([asWritten]);
    expect(nameOf('env00001')).toBe('Staging');
  });

  it('undoes nothing and rejects where the entry is not written', async () => {
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(refused, 'person');
    const held = (await rowsOf(log)).map((env) => env.mutationId);
    log.keepFails = true;

    await expect(keepAndUndoRefusedWrites(WS, idsOf(refused), {}, () => AT)).rejects.toThrow('the log cannot append');

    expect((await rowsOf(log)).map((env) => env.mutationId)).toEqual(held);
    expect(nameOf('env00001')).toBe('Renamed');
    expect(log.recordRowsAtRemoval).toBeNull();
    expect(said).toEqual([]);
  });

  it('undoes nothing and rejects, naming the entry, where the engine answers it as not written', async () => {
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(refused, 'person');
    const held = (await rowsOf(log)).map((env) => env.mutationId);
    vi.spyOn(oracle, 'apply').mockResolvedValueOnce({
      ok: false,
      outcomes: [],
      failure: { mutationId: 'm-kept', status: 'schema-rejected', detail: 'the record takes no such entry' },
    });

    await expect(keepAndUndoRefusedWrites(WS, idsOf(refused), {}, () => AT)).rejects.toThrow(
      `entry ${ENVIRONMENT_ENTITY_TYPE}:env00001 not written (ws=${WS}): schema-rejected — the record takes no such entry`,
    );

    expect((await rowsOf(log)).map((env) => env.mutationId)).toEqual(held);
    expect(nameOf('env00001')).toBe('Renamed');
    expect(log.recordRowsAtRemoval).toBeNull();
    expect(said).toEqual([]);
  });

  it('writes no entry for a write the undo leaves alone', async () => {
    const hosts = renamed('env00001', "The host's own");
    await oracle.apply(hosts, 'host');

    const result = await keepAndUndoRefusedWrites(WS, idsOf(hosts), {}, () => AT);

    expect(result.kept).toEqual([]);
    expect(result.removed).toEqual([]);
    expect(entriesIn(oracle)).toEqual([]);
    expect((await rowsOf(log)).filter(ofTheRecord)).toEqual([]);
    expect(said).toEqual([]);
  });
});

describe('refused writes of the workspace list, kept then undone', () => {
  const GLOBAL = EXTENSION_WORKSPACE_GLOBAL_SCOPE;
  let list: EntityOracle;
  let logs: Map<string, InMemoryMutationLog>;

  const slot = (id: string, name: string): ExtensionWorkspaceSlot => ({
    id,
    kind: 'team',
    name,
    createdAt: NOW,
    updatedAt: NOW,
    orgId: 'org-test',
  });
  const set = (held: ExtensionWorkspaceSlot, orderKey: string): MutationBatch =>
    setExtensionWorkspace(ctxFor(GLOBAL), { slot: held, orderKey }).batch;
  const heldName = (id: string): unknown =>
    list
      .liveOrderedSetItems(EXTENSION_WORKSPACE_ENTITY_TYPE, EXTENSION_WORKSPACE_ID, EXTENSION_WORKSPACES_SET_PATH)
      .find((entry) => entry.itemId === id)?.item;
  const logOf = (workspaceId: string): InMemoryMutationLog => {
    const held = logs.get(workspaceId);
    if (held) return held;
    const made = new InMemoryMutationLog();
    logs.set(workspaceId, made);
    return made;
  };
  /** The entries a workspace's own log holds, read off its rows. */
  const entriesKeptIn = (workspaceId: string): Promise<unknown[]> => entriesWrittenTo(logOf(workspaceId));

  beforeEach(async () => {
    logs = new Map();
    __initSyncServiceForTests('ws-home');
    __setWireDepsFactoryForTests((id) => ({
      workspaceId: id,
      log: logOf(id),
      intents: new InMemoryPendingIntents(),
      lock: (_ws, _t, _id, fn) => Promise.resolve().then(fn),
      recompile: () => {},
      sink: () => {},
      remadeSink: () => {},
      awarenessSink: () => {},
    }));
    __initGlobalSyncServiceForTests();
    await whenGlobalHydrated();
    const engine = getGlobalOracle();
    if (!engine) throw new Error('the workspace list has no engine');
    list = engine;
    await list.apply(set(slot('ws-team', 'Team'), 'm'), 'inbound');
    await list.apply(set(slot('ws-docs', 'Docs'), 'n'), 'inbound');
  });

  it("keeps a refused rename in the named workspace's own record, and none in the list's", async () => {
    const refused = set(slot('ws-team', 'Renamed'), 'm');
    await list.apply(refused, 'person');

    const result = await keepAndUndoRefusedWrites(GLOBAL, idsOf(refused), { act: 'workspace:update' }, () => AT);

    const entry: NotAcceptedEntry = {
      itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
      itemId: 'ws-team',
      name: 'Renamed',
      writes: refused.mutations,
      refusedAt: AT,
      act: 'workspace:update',
    };
    expect(await entriesKeptIn('ws-team')).toEqual([entry]);
    expect(result.kept).toEqual([{ workspaceId: 'ws-team', entry }]);
    expect(heldName('ws-team')).toMatchObject({ name: 'Team' });
    expect(said).toEqual([GLOBAL]);

    const listsLog = getGlobalMutationLog();
    if (!listsLog) throw new Error('the workspace list has no log');
    const listsRows: MutationEnvelope[] = [];
    for await (const env of listsLog.readAll()) listsRows.push(env);
    expect(listsRows.filter(ofTheRecord)).toEqual([]);
    expect(getOracleForWorkspace('ws-team')).toBeNull();
  });

  it('keeps the refusals of two workspaces each in its own record', async () => {
    const rename = set(slot('ws-team', 'Renamed'), 'm');
    const reorder = moveExtensionWorkspaceBefore(ctxFor(GLOBAL), { id: 'ws-docs', orderKey: 'g' }).batch;
    await list.apply(rename, 'person');
    await list.apply(reorder, 'person');

    await keepAndUndoRefusedWrites(GLOBAL, idsOf(rename, reorder), {}, () => AT);

    expect(await entriesKeptIn('ws-team')).toMatchObject([
      { itemId: 'ws-team', name: 'Renamed', writes: rename.mutations },
    ]);
    expect(await entriesKeptIn('ws-docs')).toMatchObject([
      { itemId: 'ws-docs', name: 'Docs', writes: reorder.mutations },
    ]);
  });

  it("joins a workspace's second refusal in its own record, and says the joined entry kept", async () => {
    const first = set(slot('ws-team', 'Renamed'), 'm');
    await list.apply(first, 'person');
    await keepAndUndoRefusedWrites(GLOBAL, idsOf(first), { act: 'workspace:update' }, () => AT);
    expect(getOracleForWorkspace('ws-team')).toBeNull();
    const second = set(slot('ws-team', 'Renamed again'), 'm');
    await list.apply(second, 'person');

    const result = await keepAndUndoRefusedWrites(
      GLOBAL,
      idsOf(second),
      { act: 'workspace:update' },
      () => AT + HOUR_MS,
    );

    const held: NotAcceptedEntry = {
      itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
      itemId: 'ws-team',
      name: 'Renamed',
      writes: first.mutations,
      refusedAt: AT,
      act: 'workspace:update',
    };
    const joined: NotAcceptedEntry = {
      ...held,
      name: 'Renamed again',
      writes: [...first.mutations, ...second.mutations],
      refusedAt: AT + HOUR_MS,
    };
    expect(await entriesKeptIn('ws-team')).toEqual([held, joined]);
    expect(result.kept).toEqual([{ workspaceId: 'ws-team', entry: joined }]);
    expect(heldName('ws-team')).toMatchObject({ name: 'Team' });
  });

  it("keeps a refused removal in the removed workspace's own record, named once the workspace is back", async () => {
    const refused = removeExtensionWorkspace(ctxFor(GLOBAL), { id: 'ws-team' }).batch;
    await list.apply(refused, 'person');
    expect(heldName('ws-team')).toBeUndefined();

    const result = await keepAndUndoRefusedWrites(GLOBAL, idsOf(refused), { act: 'workspace:delete' }, () => AT);

    const asWritten: NotAcceptedEntry = {
      itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
      itemId: 'ws-team',
      writes: refused.mutations,
      refusedAt: AT,
      act: 'workspace:delete',
    };
    const entry: NotAcceptedEntry = { ...asWritten, name: 'Team' };
    expect(await entriesKeptIn('ws-team')).toEqual([asWritten, entry]);
    expect(result.kept).toEqual([{ workspaceId: 'ws-team', entry }]);
    expect(result.removed).toEqual(refused.mutations);
    expect(heldName('ws-team')).toMatchObject({ name: 'Team' });
    expect(await entriesKeptIn('ws-docs')).toEqual([]);
    expect(said).toEqual([GLOBAL]);
  });

  it('writes no entry for a create, which the undo leaves in place', async () => {
    const refused = set(slot('ws-new', 'New'), 'p');
    await list.apply(refused, 'person');

    const result = await keepAndUndoRefusedWrites(GLOBAL, idsOf(refused), {}, () => AT);

    expect(result.kept).toEqual([]);
    expect(await entriesKeptIn('ws-new')).toEqual([]);
    expect(heldName('ws-new')).toMatchObject({ name: 'New' });
  });
});
