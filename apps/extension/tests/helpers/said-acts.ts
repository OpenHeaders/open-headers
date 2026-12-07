/**
 * Test fixture — a browser that joined a team's server, as a page finds
 * it in storage: the person's own record, the server's record, the
 * joined Org, and what the server said the person holds on the team's
 * workspace.
 *
 * The kept word is written to its slot directly, the way a page meets
 * the worker's write: only storage changes, and no mirror of the page's
 * realm is filled by the writer.
 */

import {
  ensureSyntheticIdentity,
  type KeptActs,
  KNOWN_ACTS,
  keptActsAfter,
  refreshIdentitySnapshotFromHostStorage,
  type ServerAct,
  type WorkspaceAct,
  wholeActsMessage,
} from '@openheaders/core/identity';
import { hostStorage, OH } from '@openheaders/core/storage';
import { EXTENSION_WORKSPACE_ENTITY_TYPE, EXTENSION_WORKSPACE_GLOBAL_SCOPE } from '@openheaders/core/sync';
import type { BackendConnection, ExtensionWorkspace, Org, SyntheticIdentityRecord } from '@openheaders/core/types';
import { seedSensitiveStorage } from './chrome-storage-backing';

export const SAID_ACTS_NOW = '2026-12-02T00:00:00.000Z';

export const TEAM_ORG: Org = {
  id: '01900000-0000-7000-8000-0000000000bb',
  name: 'openheaders.io',
  hostKind: 'daemon',
  isPrivate: false,
};
export const TEAM_SERVER: BackendConnection = {
  id: '01900000-0000-7000-8000-00000000aaaa',
  label: '',
  url: 'wss://team.openheaders.io',
  authToken: '',
  autoConnect: true,
  enabled: true,
  addedAt: SAID_ACTS_NOW,
  lastConnectedAt: null,
};
export const TEAM_WORKSPACE = '01900000-aaaa-7000-8000-000000000001';
export const OWN_WORKSPACE = '01900000-aaaa-7000-8000-000000000002';

/** What a member who may only read holds, and what one who may also save a rule holds. */
export const A_READERS: readonly WorkspaceAct[] = ['workspace:read'];
export const A_RULE_EDITORS: readonly WorkspaceAct[] = ['workspace:read', 'rule:update'];

/** The person's record, the team's server and the Org joined through it. Call after the backing storage is installed. */
export async function seedBrowserJoinedToTheTeam(): Promise<SyntheticIdentityRecord> {
  const record = await ensureSyntheticIdentity({ hostKind: 'browser', orgName: 'Chrome', now: SAID_ACTS_NOW });
  await seedSensitiveStorage(OH.backends.key, [TEAM_SERVER]);
  await hostStorage.set(OH.joinedOrgs, [{ org: TEAM_ORG, backendId: TEAM_SERVER.id }]);
  return record;
}

function keptAs(acts: readonly WorkspaceAct[], ofItsServer: readonly ServerAct[]): KeptActs {
  const kept = keptActsAfter(
    null,
    wholeActsMessage({ known: KNOWN_ACTS, server: ofItsServer, lists: [acts], workspaces: { [TEAM_WORKSPACE]: 0 } }),
  );
  if (kept === null) throw new Error('a whole message always leaves a record');
  return kept;
}

/**
 * The worker's write of the kept word: the team's server said `acts` of
 * its workspace and `ofItsServer` of itself — none, unless a case names
 * some.
 */
export function theWorkerKeeps(acts: readonly WorkspaceAct[], ofItsServer: readonly ServerAct[] = []): Promise<void> {
  return hostStorage.set(OH.backendActs, { [TEAM_SERVER.id]: keptAs(acts, ofItsServer) });
}

/** The workspaces a host hands the registry, each with its Org: the team's, and one of the device's own. */
export function workspaceOrgsOf(record: SyntheticIdentityRecord): ReadonlyMap<string, string> {
  return new Map([
    [TEAM_WORKSPACE, TEAM_ORG.id],
    [OWN_WORKSPACE, record.org.id],
  ]);
}

/**
 * The team's server said `acts`, on a page that shares its host's realm:
 * the host keeps the word and replaces the mirror itself, so the page
 * reads it at once. The host's workspaces must be handed in first
 * (`setWorkspaceOrgsProvider`).
 */
export async function theHostMirrors(acts: readonly WorkspaceAct[]): Promise<void> {
  await theWorkerKeeps(acts);
  await refreshIdentitySnapshotFromHostStorage();
}

export function workspaceOf(id: string, orgId: string): ExtensionWorkspace {
  return {
    schemaVersion: 5,
    id,
    kind: 'personal',
    name: 'Workspace',
    orgId,
    sortIndex: 0,
    createdAt: SAID_ACTS_NOW,
    updatedAt: SAID_ACTS_NOW,
  };
}

/** The `syncBroadcast` payload that carries a workspace list to a page's workspace mirror. */
export function workspaceListBroadcast(workspaces: readonly ExtensionWorkspace[], activeWorkspaceId: string | null) {
  return {
    envelope: { workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE, body: { type: EXTENSION_WORKSPACE_ENTITY_TYPE } },
    extensionWorkspacePostState: {
      workspaces,
      activeWorkspaceId,
      orderKeys: Object.fromEntries(workspaces.map((workspace, index) => [workspace.id, `k${index}`])),
    },
  };
}

/** Let a slot's change or a broadcast, and the fill it may start, run to their end. */
export function settled(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 20));
}

/**
 * Let every fill of the mirror a case started run to its end. Fills go
 * one behind the other, so the one asked here ends last: none is left to
 * land in the next case, over that case's own record.
 */
export async function everyFillEnded(): Promise<void> {
  await refreshIdentitySnapshotFromHostStorage();
}
