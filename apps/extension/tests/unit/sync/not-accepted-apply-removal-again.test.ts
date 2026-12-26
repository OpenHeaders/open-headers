/**
 * A refused removal of a workspace applied again (the Permissions plan,
 * section 5), against the real engine of the workspace list, the
 * workspace store over it and an entry the host's own undo kept: the
 * workspace is deleted by the store's own delete, as the person and
 * judged at the door, this host's pointer moved to a neighbour, and the
 * entry leaves the workspace's record after it; the list's writes kept
 * before the removal are not run; and the entry stays, the workspace
 * with it, where the workspace is the last of its place, where the
 * person does not hold the delete and where the list does not take the
 * removal — and stays too where the workspace has left the list by then.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  getIdentitySnapshot,
  installIdentitySnapshot,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  type ExtensionWorkspaceSlot,
  extensionWorkspaceRemovedBy,
  type MutationBatch,
  type MutationEnvelope,
  type MutatorContext,
  moveExtensionWorkspaceBefore,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  type NotAcceptedEntry,
  notAcceptedEntriesOf,
  PURGE_WORKSPACE_DATA,
  removeExtensionWorkspace,
  setExtensionWorkspace,
} from '@openheaders/core/sync';
import type { SyntheticIdentityRecord } from '@openheaders/core/types';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import {
  __initGlobalSyncServiceForTests,
  disposeGlobal,
  getGlobalMutationLog,
  getGlobalOracle,
  getGlobalPendingIntents,
  whenGlobalHydrated,
} from '@openheaders/oracle/sync/global-service';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { __resetMutationStreamBridgeForTests } from '@openheaders/oracle/sync/mutation-stream-bridge';
import type { EntityOracle } from '@openheaders/oracle/sync/oracle';
import { InMemoryPendingIntents } from '@openheaders/oracle/sync/pending-intents';
import { applyNotAcceptedEntriesAgain, keepAndUndoRefusedWrites } from '@openheaders/oracle/sync/refusal';
import { acquireScopeEngine } from '@openheaders/oracle/sync/scope-engine-accessor';
import {
  __initSyncServiceForTests,
  __setWireDepsFactoryForTests,
  dispose as disposeSyncService,
} from '@openheaders/oracle/sync/service';
import { madeFor } from '@openheaders/oracle/sync/write-source';
import {
  bridgeExtensionWorkspaceSyncEngine,
  listWorkspaces,
  peekActiveWorkspaceId,
  __resetForTests as resetWorkspaceStore,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installBackingStorage, installHostStorage } from '../../helpers/chrome-storage-backing';

const GLOBAL = EXTENSION_WORKSPACE_GLOBAL_SCOPE;
const TEAM = 'ws-team';
const DOCS = 'ws-docs';
const NOW = '2026-12-01T00:00:00.000Z';
const AT = 1_800_000_000_000;

const READS: readonly WorkspaceAct[] = ['workspace:read'];
const OWNS: readonly WorkspaceAct[] = [...READS, 'workspace:update', 'workspace:delete'];

const THE_REMOVAL = { itemType: EXTENSION_WORKSPACE_ENTITY_TYPE, itemId: TEAM };

let clock = 0;
const atTheList = (): MutatorContext => {
  clock += 1;
  return {
    workspaceId: GLOBAL,
    orgId: 'org-test',
    hlc: { physicalMs: 1_000 + clock, logical: 0, nodeId: 'node-a' },
    surfaceId: 'workbench',
    deviceId: 'device-a',
  };
};

const slot = (id: string, name: string): ExtensionWorkspaceSlot => ({
  id,
  kind: 'team',
  name,
  createdAt: NOW,
  updatedAt: NOW,
  orgId: 'org-test',
});
const made = (held: ExtensionWorkspaceSlot, orderKey: string): MutationBatch =>
  setExtensionWorkspace(atTheList(), { slot: held, orderKey }).batch;
const removed = (id: string): MutationBatch => removeExtensionWorkspace(atTheList(), { id }).batch;
const moved = (id: string, orderKey: string): MutationBatch =>
  moveExtensionWorkspaceBefore(atTheList(), { id, orderKey }).batch;

let person: SyntheticIdentityRecord;
let list: EntityOracle;
let logs: Map<string, InMemoryMutationLog>;

const logOf = (workspaceId: string): InMemoryMutationLog => {
  const held = logs.get(workspaceId);
  if (held) return held;
  const fresh = new InMemoryMutationLog();
  logs.set(workspaceId, fresh);
  return fresh;
};

/** The team's server said the host's own person holds exactly `acts` on both workspaces. */
function seat(acts: readonly WorkspaceAct[]): void {
  const held: ReadonlySet<WorkspaceAct> = new Set(acts);
  installIdentitySnapshot({
    record: person,
    wras: [],
    saidActsByWorkspaceId: new Map([
      [TEAM, held],
      [DOCS, held],
    ]),
  });
}

/** The person makes each batch as an owner, is made a reader, and the host keeps and undoes what was refused. */
async function refuse(...batches: MutationBatch[]): Promise<void> {
  seat(OWNS);
  for (const batch of batches) expect((await list.apply(batch, 'person')).ok).toBe(true);
  seat(READS);
  const ids = batches.flatMap((batch) => batch.mutations.map((env) => env.mutationId));
  await keepAndUndoRefusedWrites(GLOBAL, ids, { act: 'workspace:delete' }, () => AT);
}

/** The entries the workspace's own record holds, as its engine reads them now. */
async function entriesOf(workspaceId: string): Promise<NotAcceptedEntry[]> {
  const scope = acquireScopeEngine(workspaceId);
  try {
    await scope.hydrated;
    return notAcceptedEntriesOf(
      scope.oracle.liveOrderedSetItems(NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ID, NOT_ACCEPTED_ENTRIES_PATH),
    );
  } finally {
    scope.release();
  }
}

async function rowsOfTheList(): Promise<MutationEnvelope[]> {
  const log = getGlobalMutationLog();
  if (!log) throw new Error('the workspace list has no log');
  const rows: MutationEnvelope[] = [];
  for await (const env of log.readAll()) rows.push(env);
  return rows;
}

async function purgesPending(): Promise<string[]> {
  const intents = getGlobalPendingIntents();
  if (!intents) throw new Error('the workspace list has no intents');
  return (await intents.list())
    .filter((intent) => intent.kind === PURGE_WORKSPACE_DATA)
    .map((intent) => intent.key)
    .sort();
}

const listed = (): string[] => listWorkspaces().map((workspace) => workspace.id);

beforeEach(async () => {
  installBackingStorage();
  await installHostStorage();
  person = await ensureSyntheticIdentity({ hostKind: 'browser', now: '2026-12-10T00:00:00.000Z' });
  seat(OWNS);
  clock = 0;
  __resetMutationStreamBridgeForTests();
  resetWorkspaceStore();
  setOracleHostHooks({});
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
  await list.apply(made(slot(TEAM, 'Team'), 'm'), 'inbound');
  await list.apply(made(slot(DOCS, 'Docs'), 'n'), 'inbound');
  await bridgeExtensionWorkspaceSyncEngine();
});

afterEach(() => {
  vi.restoreAllMocks();
  disposeSyncService();
  disposeGlobal();
  setOracleHostHooks({});
  clearIdentitySnapshot();
});

describe('a refused removal of a workspace applied again by a person who holds its delete', () => {
  it('deletes the workspace as the person, moves the pointer to a neighbour, and takes the entry out', async () => {
    const refused = removed(TEAM);
    await refuse(refused);
    expect(listed()).toEqual([TEAM, DOCS]);
    expect(peekActiveWorkspaceId()).toBe(TEAM);
    expect(await entriesOf(TEAM)).toMatchObject([{ ...THE_REMOVAL, name: 'Team' }]);
    expect(await purgesPending()).toEqual([]);
    seat(OWNS);

    const outcomes = await applyNotAcceptedEntriesAgain(TEAM, [THE_REMOVAL], 'person');

    expect(outcomes).toEqual([{ ...THE_REMOVAL, applied: true }]);
    expect(listed()).toEqual([DOCS]);
    expect(peekActiveWorkspaceId()).toBe(DOCS);
    expect(await entriesOf(TEAM)).toEqual([]);
    expect(await purgesPending()).toEqual([TEAM]);

    const removals = (await rowsOfTheList()).filter((env) => extensionWorkspaceRemovedBy(env.body) === TEAM);
    expect(removals).toHaveLength(1);
    expect(removals[0].mutationId).not.toBe(refused.mutations[0].mutationId);
    const log = getGlobalMutationLog();
    expect([...((await log?.makersOf([removals[0].mutationId])) ?? []).values()]).toEqual(['person']);
  });

  it('names the person as the author of the removal where the host applies it for somebody named', async () => {
    await refuse(removed(TEAM));
    seat(OWNS);
    const forJohnDoe = madeFor({ userId: 'user-john-doe', snapshot: getIdentitySnapshot() });

    const outcomes = await applyNotAcceptedEntriesAgain(TEAM, [THE_REMOVAL], forJohnDoe);

    expect(outcomes).toEqual([{ ...THE_REMOVAL, applied: true }]);
    const removals = (await rowsOfTheList()).filter((env) => extensionWorkspaceRemovedBy(env.body) === TEAM);
    expect(removals.map((env) => env.origin.userId)).toEqual(['user-john-doe']);
  });

  it("runs the removal alone where the list's writes kept before it are in the entry", async () => {
    await refuse(moved(TEAM, 'z'), removed(TEAM));
    expect(listed()).toEqual([TEAM, DOCS]);
    const [entry] = await entriesOf(TEAM);
    expect(entry.writes.map((write) => write.body.kind)).toEqual(['moveBefore', 'removeFromSet']);
    seat(OWNS);

    const outcomes = await applyNotAcceptedEntriesAgain(TEAM, [THE_REMOVAL], 'person');

    expect(outcomes).toEqual([{ ...THE_REMOVAL, applied: true }]);
    expect(listed()).toEqual([DOCS]);
    expect(await entriesOf(TEAM)).toEqual([]);
    expect((await rowsOfTheList()).filter((env) => env.body.kind === 'moveBefore')).toEqual([]);
  });
});

describe('a refused removal of a workspace that is not applied again', () => {
  it('stays, the workspace with it, where the workspace is the last of its place', async () => {
    await refuse(removed(TEAM));
    await list.apply(removed(DOCS), 'inbound');
    expect(listed()).toEqual([TEAM]);
    const kept = await entriesOf(TEAM);
    const heldBefore = (await rowsOfTheList()).length;
    seat(OWNS);

    const outcomes = await applyNotAcceptedEntriesAgain(TEAM, [THE_REMOVAL], 'person');

    expect(outcomes).toEqual([{ ...THE_REMOVAL, applied: false, reason: 'last-workspace' }]);
    expect(listed()).toEqual([TEAM]);
    expect(await entriesOf(TEAM)).toEqual(kept);
    expect(await rowsOfTheList()).toHaveLength(heldBefore);
  });

  it('stays, the workspace with it, where the person does not hold the delete', async () => {
    await refuse(removed(TEAM));
    const kept = await entriesOf(TEAM);
    const heldBefore = (await rowsOfTheList()).length;

    const outcomes = await applyNotAcceptedEntriesAgain(TEAM, [THE_REMOVAL], 'person');

    expect(outcomes).toEqual([{ ...THE_REMOVAL, applied: false, reason: 'permission-denied' }]);
    expect(listed()).toEqual([TEAM, DOCS]);
    expect(peekActiveWorkspaceId()).toBe(TEAM);
    expect(await entriesOf(TEAM)).toEqual(kept);
    expect(await rowsOfTheList()).toHaveLength(heldBefore);
  });

  it('stays, and is answered as not applied, where the workspace has left the list by then', async () => {
    await refuse(removed(TEAM));
    await list.apply(removed(TEAM), 'inbound');
    expect(listed()).toEqual([DOCS]);
    const kept = await entriesOf(TEAM);
    expect(kept).toMatchObject([THE_REMOVAL]);
    seat(OWNS);

    const outcomes = await applyNotAcceptedEntriesAgain(TEAM, [THE_REMOVAL], 'person');

    expect(outcomes).toEqual([{ ...THE_REMOVAL, applied: false, reason: 'not-applied' }]);
    expect(await entriesOf(TEAM)).toEqual(kept);
  });

  it('stays, the workspace with it, as not applied and not as refused, where the list does not take the removal', async () => {
    await refuse(removed(TEAM));
    const kept = await entriesOf(TEAM);
    const heldBefore = (await rowsOfTheList()).length;
    seat(OWNS);
    // The list's engine answers the removal as not written, for a reason that is not the door's.
    vi.spyOn(list, 'apply').mockResolvedValueOnce({
      ok: false,
      outcomes: [],
      failure: { mutationId: 'm-removed', status: 'schema-rejected', detail: 'the list takes no such removal' },
    });

    const outcomes = await applyNotAcceptedEntriesAgain(TEAM, [THE_REMOVAL], 'person');

    expect(outcomes).toEqual([{ ...THE_REMOVAL, applied: false, reason: 'not-applied' }]);
    expect(listed()).toEqual([TEAM, DOCS]);
    expect(await entriesOf(TEAM)).toEqual(kept);
    expect(await rowsOfTheList()).toHaveLength(heldBefore);
  });
});
