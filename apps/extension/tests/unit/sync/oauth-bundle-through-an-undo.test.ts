/**
 * An OAuth bundle of a workspace that is not the active one, through the
 * undo of a refused write there (the Permissions plan, section 5),
 * against the real engine of the workspace list, the workspace store
 * over it and each workspace's own engine.
 *
 * The undo re-makes the workspace's engine from its log, and the bundle's
 * stored slot follows the re-made engine. A bundle is read back as it was
 * written because its write went through that engine:
 *   - a newer bundle written over an older one stays the newer one;
 *   - a first bundle, which the log held none of before, stays;
 *   - with its service built again after the undo, the same.
 */

import { clearIdentitySnapshot, ensureSyntheticIdentity, installIdentitySnapshot } from '@openheaders/core/identity';
import type { OAuth2TokenBundle } from '@openheaders/core/oauth';
import {
  ENVIRONMENT_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  invalidateAllWorkspaceOrgCache,
  type MutationEnvelope,
  type MutatorContext,
  nameInItemData,
  setWorkspaceOrgResolver,
} from '@openheaders/core/sync';
import { seedEnvironment } from '@openheaders/core/sync-builders/projections/env-projection';
import type { Environment, SyntheticIdentityRecord } from '@openheaders/core/types';
import { getTokenBundle, putTokenBundle } from '@openheaders/oracle/entity/oauth-token-store';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import {
  __initGlobalSyncServiceForTests,
  disposeGlobal,
  whenGlobalHydrated,
} from '@openheaders/oracle/sync/global-service';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { __resetMutationStreamBridgeForTests } from '@openheaders/oracle/sync/mutation-stream-bridge';
import { InMemoryPendingIntents } from '@openheaders/oracle/sync/pending-intents';
import { keepAndUndoRefusedWrites } from '@openheaders/oracle/sync/refusal';
import { acquireScopeEngine } from '@openheaders/oracle/sync/scope-engine-accessor';
import {
  __initSyncServiceForTests,
  __setWireDepsFactoryForTests,
  dispose as disposeSyncService,
  disposeWorkspace,
} from '@openheaders/oracle/sync/service';
import {
  bridgeExtensionWorkspaceSyncEngine,
  createWorkspace,
  getWorkspace,
  onWorkspaceStoreChange,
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
const AT = 1_800_000_000_000;
const STAGING = 'env00001';

let person: SyntheticIdentityRecord;
let homeOrg: string;
let logs: Map<string, InMemoryMutationLog>;
let unsubscribe: (() => void) | null = null;
let clock = 0;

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

const bundle = (accessToken: string): OAuth2TokenBundle => ({
  accessToken,
  tokenType: 'Bearer',
  scope: 'read',
  issuedAt: 1_000_000,
  expiresAt: 1_000_000 + 3_600_000,
});

const tokenIn = async (workspaceId: string): Promise<string | null> =>
  (await getTokenBundle('cred-1', workspaceId))?.accessToken ?? null;

/** John Doe adds a "Staging" environment to "Payments API" while he stands in "Home". */
async function stagingAdded(): Promise<MutationEnvelope[]> {
  const scope = acquireScopeEngine(PAYMENTS);
  try {
    await scope.hydrated;
    const batch = seedEnvironment(environment(STAGING, 'Staging'), ctxOf(PAYMENTS, TEAM_ORG));
    expect((await scope.oracle.apply(batch, 'person')).ok).toBe(true);
    return batch.mutations;
  } finally {
    scope.release();
  }
}

/** The team's server refuses the environment, and this host keeps and undoes it. */
async function stagingRefused(staging: readonly MutationEnvelope[]): Promise<void> {
  const undone = await keepAndUndoRefusedWrites(
    PAYMENTS,
    staging.map((env) => env.mutationId),
    { act: 'environment:create' },
    () => AT,
  );
  expect(undone.removed).toHaveLength(staging.length);

  const scope = acquireScopeEngine(PAYMENTS);
  try {
    await scope.hydrated;
    expect(nameInItemData(scope.oracle.materializeOne(ENVIRONMENT_ENTITY_TYPE, STAGING)?.data)).toBeUndefined();
  } finally {
    scope.release();
  }
}

beforeEach(async () => {
  installBackingStorage();
  await installHostStorage();
  person = await ensureSyntheticIdentity({ hostKind: 'browser', now: '2026-12-10T00:00:00.000Z' });
  homeOrg = person.org.id;
  installIdentitySnapshot({
    record: person,
    wras: [],
    joinedOrgs: [{ id: TEAM_ORG, name: 'openheaders.io', hostKind: 'daemon', isPrivate: false }],
  });
  clock = 0;
  __resetMutationStreamBridgeForTests();
  resetWorkspaceStore();
  setOracleHostHooks({});
  logs = new Map();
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
  __initGlobalSyncServiceForTests({ log: new InMemoryMutationLog() });
  await whenGlobalHydrated();
  await bridgeExtensionWorkspaceSyncEngine();
  setWorkspaceOrgResolver((id) => (id === GLOBAL ? homeOrg : (getWorkspace(id)?.orgId ?? homeOrg)));
  unsubscribe = onWorkspaceStoreChange(() => invalidateAllWorkspaceOrgCache());
  await seedWorkspace({ id: HOME, name: 'Home', orgId: homeOrg });
  await setActiveWorkspaceById(HOME);
  await createWorkspace({ id: PAYMENTS, name: 'Payments API', kind: 'team', orgId: TEAM_ORG });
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

describe('an OAuth bundle of a workspace that is not the active one, through an undo there', () => {
  it('stays the newer one where it was written over an older one', async () => {
    await putTokenBundle('cred-1', bundle('first'), 'person', undefined, PAYMENTS);
    const staging = await stagingAdded();
    await putTokenBundle('cred-1', bundle('second'), 'host', undefined, PAYMENTS);

    await stagingRefused(staging);

    expect(await tokenIn(PAYMENTS)).toBe('second');
  });

  it('stays where it is the first the workspace holds', async () => {
    const staging = await stagingAdded();
    await putTokenBundle('cred-1', bundle('first'), 'person', undefined, PAYMENTS);

    await stagingRefused(staging);

    expect(await tokenIn(PAYMENTS)).toBe('first');
  });

  it('stays with the workspace held resident across the write and the undo', async () => {
    const staging = await stagingAdded();
    const held = acquireScopeEngine(PAYMENTS);
    try {
      await held.hydrated;
      await putTokenBundle('cred-1', bundle('first'), 'person', undefined, PAYMENTS);
      await putTokenBundle('cred-1', bundle('second'), 'host', undefined, PAYMENTS);

      await stagingRefused(staging);

      expect(await tokenIn(PAYMENTS)).toBe('second');
    } finally {
      held.release();
    }
  });

  it('is read back the same once its service is built again after the undo', async () => {
    const staging = await stagingAdded();
    await putTokenBundle('cred-1', bundle('first'), 'person', undefined, PAYMENTS);
    await stagingRefused(staging);

    disposeWorkspace(PAYMENTS);

    expect(await tokenIn(PAYMENTS)).toBe('first');
    expect(await tokenIn(HOME)).toBeNull();
  });
});
