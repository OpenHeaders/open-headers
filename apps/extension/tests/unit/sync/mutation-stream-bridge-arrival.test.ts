/**
 * Trust at arrival at the inbound bridge — the join. A workspace that a
 * wire brings to a device that keeps trust is held there, whole, before
 * its row lands: sent down by a back end, or made in the person's other
 * app and sent up to this hub. A host that keeps no trust marks nothing,
 * and neither does a row for a workspace this host holds, a removal, or
 * a change inside a workspace.
 *
 * The suite sees the record as the device's storage has it.
 */

import type { IdentitySnapshot } from '@openheaders/core/identity';
import { wsKeys } from '@openheaders/core/storage';
import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type MutationBatch,
  type MutationEnvelope,
  type MutatorContext,
} from '@openheaders/core/sync';
import { seedRule } from '@openheaders/core/sync-builders/projections/rule-projection';
import type { Rule } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import {
  __resetMutationStreamBridgeForTests,
  applyInboundMutationBatch,
  hasRecentlyApplied,
  type InboundMutationActor,
  setOracleHostHooks,
} from '@openheaders/oracle/sync';
import { __initGlobalSyncServiceForTests, disposeGlobal } from '@openheaders/oracle/sync/global-service';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import {
  __initSyncServiceForTests,
  applySyncRequest,
  dispose as disposeSyncService,
} from '@openheaders/oracle/sync/service';
import {
  bootstrap as bootstrapWorkspaces,
  bridgeExtensionWorkspaceSyncEngine,
  getWorkspace,
  __resetForTests as resetWorkspaceStore,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { extensionStorage } from '@/host/extension-storage';
import {
  installBackingStorage,
  installHostStorage,
  readStorage,
  seedStorageMany,
} from '../../helpers/chrome-storage-backing';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../../helpers/identity-snapshot';

const HELD_HERE = 'ws-held-here';
const ARRIVING = 'ws-arriving';
const TEST_ORG_ID = 'org-test';
const WORKSPACE_HELD = { workspaceHeld: true, heldCollections: [] };

const PEER_USER_ID = '01900000-0000-7000-8000-0000000000fe';
const PEER_PRINCIPAL_ID = '01900000-0000-7000-8000-0000000000fd';

/** The person's other app on this machine, as a hub judges its frames: the operator. */
const theOtherApp = (): InboundMutationActor => {
  const snapshot: IdentitySnapshot = {
    user: { id: PEER_USER_ID, displayName: 'John Doe', homeOrgId: TEST_ORG_ID, isStandalone: false },
    principal: { id: PEER_PRINCIPAL_ID, userId: PEER_USER_ID, orgId: TEST_ORG_ID },
    membership: {
      id: '01900000-0000-7000-8000-0000000000fb',
      userId: PEER_USER_ID,
      orgId: TEST_ORG_ID,
      primaryRole: 'member',
      functionalRoles: [],
    },
    localAdmin: { id: '01900000-0000-7000-8000-0000000000fa', userId: PEER_USER_ID, isLocal: true },
    wraByWorkspaceId: new Map(),
    orgs: new Map([[TEST_ORG_ID, { id: TEST_ORG_ID, name: 'openheaders.io', hostKind: 'daemon', isPrivate: false }]]),
  };
  return { snapshot, userId: PEER_USER_ID };
};

// Ahead of the row the store's boot writes for the workspace held here, so a rewrite of it wins.
let clock = Date.now() + 60_000;
const onTheList = (body: MutationEnvelope['body'], workspaceId = EXTENSION_WORKSPACE_GLOBAL_SCOPE): MutationBatch => {
  const ms = clock++;
  return {
    batchId: `b-${ms}`,
    mutations: [
      {
        mutationId: `m-${ms}`,
        hlc: { physicalMs: ms, logical: 0, nodeId: 'wire' },
        origin: { surfaceId: 's', deviceId: 'wire-device' },
        workspaceId,
        orgId: TEST_ORG_ID,
        mutatorVersion: 1,
        body,
      },
    ],
  };
};

const aRow = (id: string, name: string = id, scope?: string): MutationBatch =>
  onTheList(
    {
      kind: 'addToSet',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACES_SET_PATH,
      itemId: id,
      item: {
        id,
        kind: 'personal',
        name,
        createdAt: '2026-12-06T00:00:00.000Z',
        updatedAt: '2026-12-06T00:00:00.000Z',
        orgId: TEST_ORG_ID,
      },
      orderKey: 'a2',
    },
    scope,
  );

const aRemoval = (id: string): MutationBatch =>
  onTheList({
    kind: 'removeFromSet',
    type: EXTENSION_WORKSPACE_ENTITY_TYPE,
    id: EXTENSION_WORKSPACE_ID,
    path: EXTENSION_WORKSPACES_SET_PATH,
    itemId: id,
  });

const aRuleInside = (workspaceId: string): MutationBatch => {
  const uid = generateUid();
  const rule = {
    schemaVersion: 5,
    uid,
    path: `rules/x/${uid}`,
    type: 'header',
    name: 'r',
    enabled: true,
    conditions: [{ uid: 'cnd00001', kind: 'url-pattern', urlPattern: 'https://openheaders.io/*' }],
    action: {
      requestHeaders: [{ uid: 'hmd00001', headerName: 'X-A', operation: 'set', value: '1' }],
      responseHeaders: [],
    },
  } as unknown as Rule;
  const ctx: MutatorContext = {
    workspaceId,
    orgId: TEST_ORG_ID,
    hlc: { physicalMs: clock++, logical: 0, nodeId: 'wire' },
    surfaceId: 's',
    deviceId: 'wire-device',
  };
  return seedRule(rule, ctx);
};

/** What this device keeps of a workspace's arrival, as stored. */
const record = (workspaceId: string): unknown => readStorage(wsKeys(workspaceId).arrivalTrust.key);

const landed = (batch: MutationBatch): boolean => batch.mutations.every((env) => hasRecentlyApplied(env.mutationId));

beforeEach(async () => {
  installTestIdentitySnapshot(TEST_ORG_ID);
  __initSyncServiceForTests(HELD_HERE);
  __resetMutationStreamBridgeForTests();
  installBackingStorage();
  await installHostStorage();
  seedStorageMany({
    'oh.workspaces': [
      {
        schemaVersion: 5,
        id: HELD_HERE,
        kind: 'personal',
        name: HELD_HERE,
        sortIndex: 0,
        createdAt: '2026-07-14T00:00:00.000Z',
        updatedAt: '2026-07-14T00:00:00.000Z',
        orgId: '01900000-0000-7000-8000-0000000000aa',
      },
    ],
    'oh.runtimeActive.active': HELD_HERE,
  });
  await bootstrapWorkspaces({ seedOnEmpty: true });
  __initGlobalSyncServiceForTests({ log: new InMemoryMutationLog() });
  await bridgeExtensionWorkspaceSyncEngine();
});

afterEach(() => {
  vi.restoreAllMocks();
  setOracleHostHooks({});
  disposeGlobal();
  resetWorkspaceStore();
  __resetMutationStreamBridgeForTests();
  disposeSyncService();
  clearTestIdentitySnapshot();
});

describe('a workspace a wire brings to a device that keeps trust', () => {
  beforeEach(() => {
    setOracleHostHooks({ keepsArrivalTrust: true });
  });

  it('is held whole when its back end sends it down, and lands', async () => {
    const batch = aRow(ARRIVING);

    await applyInboundMutationBatch(batch);

    expect(record(ARRIVING)).toEqual(WORKSPACE_HELD);
    expect(getWorkspace(ARRIVING)).not.toBeNull();
    expect(landed(batch)).toBe(true);
  });

  it("is held before its row lands: at the mark's write this host does not hold it yet", async () => {
    const key = wsKeys(ARRIVING).arrivalTrust.key;
    const write = extensionStorage.set.bind(extensionStorage);
    const heldAtTheMark: boolean[] = [];
    vi.spyOn(extensionStorage, 'set').mockImplementation(async (spec, value) => {
      if (spec.key === key) heldAtTheMark.push(getWorkspace(ARRIVING) !== null);
      return write(spec, value);
    });

    await applyInboundMutationBatch(aRow(ARRIVING));

    expect(heldAtTheMark).toEqual([false]);
    expect(getWorkspace(ARRIVING)).not.toBeNull();
  });

  it("is held when the person's other app sends it up to this hub", async () => {
    const batch = aRow(ARRIVING);

    await applyInboundMutationBatch(batch, theOtherApp());

    expect(record(ARRIVING)).toEqual(WORKSPACE_HELD);
    expect(getWorkspace(ARRIVING)).not.toBeNull();
    expect(landed(batch)).toBe(true);
  });

  it("is not taken where its row is sent under a workspace's own scope: no engine takes the write, so nothing lands and nothing is held", async () => {
    const batch = aRow(ARRIVING, ARRIVING, HELD_HERE);

    await applyInboundMutationBatch(batch);

    expect(getWorkspace(ARRIVING)).toBeNull();
    expect(record(ARRIVING)).toBeUndefined();
    expect(landed(batch)).toBe(false);
  });

  it('is held only where its row is taken: beside it, a row of an Org this host does not consume marks nothing', async () => {
    const taken = aRow(ARRIVING);
    const dropped = aRow('ws-elsewhere').mutations.map((env) => ({ ...env, orgId: 'org-elsewhere' }));

    await applyInboundMutationBatch({ batchId: taken.batchId, mutations: [...taken.mutations, ...dropped] });

    expect(getWorkspace(ARRIVING)).not.toBeNull();
    expect(record(ARRIVING)).toEqual(WORKSPACE_HELD);
    expect(getWorkspace('ws-elsewhere')).toBeNull();
    expect(record('ws-elsewhere')).toBeUndefined();
  });

  it('is not held again by a row rewritten later: a trust given stands', async () => {
    await applyInboundMutationBatch(aRow(ARRIVING));
    await extensionStorage.set(wsKeys(ARRIVING).arrivalTrust, { workspaceHeld: false, heldCollections: [] });

    await applyInboundMutationBatch(aRow(ARRIVING, 'Renamed'));

    expect(getWorkspace(ARRIVING)?.name).toBe('Renamed');
    expect(record(ARRIVING)).toEqual({ workspaceHeld: false, heldCollections: [] });
  });

  it('marks nothing for a row of a workspace this host holds', async () => {
    const batch = aRow(HELD_HERE, 'Renamed');

    await applyInboundMutationBatch(batch);

    expect(landed(batch)).toBe(true);
    expect(getWorkspace(HELD_HERE)?.name).toBe('Renamed');
    expect(record(HELD_HERE)).toBeUndefined();
  });

  it("marks nothing at the person's own create, nor at its echo", async () => {
    const own = aRow(ARRIVING);
    const made = await applySyncRequest({ type: 'oh.sync.apply', batch: own }, 'person');
    expect(made.ok).toBe(true);
    expect(getWorkspace(ARRIVING)).not.toBeNull();

    await applyInboundMutationBatch(own);

    expect(record(ARRIVING)).toBeUndefined();
  });

  it("marks nothing at a row's removal", async () => {
    await applyInboundMutationBatch(aRemoval(HELD_HERE));
    await applyInboundMutationBatch(aRemoval('ws-never-here'));

    expect(record(HELD_HERE)).toBeUndefined();
    expect(record('ws-never-here')).toBeUndefined();
  });

  it('marks nothing at a change inside a workspace', async () => {
    const batch = aRuleInside(HELD_HERE);

    await applyInboundMutationBatch(batch);

    expect(landed(batch)).toBe(true);
    expect(record(HELD_HERE)).toBeUndefined();
  });

  it('does not land where the mark cannot be kept, and a redelivery tries again', async () => {
    const key = wsKeys(ARRIVING).arrivalTrust.key;
    const write = extensionStorage.set.bind(extensionStorage);
    const failing = vi.spyOn(extensionStorage, 'set').mockImplementation(async (spec, value) => {
      if (spec.key === key) throw new Error('storage is full');
      return write(spec, value);
    });
    const batch = aRow(ARRIVING);

    await expect(applyInboundMutationBatch(batch)).rejects.toThrow('storage is full');

    expect(getWorkspace(ARRIVING)).toBeNull();
    expect(landed(batch)).toBe(false);
    expect(record(ARRIVING)).toBeUndefined();

    failing.mockRestore();
    await applyInboundMutationBatch(batch);

    expect(record(ARRIVING)).toEqual(WORKSPACE_HELD);
    expect(getWorkspace(ARRIVING)).not.toBeNull();
    expect(landed(batch)).toBe(true);
  });
});

describe('a host that keeps no trust', () => {
  it("marks nothing for a workspace a peer's create brings: a server by itself", async () => {
    const batch = aRow(ARRIVING);

    await applyInboundMutationBatch(batch, theOtherApp());

    expect(getWorkspace(ARRIVING)).not.toBeNull();
    expect(landed(batch)).toBe(true);
    expect(record(ARRIVING)).toBeUndefined();
  });

  it('marks nothing for one sent down either, and only the word itself turns the mark on', async () => {
    await applyInboundMutationBatch(aRow(ARRIVING));
    expect(record(ARRIVING)).toBeUndefined();

    setOracleHostHooks({ keepsArrivalTrust: false });
    await applyInboundMutationBatch(aRow('ws-arriving-2'));

    expect(getWorkspace('ws-arriving-2')).not.toBeNull();
    expect(record('ws-arriving-2')).toBeUndefined();
  });
});
