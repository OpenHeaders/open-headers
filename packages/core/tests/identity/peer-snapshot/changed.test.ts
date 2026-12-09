/**
 * Who a difference between two reads of the inputs can touch — on a
 * seeded server, each change made through the real writers, and again
 * under a storage that hands back copies, where no row is the row it
 * was and still nobody is named without cause.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearIdentitySnapshot,
  createDaemonUser,
  deactivateDaemonUser,
  ensureWorkspaceRoleAssignments,
  grantWorkspaceRole,
  type PeerSnapshotInputs,
  peerSnapshotInputsChange,
  readPeerSnapshotInputs,
  refreshIdentitySnapshotFromHostStorage,
  revokeWorkspaceRole,
  setDaemonUserDaemonAdmin,
  setWorkspaceVisibilityProvider,
} from '../../../src/identity';
import { setHostStorage } from '../../../src/storage/host-storage';
import { createHostStorageFake } from '../_host-storage-fake';
import { type SeededServer, seedServer, W1, W2 } from './_seeded-server';

const W3 = '01900000-aaaa-7000-8000-000000000003';

/** The same read as a storage that copies would hand it: every stored row a new object. */
function asCopies(inputs: PeerSnapshotInputs): PeerSnapshotInputs {
  return {
    ...inputs,
    hostIdentity: structuredClone(inputs.hostIdentity),
    directory: structuredClone(inputs.directory),
    grants: structuredClone(inputs.grants),
  };
}

const STORAGES: ReadonlyArray<readonly [string, (inputs: PeerSnapshotInputs) => PeerSnapshotInputs]> = [
  ['a storage that keeps its rows', (inputs) => inputs],
  ['a storage that hands back copies', asCopies],
];

describe.each(STORAGES)('who a change of the inputs touches — %s', (_storage, readAs) => {
  let server: SeededServer;
  let internal: string[];
  let before: PeerSnapshotInputs;

  const read = async (): Promise<PeerSnapshotInputs> => readAs(await readPeerSnapshotInputs());

  async function touched(): Promise<{ everyone: boolean; userIds: string[]; workspaceIds: string[] }> {
    const change = peerSnapshotInputsChange(before, await read());
    return { everyone: change.everyone, userIds: [...change.userIds].sort(), workspaceIds: [...change.workspaceIds] };
  }

  beforeEach(async () => {
    setHostStorage(createHostStorageFake());
    server = await seedServer();
    internal = [W2];
    setWorkspaceVisibilityProvider(() => new Map(internal.map((id) => [id, 'internal'])));
    before = await read();
  });

  afterEach(() => {
    setWorkspaceVisibilityProvider(null);
    clearIdentitySnapshot();
  });

  it('nobody, when nothing was written', async () => {
    expect(await touched()).toEqual({ everyone: false, userIds: [], workspaceIds: [] });
  });

  it("the person whose grant's role changed in place, alone", async () => {
    await grantWorkspaceRole({ principalId: server.viewer.principalId, workspaceId: W1, role: 'editor' });

    expect(await touched()).toEqual({ everyone: false, userIds: [server.viewer.userId], workspaceIds: [] });
  });

  it('the person a grant was added for, alone', async () => {
    await grantWorkspaceRole({ principalId: server.ungranted.principalId, workspaceId: W2, role: 'viewer' });

    expect((await touched()).userIds).toEqual([server.ungranted.userId]);
  });

  it('the person whose grant was dropped, alone', async () => {
    await revokeWorkspaceRole(server.service.principalId, W1);

    expect((await touched()).userIds).toEqual([server.service.userId]);
  });

  it("the operator, when the reconcile wrote the operator's own grant", async () => {
    await ensureWorkspaceRoleAssignments([W1, W2, W3]);

    expect((await touched()).userIds).toEqual([server.operatorUserId]);
  });

  it('everyone who held a grant on a workspace the reconcile dropped', async () => {
    await ensureWorkspaceRoleAssignments([W2]);

    expect((await touched()).userIds).toEqual(
      [server.operatorUserId, server.viewer.userId, server.service.userId].sort(),
    );
  });

  it('the person whose directory record changed, alone', async () => {
    await setDaemonUserDaemonAdmin(server.ungranted.userId, true);

    expect((await touched()).userIds).toEqual([server.ungranted.userId]);
  });

  it('the person who was deactivated, alone', async () => {
    await deactivateDaemonUser(server.viewer.userId);

    expect((await touched()).userIds).toEqual([server.viewer.userId]);
  });

  it('the person who was admitted, alone', async () => {
    const admitted = await createDaemonUser({ displayName: 'Jill Doe' });
    if (!admitted.ok) throw new Error('the directory refused Jill Doe');

    expect((await touched()).userIds).toEqual([admitted.record.user.id]);
  });

  it("the operator, when the mirror's snapshot was replaced", async () => {
    await refreshIdentitySnapshotFromHostStorage();

    expect(await touched()).toEqual({ everyone: false, userIds: [server.operatorUserId], workspaceIds: [] });
  });

  it('the workspace whose visibility flipped, either way, and no person', async () => {
    internal = [W1];

    expect(await touched()).toEqual({ everyone: false, userIds: [], workspaceIds: [W2, W1] });
  });

  it("everyone, when the host's own identity reads differently", async () => {
    const after = await read();
    const renamed = after.hostIdentity && {
      ...after.hostIdentity,
      org: { ...after.hostIdentity.org, name: 'openheaders.io team' },
    };

    expect(peerSnapshotInputsChange(before, { ...after, hostIdentity: renamed }).everyone).toBe(true);
  });
});

describe('who a change of the inputs touches — a grant of nobody the directory knows', () => {
  afterEach(() => {
    clearIdentitySnapshot();
  });

  it('names nobody', async () => {
    setHostStorage(createHostStorageFake());
    await seedServer();
    const before = await readPeerSnapshotInputs();

    await grantWorkspaceRole({ principalId: '01890000-0000-7000-8000-00000000ffff', workspaceId: W1, role: 'owner' });

    expect([...peerSnapshotInputsChange(before, await readPeerSnapshotInputs()).userIds]).toEqual([]);
  });
});
