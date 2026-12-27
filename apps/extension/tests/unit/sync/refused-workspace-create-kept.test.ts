/**
 * A refused create of a workspace kept as the person's own (the
 * Permissions plan, section 5), against the real engine of the workspace
 * list, the workspace store over it and each workspace's own engine:
 *   - the workspace is copied into the person's own Org under its name,
 *     its unsent items and its secrets in the copy, and the copy's record
 *     holds one entry of the copy itself, marked as kept, with the
 *     person's refused writes of the list that name it;
 *   - the pointer moves to the copy where the person stood in the
 *     refused workspace, and stays where they stood elsewhere;
 *   - the refused workspace leaves whole: the list's writes that name it,
 *     its own log, its engine where a reader holds it open, and its
 *     queued writes by the host's drop, kept all the same where that drop
 *     fails; the set of writes already seen forgets the writes taken out;
 *     a refusal that arrives after it does nothing;
 *   - what the refused workspace's record held moves into the copy's,
 *     an entry joining the one the record already holds of its item, and
 *     is applied again there;
 *   - a workspace the person took off the list themselves gets no copy,
 *     whichever of its two refusals came first;
 *   - a workspace a person did not make is left as it is;
 *   - where no copy can be made nothing is taken off, and where the list
 *     does not let the workspace go the copy is taken off again, so the
 *     same refusal handed over once more is kept once; the keep rejects
 *     with the list's first refusal whatever the taking back met.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  installIdentitySnapshot,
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
  PURGE_WORKSPACE_DATA,
  setExtensionWorkspace,
  setWorkspaceOrgResolver,
  VAULT_ENTITY_TYPE,
  VAULT_ID,
  VAULT_PATH,
} from '@openheaders/core/sync';
import { seedEnvironment } from '@openheaders/core/sync-builders/projections/env-projection';
import { seedVault } from '@openheaders/core/sync-builders/projections/vault-projection';
import type { Environment, ExtensionWorkspace, SyntheticIdentityRecord, Vault } from '@openheaders/core/types';
import { type BlobBackend, setBlobBackend } from '@openheaders/oracle/files';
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
import { InMemoryPendingIntents } from '@openheaders/oracle/sync/pending-intents';
import {
  applyNotAcceptedEntriesAgain,
  keepAndUndoRefusedWrites,
  keepRefusedWorkspaceCreate,
} from '@openheaders/oracle/sync/refusal';
import { keepNotAcceptedEntries } from '@openheaders/oracle/sync/refusal/not-accepted/writer';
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
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage, installHostStorage } from '../../helpers/chrome-storage-backing';

const GLOBAL = EXTENSION_WORKSPACE_GLOBAL_SCOPE;
const TEAM_ORG = 'org-team';
const HOME = 'ws-home';
const PAYMENTS = 'ws-payments';
const DOCS = 'ws-docs';
const AT = 1_800_000_000_000;

const READS: readonly WorkspaceAct[] = ['workspace:read'];
const STAGING = { itemType: ENVIRONMENT_ENTITY_TYPE, itemId: 'env00001' };

/** The workspace list's log, which refuses one removal for each word it is given, in their order. */
class ListLog extends InMemoryMutationLog {
  refusals: string[] = [];

  override async removeMutations(mutationIds: readonly string[]): Promise<MutationEnvelope[]> {
    const refusal = this.refusals.shift();
    if (refusal !== undefined) throw new Error(refusal);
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

/** What the host's drop of queued writes was asked. */
let dropped: Array<{ orgId: string; names: (envelope: MutationEnvelope) => boolean }>;
const dropQueued = async (orgId: string, names: (envelope: MutationEnvelope) => boolean): Promise<number> => {
  dropped.push({ orgId, names });
  return 0;
};
const keeping = { now: () => AT, dropQueued };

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

/** The team's server said the person holds `acts` on "Payments API"; `inTheTeam` is whether its Org is still one of theirs. */
function seat(acts: readonly WorkspaceAct[], inTheTeam = true): void {
  installIdentitySnapshot({
    record: person,
    wras: [],
    joinedOrgs: inTheTeam ? [{ id: TEAM_ORG, name: 'openheaders.io', hostKind: 'daemon', isPrivate: false }] : [],
    saidActsByWorkspaceId: new Map([[PAYMENTS, new Set(acts)]]),
  });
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

/** The secrets the workspace's engine reads in its vault. */
async function secretsIn(workspaceId: string): Promise<unknown[]> {
  const scope = acquireScopeEngine(workspaceId);
  try {
    await scope.hydrated;
    return scope.oracle.liveOrderedSetItems(VAULT_ENTITY_TYPE, VAULT_ID, VAULT_PATH).map(({ item }) => item);
  } finally {
    scope.release();
  }
}

const seen = (writes: readonly MutationEnvelope[]): boolean[] =>
  writes.map((env) => hasRecentlyApplied(env.mutationId));

async function purgesPending(): Promise<string[]> {
  const intents = getGlobalPendingIntents();
  if (!intents) throw new Error('the workspace list has no intents');
  return (await intents.list()).filter((intent) => intent.kind === PURGE_WORKSPACE_DATA).map((intent) => intent.key);
}

const listed = (): string[] => listWorkspaces().map((workspace) => workspace.id);

function theCopy(): ExtensionWorkspace {
  const copies = listWorkspaces().filter((workspace) => workspace.id !== HOME && workspace.id !== PAYMENTS);
  expect(copies).toHaveLength(1);
  return copies[0];
}

/** John Doe makes "Payments API" in the team's Org with a "Staging" environment, stands in it, and is made a reader. */
async function madeThenDemoted(): Promise<{ create: MutationEnvelope; staging: MutationEnvelope[] }> {
  seat(WORKSPACE_ACTS);
  await createWorkspace({ id: PAYMENTS, name: 'Payments API', kind: 'team', orgId: TEAM_ORG });
  const [create] = await rowsNaming(PAYMENTS);

  const scope = acquireScopeEngine(PAYMENTS);
  let staging: MutationEnvelope[];
  try {
    await scope.hydrated;
    const batch = seedEnvironment(environment(STAGING.itemId, 'Staging'), ctxOf(PAYMENTS, TEAM_ORG));
    expect((await scope.oracle.apply(batch, 'person')).ok).toBe(true);
    staging = batch.mutations;
  } finally {
    scope.release();
  }
  await setActiveWorkspaceById(PAYMENTS);
  seat(READS);
  return { create, staging };
}

/** The slot of "Payments API" written again under `name`: by the person as an owner, or by the host on its own. */
async function slotWritten(name: string, by: 'person' | 'host'): Promise<MutationEnvelope> {
  const held = getWorkspace(PAYMENTS);
  const list = getGlobalOracle();
  if (!held || !list) throw new Error('no slot to write again');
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
  expect((await list.apply(batch, by)).ok).toBe(true);
  seat(READS);
  return batch.mutations[0];
}

/** The person renames "Payments API" in the list, as an owner. */
const renamedTo = (name: string): Promise<MutationEnvelope> => slotWritten(name, 'person');

beforeEach(async () => {
  installBackingStorage();
  await installHostStorage();
  setBlobBackend(noBlobs);
  person = await ensureSyntheticIdentity({ hostKind: 'browser', now: '2026-12-10T00:00:00.000Z' });
  homeOrg = person.org.id;
  seat(WORKSPACE_ACTS);
  clock = 0;
  dropped = [];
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
  clearIdentitySnapshot();
});

describe('a refused create of a workspace', () => {
  it("is kept as a copy in the person's own Org, under its name and with its unsent items", async () => {
    const { create } = await madeThenDemoted();

    const kept = await keepRefusedWorkspaceCreate(PAYMENTS, { act: 'workspace:create' }, keeping);

    const copy = theCopy();
    expect(copy).toMatchObject({ name: 'Payments API', orgId: homeOrg });
    expect(await stagingIn(copy.id)).toBe('Staging');
    const entry: NotAcceptedEntry = {
      itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
      itemId: copy.id,
      name: 'Payments API',
      writes: [create],
      refusedAt: AT,
      act: 'workspace:create',
      keptAsCopy: true,
    };
    expect(kept).toMatchObject({ outcome: 'kept', copy: { id: copy.id }, entry });
    expect(await entriesOf(copy.id)).toEqual([entry]);
  });

  it('moves the pointer to the copy where the person stood in the refused workspace', async () => {
    await madeThenDemoted();
    expect(peekActiveWorkspaceId()).toBe(PAYMENTS);

    await keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping);

    expect(peekActiveWorkspaceId()).toBe(theCopy().id);
  });

  it('leaves the pointer where the person stood in another workspace', async () => {
    await madeThenDemoted();
    await setActiveWorkspaceById(HOME);

    await keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping);

    expect(peekActiveWorkspaceId()).toBe(HOME);
  });

  it('takes the refused workspace off this host whole, and a refusal that arrives after it does nothing', async () => {
    const { create, staging } = await madeThenDemoted();
    const [homeMade] = await rowsNaming(HOME);

    await keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping);

    expect(listed()).toEqual([HOME, theCopy().id]);
    expect(await rowsNaming(PAYMENTS)).toEqual([]);
    expect(await rowsOf(logOf(PAYMENTS))).toEqual([]);
    expect(await purgesPending()).toEqual([]);

    expect(dropped).toHaveLength(1);
    expect(dropped[0].orgId).toBe(TEAM_ORG);
    expect(dropped[0].names(create)).toBe(true);
    expect(dropped[0].names(staging[0])).toBe(true);
    expect(dropped[0].names(homeMade)).toBe(false);
    expect(dropped[0].names({ ...staging[0], workspaceId: HOME })).toBe(false);

    const ofItsItems = await keepAndUndoRefusedWrites(
      PAYMENTS,
      staging.map((env) => env.mutationId),
      { act: 'environment:create' },
      () => AT,
    );
    const ofItsCreate = await keepAndUndoRefusedWrites(GLOBAL, [create.mutationId], {}, () => AT);
    expect([ofItsItems.removed, ofItsItems.kept, ofItsCreate.removed, ofItsCreate.kept]).toEqual([[], [], [], []]);
    expect(await rowsOf(logOf(PAYMENTS))).toEqual([]);
    expect(listed()).toEqual([HOME, theCopy().id]);
  });

  it("holds the person's rename of the list too, the copy under the name they left", async () => {
    const { create } = await madeThenDemoted();
    const rename = await renamedTo('Payments v2');

    const kept = await keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping);

    expect(theCopy().name).toBe('Payments v2');
    expect(kept).toMatchObject({ outcome: 'kept', entry: { name: 'Payments v2', writes: [create, rename] } });
    expect(await rowsNaming(PAYMENTS)).toEqual([]);
  });

  it('holds the writes that name it alone, where the person made another workspace too', async () => {
    await createWorkspace({ id: DOCS, name: 'Docs' });
    const { create } = await madeThenDemoted();

    const kept = await keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping);

    expect(kept).toMatchObject({ outcome: 'kept', entry: { writes: [create] } });
  });

  it("holds the person's writes alone, where the host wrote its slot again on its own", async () => {
    const { create } = await madeThenDemoted();
    await slotWritten('Payments API', 'host');

    const kept = await keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping);

    expect(kept).toMatchObject({ outcome: 'kept', entry: { writes: [create] } });
  });

  it('carries its secrets into the copy', async () => {
    await madeThenDemoted();
    const vault: Vault = {
      schemaVersion: 5,
      secrets: [{ uid: 'sec00001', kind: 'string', name: 'API key', value: 'k-0001' }],
    };
    seat(WORKSPACE_ACTS);
    const scope = acquireScopeEngine(PAYMENTS);
    try {
      await scope.hydrated;
      expect((await scope.oracle.apply(seedVault(vault, ctxOf(PAYMENTS, TEAM_ORG)), 'person')).ok).toBe(true);
    } finally {
      scope.release();
    }
    seat(READS);

    await keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping);

    expect(await secretsIn(theCopy().id)).toEqual(vault.secrets);
  });

  it('is forgotten by the set of writes already seen: the writes taken out, and no other', async () => {
    const { create, staging } = await madeThenDemoted();
    const [homeMade] = await rowsNaming(HOME);
    for (const env of [create, ...staging, homeMade]) rememberApplied(env);

    await keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping);

    expect(seen([create, ...staging, homeMade])).toEqual([false, ...staging.map(() => false), true]);
  });

  it('leaves its engine with no item to read, where a reader held it open through the keep', async () => {
    await madeThenDemoted();
    const open = acquireScopeEngine(PAYMENTS);
    try {
      await open.hydrated;

      await keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping);

      expect(await stagingIn(PAYMENTS)).toBeUndefined();
    } finally {
      open.release();
    }
  });

  it('is kept all the same where its queued writes are not dropped', async () => {
    await madeThenDemoted();
    const dropFails = async (): Promise<number> => {
      throw new Error('the queue cannot drop');
    };

    const kept = await keepRefusedWorkspaceCreate(PAYMENTS, {}, { now: () => AT, dropQueued: dropFails });

    expect(kept.outcome).toBe('kept');
  });
});

describe("what the refused workspace's own record held", () => {
  it("moves into the copy's record, and is applied again there", async () => {
    const { staging } = await madeThenDemoted();
    const stagingIds = staging.map((env) => env.mutationId);
    await keepAndUndoRefusedWrites(PAYMENTS, stagingIds, { act: 'environment:create' }, () => AT);
    const [held] = await entriesOf(PAYMENTS);
    expect(held).toMatchObject({ ...STAGING, name: 'Staging' });

    await keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping);

    const copy = theCopy();
    expect(await stagingIn(copy.id)).toBeUndefined();
    const ofTheCopy = expect.objectContaining({ itemId: copy.id, keptAsCopy: true });
    const moved = await entriesOf(copy.id);
    expect(moved).toHaveLength(2);
    expect(moved).toEqual(expect.arrayContaining([ofTheCopy, held]));

    const again = await applyNotAcceptedEntriesAgain(copy.id, [STAGING], 'person');

    expect(again).toEqual([{ ...STAGING, applied: true }]);
    expect(await stagingIn(copy.id)).toBe('Staging');
    expect(await entriesOf(copy.id)).toEqual([ofTheCopy]);
  });

  it("joins the copy's own entry where it was the workspace's rename, refused and undone ahead of its create", async () => {
    const { create } = await madeThenDemoted();
    const rename = await renamedTo('Payments v2');
    await keepAndUndoRefusedWrites(GLOBAL, [rename.mutationId], { act: 'workspace:update' }, () => AT - 1);
    expect(getWorkspace(PAYMENTS)?.name).toBe('Payments API');
    expect(await entriesOf(PAYMENTS)).toMatchObject([{ itemId: PAYMENTS, writes: [rename] }]);

    const kept = await keepRefusedWorkspaceCreate(PAYMENTS, { act: 'workspace:create' }, keeping);

    const copy = theCopy();
    expect(copy.name).toBe('Payments API');
    const joined: NotAcceptedEntry = {
      itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
      itemId: copy.id,
      name: 'Payments API',
      writes: [create, rename],
      refusedAt: AT,
      act: 'workspace:create',
      keptAsCopy: true,
    };
    expect(kept).toMatchObject({ outcome: 'kept', entry: joined });
    expect(await entriesOf(copy.id)).toEqual([joined]);
  });

  it('joins an entry kept whole with the one the record already holds of its item', async () => {
    const [made] = seedEnvironment(environment(STAGING.itemId, 'Staging'), ctxOf(HOME, homeOrg)).mutations;
    const [madeAgain] = seedEnvironment(environment(STAGING.itemId, 'Staging v2'), ctxOf(HOME, homeOrg)).mutations;
    const held: NotAcceptedEntry = {
      ...STAGING,
      name: 'Staging',
      writes: [made],
      refusedAt: AT - 1,
      act: 'environment:create',
    };
    const later: NotAcceptedEntry = { ...STAGING, writes: [madeAgain], refusedAt: AT, act: 'environment:update' };

    await keepNotAcceptedEntries(HOME, [held]);
    await keepNotAcceptedEntries(HOME, [later]);

    expect(await entriesOf(HOME)).toEqual([{ ...later, name: 'Staging', writes: [made, madeAgain] }]);
  });
});

describe('a refused create of a workspace the person took off the list themselves', () => {
  async function madeThenDeleted(): Promise<MutationEnvelope> {
    await madeThenDemoted();
    seat(WORKSPACE_ACTS);
    await deleteWorkspace(PAYMENTS);
    seat(READS);
    const removal = (await rowsNaming(PAYMENTS)).find((env) => extensionWorkspaceRemovedBy(env.body) === PAYMENTS);
    if (!removal) throw new Error('the delete left no removal');
    return removal;
  }

  it('gets no copy and leaves whole, and its removal refused after does nothing', async () => {
    const removal = await madeThenDeleted();
    expect(await purgesPending()).toEqual([PAYMENTS]);

    const kept = await keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping);

    expect(kept).toEqual({ outcome: 'removed-by-the-person' });
    expect(listed()).toEqual([HOME]);
    expect(peekActiveWorkspaceId()).toBe(HOME);
    expect(await rowsNaming(PAYMENTS)).toEqual([]);
    expect(await rowsOf(logOf(PAYMENTS))).toEqual([]);
    expect(await purgesPending()).toEqual([]);
    expect(dropped.map(({ orgId }) => orgId)).toEqual([TEAM_ORG]);

    const late = await keepAndUndoRefusedWrites(GLOBAL, [removal.mutationId], { act: 'workspace:delete' }, () => AT);
    expect([late.removed, late.kept]).toEqual([[], []]);
    expect(listed()).toEqual([HOME]);
  });

  it('gets no copy where its removal was refused and undone first', async () => {
    const removal = await madeThenDeleted();
    await keepAndUndoRefusedWrites(GLOBAL, [removal.mutationId], { act: 'workspace:delete' }, () => AT);
    expect(listed()).toEqual([HOME, PAYMENTS]);
    expect(await entriesOf(PAYMENTS)).toMatchObject([{ itemType: EXTENSION_WORKSPACE_ENTITY_TYPE, itemId: PAYMENTS }]);

    const kept = await keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping);

    expect(kept).toEqual({ outcome: 'removed-by-the-person' });
    expect(listed()).toEqual([HOME]);
    expect(await rowsNaming(PAYMENTS)).toEqual([]);
    expect(await rowsOf(logOf(PAYMENTS))).toEqual([]);
  });
});

describe('a workspace no person made on this host', () => {
  it('is left as it is: one a back end sent, and one the list never held', async () => {
    const list = getGlobalOracle();
    if (!list) throw new Error('the workspace list has no engine');
    const slot: ExtensionWorkspaceSlot = {
      id: DOCS,
      kind: 'team',
      name: 'Docs',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
      orgId: TEAM_ORG,
    };
    await list.apply(setExtensionWorkspace(ctxOf(GLOBAL, TEAM_ORG), { slot, orderKey: 'n' }).batch, 'inbound');

    expect(await keepRefusedWorkspaceCreate(DOCS, {}, keeping)).toEqual({ outcome: 'not-a-refused-create' });
    expect(await keepRefusedWorkspaceCreate('ws-unknown', {}, keeping)).toEqual({ outcome: 'not-a-refused-create' });

    expect(listed()).toEqual([HOME, DOCS]);
    expect(await rowsNaming(DOCS)).toHaveLength(1);
    expect(dropped).toEqual([]);
  });
});

describe('a refused create that is not kept at once', () => {
  it("takes nothing off where no copy can be made: the Org is no longer one of the person's", async () => {
    const { create } = await madeThenDemoted();
    seat(READS, false);

    await expect(keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping)).rejects.toThrow(/was not copied/);

    expect(listed()).toEqual([HOME, PAYMENTS]);
    expect(peekActiveWorkspaceId()).toBe(PAYMENTS);
    expect(await rowsNaming(PAYMENTS)).toEqual([create]);
    expect(await rowsOf(logOf(PAYMENTS))).not.toEqual([]);
    expect(dropped).toEqual([]);
  });

  it("takes nothing off where no Org of the person's own is read", async () => {
    const { create } = await madeThenDemoted();
    clearIdentitySnapshot();

    await expect(keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping)).rejects.toThrow(/no Org of the person's own/);

    expect(listed()).toEqual([HOME, PAYMENTS]);
    expect(await rowsNaming(PAYMENTS)).toEqual([create]);
    expect(dropped).toEqual([]);
  });

  it('takes the copy off again where the list does not let the workspace go, and is kept once when handed over again', async () => {
    const { create } = await madeThenDemoted();
    listLog.refusals = ['the log cannot remove'];

    await expect(keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping)).rejects.toThrow('the log cannot remove');

    expect(listed()).toEqual([HOME, PAYMENTS]);
    expect(peekActiveWorkspaceId()).toBe(PAYMENTS);
    expect(await rowsNaming(PAYMENTS)).toEqual([create]);
    expect(await stagingIn(PAYMENTS)).toBe('Staging');
    expect(dropped).toEqual([]);

    const kept = await keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping);

    expect(kept.outcome).toBe('kept');
    const copy = theCopy();
    expect(listed()).toEqual([HOME, copy.id]);
    expect(peekActiveWorkspaceId()).toBe(copy.id);
    expect(await stagingIn(copy.id)).toBe('Staging');
  });

  it("rejects with the list's first refusal where the copy is not taken off again either", async () => {
    const { create } = await madeThenDemoted();
    listLog.refusals = ['the log cannot remove', 'nor take the copy off'];

    await expect(keepRefusedWorkspaceCreate(PAYMENTS, {}, keeping)).rejects.toThrow('the log cannot remove');

    expect(await rowsNaming(PAYMENTS)).toEqual([create]);
  });
});
