/**
 * The record through the registry's own refresh: a host that handed in
 * its workspaces has each one a back end speaks for judged by that back
 * end's kept word, and each Org a back end is bound to judged by what it
 * said of its server; a host that handed in nothing folds no entry and
 * reads nothing more.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyBackendActsMessage } from '../../src/backends/acts';
import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  hasAct,
  hasActOnServerOf,
  hasCapability,
  type IdentitySnapshot,
  isOperator,
  KNOWN_ACTS,
  recordJoinedOrg,
  refreshIdentitySnapshotFromHostStorage,
  SERVER_ACTS,
  type ServerAct,
  setWorkspaceOrgsProvider,
  WORKSPACE_ACTS,
  type WorkspaceAct,
  wholeActsMessage,
  workspaceActsHeld,
} from '../../src/identity';
import { WORKSPACE_ACTS_BY_ROLE } from '../../src/identity/acts/table';
import { hostStorage, setHostStorage } from '../../src/storage/host-storage';
import { OH } from '../../src/storage/keys';
import type { BackendConnection, Org } from '../../src/types';
import { createHostStorageFake, type HostStorageFake } from './_host-storage-fake';

const NOW = '2026-12-02T00:00:00.000Z';

const TEAM_ORG: Org = {
  id: '01900000-0000-7000-8000-0000000000bb',
  name: 'openheaders.io',
  hostKind: 'daemon',
  isPrivate: false,
};
const TEAM_SERVER = '01900000-0000-7000-8000-00000000aaaa';
const TEAM_WORKSPACE = '01900000-aaaa-7000-8000-000000000001';
const OWN_WORKSPACE = '01900000-aaaa-7000-8000-000000000002';

const A_VIEWERS = WORKSPACE_ACTS.filter((act) => WORKSPACE_ACTS_BY_ROLE.viewer.has(act));
const AN_EDITORS = WORKSPACE_ACTS.filter((act) => WORKSPACE_ACTS_BY_ROLE.editor.has(act));

const ON_THE_TEAMS = { workspaceId: TEAM_WORKSPACE };
const ON_ITS_OWN = { workspaceId: OWN_WORKSPACE };
const NOT_HELD = { allow: false, reason: 'insufficient-workspace-role' };

function theTeamServer(): BackendConnection {
  return {
    id: TEAM_SERVER,
    label: '',
    url: 'wss://team.openheaders.io',
    authToken: '',
    autoConnect: true,
    enabled: true,
    addedAt: NOW,
    lastConnectedAt: null,
  };
}

let storage: HostStorageFake;
let homeOrgId: string;

beforeEach(async () => {
  clearIdentitySnapshot();
  storage = createHostStorageFake();
  setHostStorage(storage);
  const record = await ensureSyntheticIdentity({ hostKind: 'browser', now: NOW });
  homeOrgId = record.org.id;
  await hostStorage.set(OH.backends, [theTeamServer()]);
  await recordJoinedOrg(TEAM_ORG, TEAM_SERVER);
});

function handInTheWorkspaces(): void {
  setWorkspaceOrgsProvider(
    () =>
      new Map([
        [TEAM_WORKSPACE, TEAM_ORG.id],
        [OWN_WORKSPACE, homeOrgId],
      ]),
  );
}

/** The team's server tells this host what its person holds on a workspace, as a whole message. */
function theServerSays(acts: readonly WorkspaceAct[], workspaceId: string = TEAM_WORKSPACE): Promise<void> {
  return applyBackendActsMessage(
    TEAM_SERVER,
    wholeActsMessage({ known: KNOWN_ACTS, server: [], lists: [acts], workspaces: { [workspaceId]: 0 } }),
  );
}

/** The team's server tells this host what its person holds on the server itself, as a whole message. */
function theServerSaysOfItself(server: readonly ServerAct[]): Promise<void> {
  return applyBackendActsMessage(
    TEAM_SERVER,
    wholeActsMessage({ known: KNOWN_ACTS, server, lists: [A_VIEWERS], workspaces: { [TEAM_WORKSPACE]: 0 } }),
  );
}

const NO_NEW_WORKSPACE = { allow: false, reason: 'workspace-create-not-granted' };

async function refreshed(): Promise<IdentitySnapshot> {
  const snapshot = await refreshIdentitySnapshotFromHostStorage();
  if (snapshot === null) throw new Error('no identity was installed');
  return snapshot;
}

describe('a host that handed in no workspaces', () => {
  it('folds no entry, reads no kept word and stands as before', async () => {
    await theServerSays(A_VIEWERS);
    const reads = vi.spyOn(storage, 'get');

    const snapshot = await refreshed();

    expect('saidActsByWorkspaceId' in snapshot).toBe(false);
    const slotsRead = reads.mock.calls.map(([spec]) => spec.key);
    expect(slotsRead).toContain(OH.syntheticIdentity.key);
    expect(slotsRead).not.toContain(OH.backendActs.key);
    expect(hasAct(snapshot, 'rule:update', ON_THE_TEAMS)).toEqual({ allow: true });
  });

  it("folds no entry of a server either: the team's is asked as the host's own", async () => {
    await theServerSaysOfItself([]);

    const snapshot = await refreshed();

    expect('saidServerActsByOrgId' in snapshot).toBe(false);
    expect(hasActOnServerOf(snapshot, 'workspace:create', TEAM_ORG.id)).toEqual({ allow: true });
  });
});

describe('a host that handed in its workspaces', () => {
  beforeEach(handInTheWorkspaces);

  it("refuses its own person a new workspace on the team's server where the server did not say it", async () => {
    await theServerSaysOfItself(['user:read']);

    const snapshot = await refreshed();

    expect(isOperator(snapshot)).toBe(true);
    expect(hasActOnServerOf(snapshot, 'workspace:create', TEAM_ORG.id)).toEqual(NO_NEW_WORKSPACE);
    expect(hasActOnServerOf(snapshot, 'user:read', TEAM_ORG.id)).toEqual({ allow: true });
    expect(hasAct(snapshot, 'workspace:create')).toEqual({ allow: true });
  });

  it("leaves the server of the host's own Org to the host", async () => {
    await theServerSaysOfItself([]);

    const snapshot = await refreshed();

    expect(snapshot.saidServerActsByOrgId?.has(homeOrgId)).toBe(false);
    expect(hasActOnServerOf(snapshot, 'workspace:create', homeOrgId)).toEqual({ allow: true });
  });

  it('reads a server that never told as every act of a server', async () => {
    const snapshot = await refreshed();

    expect([...(snapshot.saidServerActsByOrgId?.get(TEAM_ORG.id) ?? [])]).toEqual([...SERVER_ACTS]);
  });

  it('follows the word when the server says otherwise of itself', async () => {
    await theServerSaysOfItself([]);
    expect(hasActOnServerOf(await refreshed(), 'workspace:create', TEAM_ORG.id)).toEqual(NO_NEW_WORKSPACE);

    await theServerSaysOfItself(['workspace:create']);
    expect(hasActOnServerOf(await refreshed(), 'workspace:create', TEAM_ORG.id)).toEqual({ allow: true });
  });

  it("gives no entry of a server once the back end's record is gone — the host speaks again", async () => {
    await theServerSaysOfItself([]);
    await hostStorage.set(OH.backends, []);

    const snapshot = await refreshed();

    expect(snapshot.saidServerActsByOrgId?.size).toBe(0);
    expect(hasActOnServerOf(snapshot, 'workspace:create', TEAM_ORG.id)).toEqual({ allow: true });
  });

  it("refuses its own person what the workspace's server did not say, the operator's mark still on", async () => {
    await theServerSays(A_VIEWERS);

    const snapshot = await refreshed();

    expect(isOperator(snapshot)).toBe(true);
    expect(hasAct(snapshot, 'rule:update', ON_THE_TEAMS)).toEqual(NOT_HELD);
    expect(hasAct(snapshot, 'workspace:read', ON_THE_TEAMS)).toEqual({ allow: true });
    expect(hasCapability(snapshot, 'workspace.write', ON_THE_TEAMS)).toEqual(NOT_HELD);
    expect(hasCapability(snapshot, 'workspace.read', ON_THE_TEAMS)).toEqual({ allow: true });
    expect(workspaceActsHeld(snapshot, TEAM_WORKSPACE)).toEqual(A_VIEWERS);
  });

  it("refuses an editor a team's workspace's delete", async () => {
    await theServerSays(AN_EDITORS);

    const snapshot = await refreshed();

    expect(hasAct(snapshot, 'rule:update', ON_THE_TEAMS)).toEqual({ allow: true });
    expect(hasAct(snapshot, 'workspace:delete', ON_THE_TEAMS)).toEqual(NOT_HELD);
  });

  it("leaves a workspace of the host's own Org to the host", async () => {
    await theServerSays(A_VIEWERS, OWN_WORKSPACE);

    const snapshot = await refreshed();

    expect(snapshot.saidActsByWorkspaceId?.has(OWN_WORKSPACE)).toBe(false);
    expect(hasAct(snapshot, 'rule:update', ON_ITS_OWN)).toEqual({ allow: true });
    expect(hasAct(snapshot, 'workspace:delete', ON_ITS_OWN)).toEqual({ allow: true });
  });

  it('reads a server that never told as every act, the two of a grant alone with them', async () => {
    const snapshot = await refreshed();

    expect(snapshot.wraByWorkspaceId.size).toBe(0);
    expect(workspaceActsHeld(snapshot, TEAM_WORKSPACE)).toEqual([...WORKSPACE_ACTS]);
  });

  it("reads a workspace the server's word does not name as every act", async () => {
    await theServerSays(A_VIEWERS, '01900000-aaaa-7000-8000-000000000009');

    const snapshot = await refreshed();

    expect(workspaceActsHeld(snapshot, TEAM_WORKSPACE)).toEqual([...WORKSPACE_ACTS]);
  });

  it('follows the word when the server says otherwise', async () => {
    await theServerSays(A_VIEWERS);
    expect(hasAct(await refreshed(), 'rule:update', ON_THE_TEAMS)).toEqual(NOT_HELD);

    await theServerSays(AN_EDITORS);
    expect(hasAct(await refreshed(), 'rule:update', ON_THE_TEAMS)).toEqual({ allow: true });
  });

  it('reads the workspaces as they stand at each refresh', async () => {
    const justMade = '01900000-aaaa-7000-8000-000000000003';
    const held = new Map([[TEAM_WORKSPACE, TEAM_ORG.id]]);
    setWorkspaceOrgsProvider(() => held);
    await theServerSays(A_VIEWERS);
    expect((await refreshed()).saidActsByWorkspaceId?.has(justMade)).toBe(false);

    held.set(justMade, TEAM_ORG.id);

    expect(workspaceActsHeld(await refreshed(), justMade)).toEqual([...WORKSPACE_ACTS]);
  });

  it("gives no entry once the back end's record is gone — the host speaks again", async () => {
    await theServerSays(A_VIEWERS);
    await hostStorage.set(OH.backends, []);

    const snapshot = await refreshed();

    expect(snapshot.saidActsByWorkspaceId?.size).toBe(0);
    expect(hasAct(snapshot, 'rule:update', ON_THE_TEAMS)).toEqual({ allow: true });
  });

  it('forgets the handed-in workspaces when the mirror is cleared', async () => {
    await theServerSays(A_VIEWERS);
    expect(hasAct(await refreshed(), 'rule:update', ON_THE_TEAMS)).toEqual(NOT_HELD);

    clearIdentitySnapshot();

    expect('saidActsByWorkspaceId' in (await refreshed())).toBe(false);
  });
});
