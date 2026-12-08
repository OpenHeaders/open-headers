/**
 * A member's own host — the proof's second half. A host that joined the
 * team's server on an earlier run boots over its own storage through the
 * lines every host's boot runs, in their order: the workspace store, the
 * hand-in of its live list, the reconcile of its own grants, the mirror,
 * the listener that repeats the last two at each change of the list, and
 * the engine. Its wire's greeting and acts messages are then the ones
 * the team's server really sent, taken by the engine's own receiver.
 */

import {
  claimJoinedOrg,
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  ensureWorkspaceRoleAssignments,
  getIdentitySnapshot,
  refreshIdentitySnapshotFromHostStorage,
  setWorkspaceOrgsProvider,
} from '@openheaders/core/identity';
import { setHostLogger } from '@openheaders/core/logger';
import type { SyncActsMessage } from '@openheaders/core/protocol';
import { parseEntityArray } from '@openheaders/core/schemas';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import { EXTENSION_WORKSPACE_GLOBAL_SCOPE, type MutationBody, setWorkspaceOrgResolver } from '@openheaders/core/sync';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import { dispatchSyncRpc } from '@openheaders/oracle/rpc';
import { __resetMutationStreamBridgeForTests } from '@openheaders/oracle/sync';
import { handleIncomingActsFrame, heedWelcomeTellsActs } from '@openheaders/oracle/sync/client/acts-receiver';
import { __initGlobalSyncServiceForTests, disposeGlobal } from '@openheaders/oracle/sync/global-service';
import { __initSyncServiceForTests, dispose as disposeSyncService } from '@openheaders/oracle/sync/service';
import {
  bootstrap as bootstrapWorkspaceStore,
  bridgeExtensionWorkspaceSyncEngine,
  createWorkspace,
  getWorkspace,
  listWorkspaceOrgs,
  listWorkspaces,
  onWorkspaceStoreChange,
  __resetForTests as resetWorkspaceStore,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import { createHostStorageFake } from '../_host-storage-fake';
import type { ToldByATeamsServer } from './told';

const BOOTED_AT = '2026-12-02T00:00:00.000Z';
const OWN_WORKSPACE_ID = 'ws-john-does-own';

const TEAM_SERVER = {
  id: '01900000-0000-7000-8000-00000000aaaa',
  label: '',
  url: 'wss://team.openheaders.io',
  authToken: '',
  autoConnect: true,
  enabled: true,
  addedAt: BOOTED_AT,
  lastConnectedAt: null,
};
const TEAM_SERVER_WIRE = { backendId: TEAM_SERVER.id, isLoopback: () => false };

export interface MembersHost {
  readonly teamsWorkspaceId: string;
  readonly teamsOrgId: string;
  readonly ownWorkspaceId: string;
  /** One acts message of the team's server arrives on its wire. */
  hears(message: SyncActsMessage): Promise<void>;
  /** A save from one of the host's own pages, through the engine's dispatcher; a refusal is the engine's answer. */
  saves(scope: string, body: MutationBody): Promise<unknown>;
  /** The person makes a workspace on this host — in the Org named, or the host's own. */
  makesAWorkspace(name: string, orgId?: string): Promise<string>;
  /** The workspaces the host's own person holds an owner's grant on, as stored. */
  ownedWorkspaceIds(): Promise<string[]>;
}

function workspaceRecord(id: string, kind: ExtensionWorkspace['kind'], orgId: string, sortIndex: number) {
  return {
    schemaVersion: 5,
    id,
    kind,
    name: id,
    sortIndex,
    createdAt: BOOTED_AT,
    updatedAt: BOOTED_AT,
    orgId,
  } satisfies ExtensionWorkspace;
}

function liveWorkspaceIds(): string[] {
  return listWorkspaces().map((ws) => ws.id);
}

async function boot(told: ToldByATeamsServer): Promise<MembersHost> {
  setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
  const fake = createHostStorageFake();
  setHostStorage({
    ...fake,
    async getValidatedArray(spec, schema, options) {
      const raw = await fake.get(spec);
      return raw === undefined ? [] : parseEntityArray(schema, raw, options);
    },
  });
  const identity = await ensureSyntheticIdentity({ hostKind: 'browser', now: BOOTED_AT });
  const homeOrgId = identity.org.id;

  // What the earlier run left stored: the server's record, the join, the list.
  await hostStorage.set(OH.backends, [TEAM_SERVER]);
  await hostStorage.set(OH.joinedOrgs, [{ org: told.org, backendId: TEAM_SERVER.id }]);
  await hostStorage.set(OH.workspaces, [
    workspaceRecord(told.workspaceId, 'team', told.org.id, 0),
    workspaceRecord(OWN_WORKSPACE_ID, 'personal', homeOrgId, 1),
  ]);

  // The host's boot.
  await bootstrapWorkspaceStore({ seedOnEmpty: false });
  setWorkspaceOrgsProvider(listWorkspaceOrgs);
  await ensureWorkspaceRoleAssignments(liveWorkspaceIds());
  await refreshIdentitySnapshotFromHostStorage();
  setWorkspaceOrgResolver((workspaceId) =>
    workspaceId === EXTENSION_WORKSPACE_GLOBAL_SCOPE ? homeOrgId : (getWorkspace(workspaceId)?.orgId ?? homeOrgId),
  );
  const reconciling = new Set<Promise<unknown>>();
  onWorkspaceStoreChange(() => {
    const pass = ensureWorkspaceRoleAssignments(liveWorkspaceIds()).then(() =>
      refreshIdentitySnapshotFromHostStorage(),
    );
    reconciling.add(pass);
    void pass.finally(() => reconciling.delete(pass));
  });
  const reconciled = async (): Promise<void> => {
    while (reconciling.size > 0) await Promise.all(reconciling);
  };
  __initGlobalSyncServiceForTests();
  await bridgeExtensionWorkspaceSyncEngine();
  __initSyncServiceForTests(OWN_WORKSPACE_ID);
  __resetMutationStreamBridgeForTests();
  await reconciled();

  // Its wire to the team's server opens: the greeting, as the engine's wire heeds one.
  const claim = await claimJoinedOrg(told.org, TEAM_SERVER.id, { onIdentityChange: 'refuse' });
  if (claim.outcome !== 'joined') throw new Error(`the join was not taken: ${claim.outcome}`);
  heedWelcomeTellsActs(TEAM_SERVER.id, told.tellsActs);

  let nextWrite = 0;
  return {
    teamsWorkspaceId: told.workspaceId,
    teamsOrgId: told.org.id,
    ownWorkspaceId: OWN_WORKSPACE_ID,
    async hears(message) {
      if (!(await handleIncomingActsFrame(message, TEAM_SERVER_WIRE))) {
        throw new Error("the engine's receiver did not claim the acts message");
      }
    },
    async saves(scope, body) {
      const write = nextWrite++;
      const routed = dispatchSyncRpc({
        type: 'oh.sync.apply',
        batch: {
          batchId: `batch-${write}`,
          mutations: [
            {
              mutationId: `mutation-${write}`,
              // Later than the boot's own writes, so an admitted write wins its field.
              hlc: { physicalMs: Date.now() + 60_000 + write, logical: 0, nodeId: 'node-john-does-page' },
              origin: { surfaceId: 'workbench', deviceId: 'device-john-doe' },
              workspaceId: scope,
              orgId: getIdentitySnapshot()?.user.homeOrgId ?? homeOrgId,
              mutatorVersion: 1,
              body,
            },
          ],
        },
      });
      if (routed === null) throw new Error("the engine's dispatcher does not own a page's save");
      const answer = await (routed.kind === 'async' ? routed.promise : routed.response);
      await reconciled();
      return answer;
    },
    async makesAWorkspace(name, orgId) {
      const made = await createWorkspace({ name, kind: orgId === undefined ? 'personal' : 'team', orgId });
      await reconciled();
      return made.id;
    },
    async ownedWorkspaceIds() {
      const rows = (await hostStorage.get(OH.workspaceRoleAssignments)) ?? [];
      return rows
        .filter((row) => row.principalId === identity.principal.id && row.role === 'owner')
        .map((row) => row.workspaceId);
    },
  };
}

async function shutDown(): Promise<void> {
  // A committed write persists its projection behind the apply; let it
  // land in this host's storage before the next one installs its own.
  await new Promise<void>((resolve) => setImmediate(resolve));
  disposeSyncService();
  disposeGlobal();
  resetWorkspaceStore();
  setWorkspaceOrgResolver(null);
  __resetMutationStreamBridgeForTests();
  clearIdentitySnapshot();
}

export async function withAMembersHost<T>(
  told: ToldByATeamsServer,
  run: (host: MembersHost) => Promise<T>,
): Promise<T> {
  try {
    return await run(await boot(told));
  } finally {
    await shutDown();
  }
}
