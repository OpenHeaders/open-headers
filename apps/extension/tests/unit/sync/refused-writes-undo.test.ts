/**
 * The undo of refused writes (the Permissions plan, section 5): a
 * person's refused writes leave the scope's log, the engine is re-made
 * from what is left and its surfaces are told once; a write nobody is
 * known to have made stays, and so does the workspace list's create. A
 * removal of a workspace is undone, and the purge it left is spent.
 */

import {
  ENVIRONMENT_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type ExtensionWorkspaceSlot,
  type MutationBatch,
  type MutationEnvelope,
  type MutatorContext,
  moveExtensionWorkspaceBefore,
  PURGE_WORKSPACE_DATA,
  removeExtensionWorkspace,
  renameEnvironment,
  SCRIPT_PACKAGE_ENTITY_TYPE,
  setExtensionWorkspace,
} from '@openheaders/core/sync';
import { seedEnvironment } from '@openheaders/core/sync-builders/projections/env-projection';
import { seedScriptPackage } from '@openheaders/core/sync-builders/projections/script-package-projection';
import type { Environment, ScriptPackage } from '@openheaders/core/types';
import { getEnvironmentsForWorkspace } from '@openheaders/oracle/entity/environment-store';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import {
  __initGlobalSyncServiceForTests,
  disposeGlobal,
  getGlobalOracle,
  getGlobalPendingIntents,
  whenGlobalHydrated,
} from '@openheaders/oracle/sync/global-service';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import {
  __resetMutationStreamBridgeForTests,
  hasRecentlyApplied,
} from '@openheaders/oracle/sync/mutation-stream-bridge';
import { rememberApplied } from '@openheaders/oracle/sync/mutation-stream-bridge/seen';
import type { EntityOracle } from '@openheaders/oracle/sync/oracle';
import { type RefusedWritesTaking, undoRefusedWrites } from '@openheaders/oracle/sync/refusal';
import {
  __initSyncServiceForTests,
  dispose as disposeSyncService,
  getOracleForWorkspace,
} from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage, installHostStorage } from '../../helpers/chrome-storage-backing';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../../helpers/identity-snapshot';

const NOW = '2026-12-01T00:00:00.000Z';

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

async function rowsOf(log: InMemoryMutationLog): Promise<string[]> {
  const ids: string[] = [];
  for await (const env of log.readAll()) ids.push(env.mutationId);
  return ids;
}

/**
 * A log a case can step: its removal can be made to fail, an append and
 * the next read of the whole log can be made to wait, and it keeps what
 * each removal was handed.
 */
class SteppedLog extends InMemoryMutationLog {
  removalFails = false;
  /** While set, an append waits for it: the apply that appends stays inside its hold. */
  appendWaitsFor: Promise<void> | null = null;
  /** When set, the next read of the whole log waits for it. */
  nextReadWaitsFor: Promise<void> | null = null;
  readonly removalsAsked: string[][] = [];

  override async appendAll(...args: Parameters<InMemoryMutationLog['appendAll']>): Promise<void> {
    if (this.appendWaitsFor) await this.appendWaitsFor;
    return super.appendAll(...args);
  }

  override readAll(): AsyncIterable<MutationEnvelope> {
    const waitsFor = this.nextReadWaitsFor;
    this.nextReadWaitsFor = null;
    if (!waitsFor) return super.readAll();
    const rows = (): AsyncIterable<MutationEnvelope> => super.readAll();
    return (async function* () {
      await waitsFor;
      yield* rows();
    })();
  }

  override async removeMutations(mutationIds: readonly string[]): Promise<MutationEnvelope[]> {
    this.removalsAsked.push([...mutationIds]);
    if (this.removalFails) throw new Error('the log cannot remove');
    return super.removeMutations(mutationIds);
  }
}

function latch(): { opened: Promise<void>; open: () => void } {
  let open = (): void => {};
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open: () => open() };
}

const turn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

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
  disposeSyncService();
  disposeGlobal();
  setOracleHostHooks({});
  clearTestIdentitySnapshot();
});

describe("the undo in a workspace's scope", () => {
  const WS = 'ws-1';
  let log: SteppedLog;
  let oracle: EntityOracle;

  const staging = (): MutationBatch => seedEnvironment(environment('env00001', 'Staging'), ctxFor(WS));
  const production = (): MutationBatch => seedEnvironment(environment('env00002', 'Production'), ctxFor(WS));
  const renamed = (envId: string, name: string): MutationBatch => renameEnvironment(ctxFor(WS), { envId, name }).batch;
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

  it("takes a person's write out of the log and reads as before it", async () => {
    const kept = await rowsOf(log);
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(refused, 'person');
    expect(nameOf('env00001')).toBe('Renamed');

    const undo = await undoRefusedWrites(WS, idsOf(refused));

    expect(await rowsOf(log)).toEqual(kept);
    expect(nameOf('env00001')).toBe('Staging');
    expect(undo.removed).toEqual(refused.mutations);
    expect(undo.leftAlone.size).toBe(0);
    expect(said).toEqual([WS]);
  });

  it('hands back each item as the person left it', async () => {
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(refused, 'person');

    const { items } = await undoRefusedWrites(WS, idsOf(refused));

    expect(items).toMatchObject([
      { type: ENVIRONMENT_ENTITY_TYPE, id: 'env00001', asLeft: { data: { name: 'Renamed' } } },
    ]);
  });

  it("takes an item a person made out of the workspace's caches", async () => {
    const refused = production();
    await oracle.apply(refused, 'person');
    expect(getEnvironmentsForWorkspace(WS).map((e) => e.uid)).toEqual(['env00001', 'env00002']);

    const { items } = await undoRefusedWrites(WS, idsOf(refused));

    expect(getEnvironmentsForWorkspace(WS).map((e) => e.uid)).toEqual(['env00001']);
    expect(oracle.materializeOne(ENVIRONMENT_ENTITY_TYPE, 'env00002')).toBeNull();
    expect(items).toMatchObject([{ id: 'env00002', asLeft: { data: { name: 'Production' } } }]);
  });

  it('hands back each touched item once, in the order first touched', async () => {
    const made = production();
    await oracle.apply(made, 'inbound');
    const first = renamed('env00002', 'Live');
    const second = renamed('env00001', 'Test');
    const third = renamed('env00002', 'Prod');
    for (const batch of [first, second, third]) await oracle.apply(batch, 'person');

    const undo = await undoRefusedWrites(WS, idsOf(third, second, first, first));

    expect(undo.removed).toEqual([...first.mutations, ...second.mutations, ...third.mutations]);
    expect(undo.items).toMatchObject([
      { id: 'env00002', asLeft: { data: { name: 'Prod' } } },
      { id: 'env00001', asLeft: { data: { name: 'Test' } } },
    ]);
    expect(nameOf('env00001')).toBe('Staging');
    expect(nameOf('env00002')).toBe('Production');
    expect(said).toEqual([WS]);
  });

  it('hands back two kinds of item that share an id as two', async () => {
    const sharing: ScriptPackage = {
      schemaVersion: 5,
      uid: 'env00001',
      path: 'packages/utils',
      name: 'utils',
      source: 'module.exports = {};',
    };
    const made = seedScriptPackage(sharing, ctxFor(WS));
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(made, 'person');
    await oracle.apply(refused, 'person');

    const { items } = await undoRefusedWrites(WS, idsOf(made, refused));

    expect(items.map((item) => [item.type, item.id])).toEqual([
      [SCRIPT_PACKAGE_ENTITY_TYPE, 'env00001'],
      [ENVIRONMENT_ENTITY_TYPE, 'env00001'],
    ]);
  });

  it('hands the log a write named twice once', async () => {
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(refused, 'person');

    await undoRefusedWrites(WS, [...idsOf(refused), ...idsOf(refused)]);

    expect(log.removalsAsked).toEqual([idsOf(refused)]);
  });

  it('leaves a write the host made, one a back end sent and one the log does not hold, and re-makes nothing', async () => {
    const sent = renamed('env00001', 'From the back end');
    const hosts = renamed('env00001', "The host's own");
    await oracle.apply(sent, 'inbound');
    await oracle.apply(hosts, 'host');
    const kept = await rowsOf(log);
    const revision = oracle.revision;

    const undo = await undoRefusedWrites(WS, [...idsOf(sent, hosts), 'not-held']);

    expect(undo.removed).toEqual([]);
    expect(undo.items).toEqual([]);
    expect([...undo.leftAlone]).toEqual([...idsOf(sent, hosts), 'not-held'].map((id) => [id, 'not-a-persons']));
    expect(await rowsOf(log)).toEqual(kept);
    expect(oracle.revision).toBe(revision);
    expect(nameOf('env00001')).toBe("The host's own");
    expect(said).toEqual([]);
  });

  it('leaves a row the log holds that nobody is known to have made', async () => {
    const seeded = renamed('env00001', 'Seeded');
    await log.appendAll(seeded.mutations);
    const kept = await rowsOf(log);

    const undo = await undoRefusedWrites(WS, idsOf(seeded));

    expect(undo.removed).toEqual([]);
    expect([...undo.leftAlone]).toEqual(idsOf(seeded).map((id) => [id, 'not-a-persons']));
    expect(await rowsOf(log)).toEqual(kept);
    expect(said).toEqual([]);
  });

  it("takes the person's writes alone out of a mixed call", async () => {
    const sent = renamed('env00001', 'From the back end');
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(sent, 'inbound');
    await oracle.apply(refused, 'person');

    const undo = await undoRefusedWrites(WS, idsOf(sent, refused));

    expect(undo.removed).toEqual(refused.mutations);
    expect([...undo.leftAlone]).toEqual(idsOf(sent).map((id) => [id, 'not-a-persons']));
    expect(nameOf('env00001')).toBe('From the back end');
  });

  it('lets an undone write land again', async () => {
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(refused, 'person');
    await undoRefusedWrites(WS, idsOf(refused));

    const again = await oracle.apply(refused, 'inbound');

    expect(again.outcomes.map(({ outcome }) => outcome.status)).not.toContain('duplicate');
    expect(nameOf('env00001')).toBe('Renamed');
  });

  it("forgets the write in the wire's seen set", async () => {
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(refused, 'person');
    for (const env of refused.mutations) rememberApplied(env);

    await undoRefusedWrites(WS, idsOf(refused));

    expect(idsOf(refused).map(hasRecentlyApplied)).toEqual([false]);
  });

  it("keeps a write left alone in the wire's seen set", async () => {
    const sent = renamed('env00001', 'From the back end');
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(sent, 'inbound');
    await oracle.apply(refused, 'person');
    for (const env of [...sent.mutations, ...refused.mutations]) rememberApplied(env);

    await undoRefusedWrites(WS, idsOf(sent, refused));

    expect(idsOf(sent, refused).map(hasRecentlyApplied)).toEqual([true, false]);
  });

  it('rejects and leaves the store as it was where the removal fails', async () => {
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(refused, 'person');
    const kept = await rowsOf(log);
    log.removalFails = true;

    await expect(undoRefusedWrites(WS, idsOf(refused))).rejects.toThrow('the log cannot remove');

    expect(await rowsOf(log)).toEqual(kept);
    expect(nameOf('env00001')).toBe('Renamed');
    expect(said).toEqual([]);
  });

  it('takes nothing out of the log while an apply is still running', async () => {
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(refused, 'person');
    const rows = await rowsOf(log);
    const append = latch();
    log.appendWaitsFor = append.opened;
    const running = oracle.apply(renamed('env00001', 'From the back end'), 'inbound');

    const undoing = undoRefusedWrites(WS, idsOf(refused));
    await turn();

    expect(await rowsOf(log)).toEqual(rows);

    append.open();
    await running;
    const undo = await undoing;
    expect(undo.removed).toEqual(refused.mutations);
    expect(nameOf('env00001')).toBe('From the back end');
  });

  it('hands what it is about to take to a step that runs before anything leaves the log', async () => {
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(refused, 'person');
    const held = await rowsOf(log);
    const seen: Array<{ rows: string[]; name: string | undefined; taking: RefusedWritesTaking }> = [];

    await undoRefusedWrites(WS, idsOf(refused), async (taking) => {
      seen.push({ rows: await rowsOf(log), name: nameOf('env00001'), taking });
    });

    expect(seen).toHaveLength(1);
    expect(seen[0].rows).toEqual(held);
    expect(seen[0].name).toBe('Renamed');
    expect(seen[0].taking.writes).toEqual(refused.mutations);
    expect(seen[0].taking.items).toMatchObject([
      { type: ENVIRONMENT_ENTITY_TYPE, id: 'env00001', asLeft: { data: { name: 'Renamed' } } },
    ]);
    expect(nameOf('env00001')).toBe('Staging');
  });

  it('undoes nothing and rejects where the step before the take rejects', async () => {
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(refused, 'person');
    const kept = await rowsOf(log);

    await expect(
      undoRefusedWrites(WS, idsOf(refused), async () => {
        throw new Error('not kept');
      }),
    ).rejects.toThrow('not kept');

    expect(await rowsOf(log)).toEqual(kept);
    expect(nameOf('env00001')).toBe('Renamed');
    expect(said).toEqual([]);
  });

  it('calls no step where nothing is undone', async () => {
    const hosts = renamed('env00001', "The host's own");
    await oracle.apply(hosts, 'host');
    let called = 0;

    await undoRefusedWrites(WS, idsOf(hosts), async () => {
      called += 1;
    });

    expect(called).toBe(0);
  });

  it("hands a step the person's writes alone out of a mixed call", async () => {
    const sent = renamed('env00001', 'From the back end');
    const refused = renamed('env00001', 'Renamed');
    await oracle.apply(sent, 'inbound');
    await oracle.apply(refused, 'person');
    const handed: MutationEnvelope[][] = [];

    await undoRefusedWrites(WS, idsOf(sent, refused), async (taking) => {
      handed.push([...taking.writes]);
    });

    expect(handed).toEqual([refused.mutations]);
  });

  it('builds a scope that is not resident for the undo and lets it go after', async () => {
    const OTHER = 'ws-2';
    const made = seedEnvironment(environment('env00009', 'Staging'), ctxFor(OTHER));
    const refused = renameEnvironment(ctxFor(OTHER), { envId: 'env00009', name: 'Renamed' }).batch;
    const others = new InMemoryMutationLog();
    await others.appendAll(made.mutations, 'inbound');
    await others.appendAll(refused.mutations, 'person');
    __initSyncServiceForTests(WS, { log: others });
    expect(getOracleForWorkspace(OTHER)).toBeNull();

    const undo = await undoRefusedWrites(OTHER, idsOf(refused));

    expect(undo.removed).toEqual(refused.mutations);
    expect(undo.items).toMatchObject([{ id: 'env00009', asLeft: { data: { name: 'Renamed' } } }]);
    expect(await rowsOf(others)).toEqual(idsOf(made));
    expect(said).toEqual([OTHER]);
    expect(getOracleForWorkspace(OTHER)).toBeNull();
  });

  it('lets a scope that is not resident go where it finds nothing to undo', async () => {
    const OTHER = 'ws-2';
    const made = seedEnvironment(environment('env00009', 'Staging'), ctxFor(OTHER));
    const others = new InMemoryMutationLog();
    await others.appendAll(made.mutations, 'inbound');
    __initSyncServiceForTests(WS, { log: others });

    const undo = await undoRefusedWrites(OTHER, idsOf(made));

    expect(undo.removed).toEqual([]);
    expect(getOracleForWorkspace(OTHER)).toBeNull();
  });

  it('lets a scope that is not resident go where the removal fails', async () => {
    const OTHER = 'ws-2';
    const made = seedEnvironment(environment('env00009', 'Staging'), ctxFor(OTHER));
    const refused = renameEnvironment(ctxFor(OTHER), { envId: 'env00009', name: 'Renamed' }).batch;
    const others = new SteppedLog();
    await others.appendAll(made.mutations, 'inbound');
    await others.appendAll(refused.mutations, 'person');
    others.removalFails = true;
    __initSyncServiceForTests(WS, { log: others });

    await expect(undoRefusedWrites(OTHER, idsOf(refused))).rejects.toThrow('the log cannot remove');

    expect(getOracleForWorkspace(OTHER)).toBeNull();
  });

  it("holds no create outside the workspace list: a write shaped as the list's add is undone", async () => {
    const kept = await rowsOf(log);
    const shaped: MutationEnvelope = {
      ...renamed('env00001', 'Renamed').mutations[0],
      mutationId: 'shaped-as-the-lists-add',
      body: {
        kind: 'addToSet',
        type: EXTENSION_WORKSPACE_ENTITY_TYPE,
        id: EXTENSION_WORKSPACE_ID,
        path: EXTENSION_WORKSPACES_SET_PATH,
        itemId: 'ws-team',
        item: { id: 'ws-team', kind: 'team', name: 'Team', createdAt: NOW, updatedAt: NOW, orgId: 'org-test' },
      },
    };
    await log.append(shaped, 'person');

    const undo = await undoRefusedWrites(WS, [shaped.mutationId]);

    expect(undo.removed).toEqual([shaped]);
    expect(undo.leftAlone.size).toBe(0);
    expect(await rowsOf(log)).toEqual(kept);
  });
});

describe('the undo in the workspace list', () => {
  const GLOBAL = EXTENSION_WORKSPACE_GLOBAL_SCOPE;
  let list: EntityOracle;

  const slot = (id: string, name: string, visibility?: string): ExtensionWorkspaceSlot => ({
    id,
    kind: 'team',
    name,
    createdAt: NOW,
    updatedAt: NOW,
    orgId: 'org-test',
    ...(visibility === undefined ? {} : { visibility }),
  });
  const set = (held: ExtensionWorkspaceSlot, orderKey = 'm'): MutationBatch =>
    setExtensionWorkspace(ctxFor(GLOBAL), { slot: held, orderKey }).batch;
  const slots = () =>
    list.liveOrderedSetItems(EXTENSION_WORKSPACE_ENTITY_TYPE, EXTENSION_WORKSPACE_ID, EXTENSION_WORKSPACES_SET_PATH);
  const held = (id: string) => slots().find((entry) => entry.itemId === id);
  /** The workspaces whose purge no runner has spent: this rig attaches none. */
  const purgesPending = async (): Promise<string[]> => {
    const intents = getGlobalPendingIntents();
    if (!intents) throw new Error('the workspace list has no intents');
    return (await intents.list()).filter((intent) => intent.kind === PURGE_WORKSPACE_DATA).map((intent) => intent.key);
  };

  beforeEach(async () => {
    __initGlobalSyncServiceForTests();
    await whenGlobalHydrated();
    const engine = getGlobalOracle();
    if (!engine) throw new Error('the workspace list has no engine');
    list = engine;
    await list.apply(set(slot('ws-team', 'Team')), 'inbound');
  });

  it('undoes a rename', async () => {
    const refused = set(slot('ws-team', 'Renamed'));
    await list.apply(refused, 'person');
    expect(held('ws-team')?.item).toMatchObject({ name: 'Renamed' });

    const undo = await undoRefusedWrites(GLOBAL, idsOf(refused));

    expect(held('ws-team')?.item).toMatchObject({ name: 'Team' });
    expect(undo.removed).toEqual(refused.mutations);
    expect(undo.items.map((item) => [item.type, item.id])).toEqual([
      [EXTENSION_WORKSPACE_ENTITY_TYPE, EXTENSION_WORKSPACE_ID],
    ]);
    expect(said).toEqual([GLOBAL]);
  });

  it('undoes a visibility flip', async () => {
    const refused = set(slot('ws-team', 'Team', 'internal'));
    await list.apply(refused, 'person');
    expect(held('ws-team')?.item).toMatchObject({ visibility: 'internal' });

    await undoRefusedWrites(GLOBAL, idsOf(refused));

    expect(held('ws-team')?.item).toEqual(slot('ws-team', 'Team'));
    expect(said).toEqual([GLOBAL]);
  });

  it('undoes a reorder', async () => {
    const refused = moveExtensionWorkspaceBefore(ctxFor(GLOBAL), { id: 'ws-team', orderKey: 'g' }).batch;
    await list.apply(refused, 'person');
    expect(held('ws-team')?.key).toBe('g');

    await undoRefusedWrites(GLOBAL, idsOf(refused));

    expect(held('ws-team')?.key).toBe('m');
    expect(said).toEqual([GLOBAL]);
  });

  it('leaves a create, and re-makes nothing', async () => {
    const refused = set(slot('ws-docs', 'Docs'), 'n');
    await list.apply(refused, 'person');

    const undo = await undoRefusedWrites(GLOBAL, idsOf(refused));

    expect(undo.removed).toEqual([]);
    expect([...undo.leftAlone]).toEqual(idsOf(refused).map((id) => [id, 'workspace-create']));
    expect(held('ws-docs')?.item).toMatchObject({ name: 'Docs' });
    expect(said).toEqual([]);
  });

  it('undoes a removal, and spends the purge it left', async () => {
    const refused = removeExtensionWorkspace(ctxFor(GLOBAL), { id: 'ws-team' }).batch;
    await list.apply(refused, 'person');
    expect(held('ws-team')).toBeUndefined();
    expect(await purgesPending()).toEqual(['ws-team']);

    const undo = await undoRefusedWrites(GLOBAL, idsOf(refused));

    expect(undo.removed).toEqual(refused.mutations);
    expect(undo.leftAlone.size).toBe(0);
    expect(held('ws-team')?.item).toEqual(slot('ws-team', 'Team'));
    expect(await purgesPending()).toEqual([]);
    expect(said).toEqual([GLOBAL]);
  });

  it("leaves the workspace off the list, its purge unspent, where a back end's removal of it is held too", async () => {
    const refused = removeExtensionWorkspace(ctxFor(GLOBAL), { id: 'ws-team' }).batch;
    const theBackEnds = removeExtensionWorkspace(ctxFor(GLOBAL), { id: 'ws-team' }).batch;
    await list.apply(refused, 'person');
    await list.apply(theBackEnds, 'inbound');

    const undo = await undoRefusedWrites(GLOBAL, idsOf(refused));

    expect(undo.removed).toEqual(refused.mutations);
    expect(held('ws-team')).toBeUndefined();
    expect(await purgesPending()).toEqual(['ws-team']);
    expect(said).toEqual([GLOBAL]);
  });

  it('undoes the rename alone where a create and a rename are named together', async () => {
    const made = set(slot('ws-docs', 'Docs'), 'n');
    const refused = set(slot('ws-docs', 'Renamed'), 'n');
    await list.apply(made, 'person');
    await list.apply(refused, 'person');

    const undo = await undoRefusedWrites(GLOBAL, idsOf(made, refused));

    expect(undo.removed).toEqual(refused.mutations);
    expect([...undo.leftAlone]).toEqual(idsOf(made).map((id) => [id, 'workspace-create']));
    expect(held('ws-docs')?.item).toMatchObject({ name: 'Docs' });
    expect(said).toEqual([GLOBAL]);
  });

  it("leaves a create a back end sent as not a person's, beside a person's rename", async () => {
    const sent = set(slot('ws-docs', 'Docs'), 'n');
    const refused = set(slot('ws-team', 'Renamed'));
    await list.apply(sent, 'inbound');
    await list.apply(refused, 'person');

    const undo = await undoRefusedWrites(GLOBAL, idsOf(sent, refused));

    expect(undo.removed).toEqual(refused.mutations);
    expect([...undo.leftAlone]).toEqual(idsOf(sent).map((id) => [id, 'not-a-persons']));
    expect(held('ws-docs')?.item).toMatchObject({ name: 'Docs' });
  });

  it('waits for the replay of a workspace list still booting', async () => {
    const made = set(slot('ws-docs', 'Docs'), 'n');
    const refused = set(slot('ws-docs', 'Renamed'), 'n');
    const booting = new SteppedLog();
    await booting.appendAll(made.mutations, 'inbound');
    await booting.appendAll(refused.mutations, 'person');
    const rows = await rowsOf(booting);
    const replay = latch();
    booting.nextReadWaitsFor = replay.opened;
    __initGlobalSyncServiceForTests({ log: booting });

    const undoing = undoRefusedWrites(GLOBAL, idsOf(refused));
    await turn();

    expect(await rowsOf(booting)).toEqual(rows);

    replay.open();
    const undo = await undoing;
    expect(undo.removed).toEqual(refused.mutations);
    expect(undo.items.map((item) => item.asLeft)).not.toContain(null);
  });

  it('rejects before the workspace list has an engine', async () => {
    disposeGlobal();

    await expect(undoRefusedWrites(GLOBAL, ['any'])).rejects.toThrow('global sync service not initialized');
  });
});
