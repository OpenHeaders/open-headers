/**
 * One server, one workspace, one person — booted fresh for every cell of
 * the matrix, so a write one person's cell applied never colours the
 * next person's verdict.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  ensureWorkspaceRoleAssignments,
  type ResolvedAuditEntry,
  refreshIdentitySnapshotFromHostStorage,
  resetAuditSink,
  setAuditSink,
  setWorkspaceVisibilityProvider,
} from '@openheaders/core/identity';
import { setHostLogger } from '@openheaders/core/logger';
import { parseEntityArray } from '@openheaders/core/schemas';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import { setWorkspaceOrgResolver } from '@openheaders/core/sync';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import { __resetMutationStreamBridgeForTests } from '@openheaders/oracle/sync';
import { __initGlobalSyncServiceForTests, disposeGlobal } from '@openheaders/oracle/sync/global-service';
import { __initSyncServiceForTests, dispose as disposeSyncService } from '@openheaders/oracle/sync/service';
import {
  bootstrap as bootstrapWorkspaceStore,
  bridgeExtensionWorkspaceSyncEngine,
  listWorkspaces,
  __resetForTests as resetWorkspaceStore,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import type { WsPeerRpcContext } from '../../../src/host-runtime/ws-server';
import { createHostStorageFake } from '../_host-storage-fake';
import { holdsOperatorGrant, type Person, seedPerson, workspaceVisibilityFor } from './people';

const WORKSPACE_ID = 'ws-role-gate-matrix';
const BOOTED_AT = '2026-12-01T00:00:00.000Z';

export interface Rig {
  readonly person: Person;
  /** The user a peer of this person acts as. */
  readonly userId: string;
  readonly workspaceId: string;
  readonly orgId: string;
  /** This person's peer on the server's own machine — the egress opt-in's default-on tier. */
  readonly peer: WsPeerRpcContext;
  /**
   * The audit rows this person's act wrote while `act` ran. A refusal in
   * band is a rejection, which is the gate answering — the rows are the
   * verdict either way.
   */
  judged(act: () => Promise<unknown>): Promise<readonly ResolvedAuditEntry[]>;
}

function workspaceRecord(person: Person, orgId: string): ExtensionWorkspace {
  const visibility = workspaceVisibilityFor(person);
  return {
    schemaVersion: 5,
    id: WORKSPACE_ID,
    kind: 'team',
    name: 'Role gate matrix',
    sortIndex: 0,
    createdAt: BOOTED_AT,
    updatedAt: BOOTED_AT,
    orgId,
    ...(visibility ? { visibility } : {}),
  };
}

async function boot(person: Person, audits: ResolvedAuditEntry[]): Promise<Rig> {
  setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
  setAuditSink((entry) => {
    audits.push(entry);
  });
  const fake = createHostStorageFake();
  setHostStorage({
    ...fake,
    async getValidatedArray(spec, schema, options) {
      const raw = await fake.get(spec);
      return raw === undefined ? [] : parseEntityArray(schema, raw, options);
    },
  });
  const identity = await ensureSyntheticIdentity({ hostKind: 'daemon', now: BOOTED_AT });
  const orgId = identity.org.id;
  await hostStorage.set(OH.workspaces, [workspaceRecord(person, orgId)]);
  await bootstrapWorkspaceStore({ seedOnEmpty: false });
  setWorkspaceOrgResolver(() => orgId);
  if (holdsOperatorGrant(person)) await ensureWorkspaceRoleAssignments([WORKSPACE_ID]);
  await refreshIdentitySnapshotFromHostStorage();
  __initGlobalSyncServiceForTests();
  await bridgeExtensionWorkspaceSyncEngine();
  __initSyncServiceForTests(WORKSPACE_ID);
  __resetMutationStreamBridgeForTests();
  setWorkspaceVisibilityProvider(() => new Map(listWorkspaces().map((ws) => [ws.id, ws.visibility])));

  const userId = await seedPerson(person, WORKSPACE_ID, identity.user.id);
  return {
    person,
    userId,
    workspaceId: WORKSPACE_ID,
    orgId,
    peer: { userId, deviceId: 'device-matrix', isLoopback: true },
    async judged(act) {
      const from = audits.length;
      await act().catch(() => {});
      return audits.slice(from).filter((row) => row.actorUserId === userId);
    },
  };
}

async function shutDown(): Promise<void> {
  // A committed write persists its projection behind the apply; let it
  // land in this rig's storage before the next rig installs its own.
  await new Promise<void>((resolve) => setImmediate(resolve));
  setWorkspaceVisibilityProvider(null);
  disposeSyncService();
  disposeGlobal();
  resetWorkspaceStore();
  setWorkspaceOrgResolver(null);
  __resetMutationStreamBridgeForTests();
  resetAuditSink();
  clearIdentitySnapshot();
}

export async function withRig<T>(person: Person, run: (rig: Rig) => Promise<T>): Promise<T> {
  const audits: ResolvedAuditEntry[] = [];
  try {
    return await run(await boot(person, audits));
  } finally {
    await shutDown();
  }
}
