/**
 * A host's refusal sink (the Permissions plan, section 5), against the
 * real engine of the workspace list, the workspace store over it, each
 * workspace's own engine and the list's coordination runner:
 *   - inside one hand the list's refusal goes first, so a refused create
 *     is kept as a copy with its items and the items' own refusal, handed
 *     ahead of it, finds a workspace the list no longer holds;
 *   - a refused rename is undone and kept, the create beside it standing;
 *   - one refusal at a time: a second hand waits for the first, so the
 *     writes of a workspace are taken once its refused removal is undone,
 *     and a hand that rejects leaves the next one taken;
 *   - a refusal of a workspace the list does not hold builds nothing;
 *   - a back end's refusal is taken for the Orgs bound to it alone, the
 *     host's own for an Org bound to one too;
 *   - a refused removal waits for its purge to end, and the workspace's
 *     stored data is whole after the undo.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  getOrgBackendBindings,
  installIdentitySnapshot,
  recordJoinedOrg,
  refreshIdentitySnapshotFromHostStorage,
  setPinnedBackendIds,
  WORKSPACE_ACTS,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import {
  ENVIRONMENT_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  type ExtensionWorkspaceSlot,
  extensionWorkspaceNamedBy,
  extensionWorkspaceRemovedBy,
  invalidateAllWorkspaceOrgCache,
  type MutationEnvelope,
  type MutatorContext,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  type NotAcceptedEntry,
  nameInItemData,
  notAcceptedEntriesOf,
  setExtensionWorkspace,
  setWorkspaceOrgResolver,
} from '@openheaders/core/sync';
import { seedEnvironment } from '@openheaders/core/sync-builders/projections/env-projection';
import type { Environment, ExtensionWorkspace, Org, SyntheticIdentityRecord } from '@openheaders/core/types';
import { type BlobBackend, setBlobBackend } from '@openheaders/oracle/files';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import {
  __initGlobalSyncServiceForTests,
  attachGlobalWorkspaceCoordRunner,
  disposeGlobal,
  getGlobalOracle,
  whenGlobalHydrated,
} from '@openheaders/oracle/sync/global-service';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { __resetMutationStreamBridgeForTests } from '@openheaders/oracle/sync/mutation-stream-bridge';
import { InMemoryPendingIntents } from '@openheaders/oracle/sync/pending-intents';
import { createRefusedWritesSink, type RefusedWritesSink } from '@openheaders/oracle/sync/refusal';
import { acquireScopeEngine } from '@openheaders/oracle/sync/scope-engine-accessor';
import {
  __initSyncServiceForTests,
  __setWireDepsFactoryForTests,
  dispose as disposeSyncService,
} from '@openheaders/oracle/sync/service';
import {
  bridgeExtensionWorkspaceSyncEngine,
  createWorkspace,
  deleteWorkspace,
  getWorkspace,
  listWorkspaces,
  onWorkspaceStoreChange,
  peekActiveWorkspaceId,
  __resetForTests as resetWorkspaceStore,
  seedWorkspace,
  setActiveWorkspaceById,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import { purgeWorkspaceData } from '@openheaders/oracle/workspace/workspace-coordinator';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installBackingStorage, installHostStorage, snapshotStorage } from '../../helpers/chrome-storage-backing';

const GLOBAL = EXTENSION_WORKSPACE_GLOBAL_SCOPE;
const TEAM_ORG = 'org-team';
const TEAM: Org = { id: TEAM_ORG, name: 'openheaders.io', hostKind: 'daemon', isPrivate: false };
const TEAMS_BACKEND = 'backend-of-the-team';
const ANOTHER_BACKEND = 'backend-of-another';
const HOME = 'ws-home';
const PAYMENTS = 'ws-payments';

const READS: readonly WorkspaceAct[] = ['workspace:read'];
const STAGING = { itemType: ENVIRONMENT_ENTITY_TYPE, itemId: 'env00001' };

/** The workspace list's log, which can be made to refuse one removal. */
class ListLog extends InMemoryMutationLog {
  refusesTheNextRemoval = false;

  override async removeMutations(mutationIds: readonly string[]): Promise<MutationEnvelope[]> {
    if (this.refusesTheNextRemoval) {
      this.refusesTheNextRemoval = false;
      throw new Error('the log cannot remove');
    }
    return super.removeMutations(mutationIds);
  }
}

// The purge of a workspace's data goes through the blob store; it only has to answer.
const noBlobs: BlobBackend = {
  put: async () => {
    throw new Error('unused here');
  },
  get: async () => null,
  getByHash: async () => null,
  list: async () => [],
  delete: async () => false,
  rename: async () => null,
  clearWorkspace: async () => {},
};

let person: SyntheticIdentityRecord;
let homeOrg: string;
let listLog: ListLog;
let logs: Map<string, InMemoryMutationLog>;
let unsubscribe: (() => void) | null = null;
let clock = 0;
let sink: RefusedWritesSink;

/** The Orgs the host's drop of queued writes was asked for. */
let dropped: string[];

const logOf = (workspaceId: string): InMemoryMutationLog => {
  const held = logs.get(workspaceId);
  if (held) return held;
  const fresh = new InMemoryMutationLog();
  logs.set(workspaceId, fresh);
  return fresh;
};

const ctxOf = (workspaceId: string, orgId: string): MutatorContext => {
  clock += 1;
  return {
    workspaceId,
    orgId,
    hlc: { physicalMs: 9_000_000_000_000 + clock, logical: 0, nodeId: 'node-a' },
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

/** The team's server said the person holds `acts` on "Payments API". */
function seat(acts: readonly WorkspaceAct[]): void {
  installIdentitySnapshot({
    record: person,
    wras: [],
    joinedOrgs: [TEAM],
    saidActsByWorkspaceId: new Map([[PAYMENTS, new Set(acts)]]),
  });
}

/** The team's Org is bound to its back end, as a join on a host with one pinned back end leaves it. */
async function teamBoundToItsBackend(): Promise<void> {
  setPinnedBackendIds([TEAMS_BACKEND]);
  await recordJoinedOrg(TEAM, TEAMS_BACKEND);
  await refreshIdentitySnapshotFromHostStorage();
  expect(getOrgBackendBindings().get(TEAM_ORG)).toBe(TEAMS_BACKEND);
  seat(READS);
}

async function rowsOf(log: InMemoryMutationLog): Promise<MutationEnvelope[]> {
  const rows: MutationEnvelope[] = [];
  for await (const env of log.readAll()) rows.push(env);
  return rows;
}

const rowsNaming = async (workspaceId: string): Promise<MutationEnvelope[]> =>
  (await rowsOf(listLog)).filter((env) => extensionWorkspaceNamedBy(env.body) === workspaceId);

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

/** The name the workspace's engine reads its "Staging" environment by; `undefined` where it holds none. */
async function stagingIn(workspaceId: string): Promise<string | undefined> {
  const scope = acquireScopeEngine(workspaceId);
  try {
    await scope.hydrated;
    return nameInItemData(scope.oracle.materializeOne(ENVIRONMENT_ENTITY_TYPE, STAGING.itemId)?.data);
  } finally {
    scope.release();
  }
}

const listed = (): string[] => listWorkspaces().map((workspace) => workspace.id);

const storedKeysOf = (workspaceId: string): string[] =>
  Object.keys(snapshotStorage())
    .filter((key) => key.includes(workspaceId))
    .sort();

function theCopy(): ExtensionWorkspace {
  const copies = listWorkspaces().filter((workspace) => workspace.id !== HOME && workspace.id !== PAYMENTS);
  expect(copies).toHaveLength(1);
  return copies[0];
}

/** John Doe makes "Payments API" in the team's Org with a "Staging" environment, stands in it, and is made a reader. */
async function madeThenDemoted(): Promise<{ create: MutationEnvelope; staging: string[] }> {
  seat(WORKSPACE_ACTS);
  await createWorkspace({ id: PAYMENTS, name: 'Payments API', kind: 'team', orgId: TEAM_ORG });
  const [create] = await rowsNaming(PAYMENTS);

  const scope = acquireScopeEngine(PAYMENTS);
  let staging: string[];
  try {
    await scope.hydrated;
    const batch = seedEnvironment(environment(STAGING.itemId, 'Staging'), ctxOf(PAYMENTS, TEAM_ORG));
    expect((await scope.oracle.apply(batch, 'person')).ok).toBe(true);
    staging = batch.mutations.map((env) => env.mutationId);
  } finally {
    scope.release();
  }
  await setActiveWorkspaceById(PAYMENTS);
  seat(READS);
  return { create, staging };
}

/** The person renames "Payments API" in the list, as an owner. */
async function renamedTo(name: string): Promise<MutationEnvelope> {
  const held = getWorkspace(PAYMENTS);
  const list = getGlobalOracle();
  if (!held || !list) throw new Error('nothing to rename');
  const slot: ExtensionWorkspaceSlot = {
    id: held.id,
    kind: held.kind,
    name,
    createdAt: held.createdAt,
    updatedAt: held.updatedAt,
    orgId: held.orgId,
  };
  seat(WORKSPACE_ACTS);
  const batch = setExtensionWorkspace(ctxOf(GLOBAL, TEAM_ORG), { slot, orderKey: 'm' }).batch;
  expect((await list.apply(batch, 'person')).ok).toBe(true);
  seat(READS);
  return batch.mutations[0];
}

/** The person removes "Payments API" from the list, as an owner. */
async function removedFromTheList(): Promise<MutationEnvelope> {
  seat(WORKSPACE_ACTS);
  await deleteWorkspace(PAYMENTS);
  seat(READS);
  const removal = (await rowsNaming(PAYMENTS)).find((env) => extensionWorkspaceRemovedBy(env.body) === PAYMENTS);
  if (!removal) throw new Error('the delete left no removal');
  return removal;
}

beforeEach(async () => {
  installBackingStorage();
  await installHostStorage();
  setBlobBackend(noBlobs);
  person = await ensureSyntheticIdentity({ hostKind: 'browser', now: '2026-12-10T00:00:00.000Z' });
  homeOrg = person.org.id;
  seat(WORKSPACE_ACTS);
  clock = 0;
  dropped = [];
  sink = createRefusedWritesSink({
    dropQueued: async (orgId) => {
      dropped.push(orgId);
      return 0;
    },
  });
  __resetMutationStreamBridgeForTests();
  resetWorkspaceStore();
  setOracleHostHooks({});
  logs = new Map();
  listLog = new ListLog();
  __initSyncServiceForTests(HOME);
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
  __initGlobalSyncServiceForTests({ log: listLog });
  await whenGlobalHydrated();
  await bridgeExtensionWorkspaceSyncEngine();
  setWorkspaceOrgResolver((id) => (id === GLOBAL ? homeOrg : (getWorkspace(id)?.orgId ?? homeOrg)));
  unsubscribe = onWorkspaceStoreChange(() => invalidateAllWorkspaceOrgCache());
  await seedWorkspace({ id: HOME, name: 'Home', orgId: homeOrg });
  await setActiveWorkspaceById(HOME);
});

afterEach(() => {
  unsubscribe?.();
  unsubscribe = null;
  setWorkspaceOrgResolver(null);
  disposeSyncService();
  disposeGlobal();
  setOracleHostHooks({});
  setPinnedBackendIds([]);
  clearIdentitySnapshot();
});

describe("a host's refusal sink, inside one hand", () => {
  it("takes the list's refusal ahead of a workspace's handed before it: the create is kept as a copy with its items", async () => {
    const { create, staging } = await madeThenDemoted();

    await sink([
      { scopeId: PAYMENTS, mutationIds: staging, act: 'environment:create' },
      { scopeId: GLOBAL, mutationIds: [create.mutationId], act: 'workspace:create' },
    ]);

    const copy = theCopy();
    expect(listed()).toEqual([HOME, copy.id]);
    expect(peekActiveWorkspaceId()).toBe(copy.id);
    expect(await stagingIn(copy.id)).toBe('Staging');
    expect(await entriesOf(copy.id)).toMatchObject([
      { itemId: copy.id, keptAsCopy: true, act: 'workspace:create', writes: [create] },
    ]);
    expect(await entriesOf(copy.id)).toHaveLength(1);
    expect(await rowsOf(logOf(PAYMENTS))).toEqual([]);
    expect(dropped).toEqual([TEAM_ORG]);
  });

  it("undoes a refused rename and keeps it in the workspace's record, the create beside it standing", async () => {
    await madeThenDemoted();
    const rename = await renamedTo('Payments v2');

    await sink([{ scopeId: GLOBAL, mutationIds: [rename.mutationId], act: 'workspace:update' }]);

    expect(listed()).toEqual([HOME, PAYMENTS]);
    expect(getWorkspace(PAYMENTS)?.name).toBe('Payments API');
    expect(await entriesOf(PAYMENTS)).toMatchObject([
      { itemType: EXTENSION_WORKSPACE_ENTITY_TYPE, itemId: PAYMENTS, act: 'workspace:update', writes: [rename] },
    ]);
    expect(dropped).toEqual([]);
  });
});

describe("a host's refusal sink, one refusal at a time", () => {
  it('makes a second hand wait for the first', async () => {
    const { create, staging } = await madeThenDemoted();

    const first = sink([{ scopeId: GLOBAL, mutationIds: [create.mutationId] }]);
    const second = sink([{ scopeId: PAYMENTS, mutationIds: staging }]);
    await Promise.all([first, second]);

    const copy = theCopy();
    expect(listed()).toEqual([HOME, copy.id]);
    expect(await stagingIn(copy.id)).toBe('Staging');
    expect(await entriesOf(copy.id)).toHaveLength(1);
  });

  it("takes a second hand, of a workspace's own writes, after the first has undone that workspace's removal", async () => {
    const { staging } = await madeThenDemoted();
    await setActiveWorkspaceById(HOME);
    const removal = await removedFromTheList();

    const first = sink([{ scopeId: GLOBAL, mutationIds: [removal.mutationId] }]);
    const second = sink([{ scopeId: PAYMENTS, mutationIds: staging }]);
    await Promise.all([first, second]);

    expect(listed()).toEqual([HOME, PAYMENTS]);
    expect(await stagingIn(PAYMENTS)).toBeUndefined();
    expect(await entriesOf(PAYMENTS)).toContainEqual(expect.objectContaining({ ...STAGING, name: 'Staging' }));
  });

  it('rejects where a step does, and takes the same refusal handed again', async () => {
    const { create } = await madeThenDemoted();
    const refused = [{ scopeId: GLOBAL, mutationIds: [create.mutationId] }];
    listLog.refusesTheNextRemoval = true;

    await expect(sink(refused)).rejects.toThrow('the log cannot remove');
    expect(listed()).toEqual([HOME, PAYMENTS]);

    await sink(refused);

    const copy = theCopy();
    expect(listed()).toEqual([HOME, copy.id]);
    expect(await stagingIn(copy.id)).toBe('Staging');
  });
});

describe("a host's refusal sink, what it drops", () => {
  it('builds nothing for a workspace the list does not hold', async () => {
    await sink([{ scopeId: 'ws-gone', mutationIds: ['m-1'], act: 'environment:create' }]);

    expect(logs.has('ws-gone')).toBe(false);
    expect(listed()).toEqual([HOME]);
  });

  it("takes a workspace's refusal from the back end its Org is bound to, and drops another's", async () => {
    const { staging } = await madeThenDemoted();
    await teamBoundToItsBackend();

    await sink([{ scopeId: PAYMENTS, mutationIds: staging, backendId: ANOTHER_BACKEND }]);
    expect(await stagingIn(PAYMENTS)).toBe('Staging');
    expect(await entriesOf(PAYMENTS)).toEqual([]);

    await sink([{ scopeId: PAYMENTS, mutationIds: staging, backendId: TEAMS_BACKEND, act: 'environment:create' }]);
    expect(await stagingIn(PAYMENTS)).toBeUndefined();
    expect(await entriesOf(PAYMENTS)).toMatchObject([{ ...STAGING, name: 'Staging', act: 'environment:create' }]);
  });

  it("takes the list's refusal from the back end each write's Org is bound to, and drops another's", async () => {
    await madeThenDemoted();
    const rename = await renamedTo('Payments v2');
    await teamBoundToItsBackend();

    await sink([{ scopeId: GLOBAL, mutationIds: [rename.mutationId], backendId: ANOTHER_BACKEND }]);
    expect(getWorkspace(PAYMENTS)?.name).toBe('Payments v2');
    expect(await entriesOf(PAYMENTS)).toEqual([]);

    await sink([{ scopeId: GLOBAL, mutationIds: [rename.mutationId], backendId: TEAMS_BACKEND }]);
    expect(getWorkspace(PAYMENTS)?.name).toBe('Payments API');
    expect(await entriesOf(PAYMENTS)).toMatchObject([{ itemId: PAYMENTS, writes: [rename] }]);
  });

  it("takes the host's own refusal, which names no back end, for an Org bound to one", async () => {
    const { staging } = await madeThenDemoted();
    await teamBoundToItsBackend();

    await sink([{ scopeId: PAYMENTS, mutationIds: staging }]);

    expect(await stagingIn(PAYMENTS)).toBeUndefined();
    expect(await entriesOf(PAYMENTS)).toMatchObject([{ ...STAGING, name: 'Staging' }]);
  });
});

describe("a host's refusal sink, a refused removal whose purge is still running", () => {
  it("waits for the purge to end, and the workspace's stored data is whole after the undo", async () => {
    let endThePurge: () => void = () => {};
    const purgeMayEnd = new Promise<void>((resolve) => {
      endThePurge = resolve;
    });
    const purged: string[] = [];
    attachGlobalWorkspaceCoordRunner({
      getActiveWorkspaceId: peekActiveWorkspaceId,
      swap: async () => {},
      purge: async (workspaceId) => {
        await purgeMayEnd;
        await purgeWorkspaceData([workspaceId]);
        purged.push(workspaceId);
      },
    });
    await madeThenDemoted();
    await setActiveWorkspaceById(HOME);
    const stored = storedKeysOf(PAYMENTS);
    expect(stored.length).toBeGreaterThan(1);

    const removal = await removedFromTheList();

    const taken = sink([{ scopeId: GLOBAL, mutationIds: [removal.mutationId], act: 'workspace:delete' }]);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(purged).toEqual([]);
    expect(listed()).toEqual([HOME]);

    endThePurge();
    await taken;

    expect(purged).toEqual([PAYMENTS]);
    expect(listed()).toEqual([HOME, PAYMENTS]);
    expect(await entriesOf(PAYMENTS)).toMatchObject([
      { itemType: EXTENSION_WORKSPACE_ENTITY_TYPE, itemId: PAYMENTS, act: 'workspace:delete' },
    ]);
    await vi.waitFor(() => expect(storedKeysOf(PAYMENTS)).toEqual(stored));
  });
});
