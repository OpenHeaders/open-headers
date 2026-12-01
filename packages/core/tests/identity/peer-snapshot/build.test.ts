/**
 * The pure builder of a peer's snapshot, in its two forms — one person
 * over scanned lists, many people over lists indexed once. Every case
 * runs under both, and both must answer alike for everyone.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildPeerSnapshot,
  clearIdentitySnapshot,
  hasAct,
  type IdentitySnapshot,
  indexPeerSnapshotInputs,
  type PeerSnapshotInputs,
  readPeerSnapshotInputs,
  setWorkspaceVisibilityProvider,
} from '../../../src/identity';
import { setHostStorage } from '../../../src/storage/host-storage';
import type { DaemonUserRecord } from '../../../src/types';
import { createHostStorageFake } from '../_host-storage-fake';
import { type SeededServer, seedServer, W1, W2 } from './_seeded-server';

type Build = (inputs: PeerSnapshotInputs, userId: string) => IdentitySnapshot | null;

const FORMS: ReadonlyArray<readonly [string, Build]> = [
  ['one person, the lists scanned', buildPeerSnapshot],
  ['many people, the lists indexed once', (inputs, userId) => indexPeerSnapshotInputs(inputs)(userId)],
];

describe('a peer snapshot from its inputs', () => {
  let server: SeededServer;
  let inputs: PeerSnapshotInputs;

  function recordOf(userId: string): DaemonUserRecord {
    const record = inputs.directory.find((r) => r.user.id === userId);
    if (!record) throw new Error('no such record');
    return record;
  }

  beforeEach(async () => {
    setHostStorage(createHostStorageFake());
    server = await seedServer();
    setWorkspaceVisibilityProvider(() => new Map([[W2, 'internal']]));
    inputs = await readPeerSnapshotInputs();
  });

  afterEach(() => {
    setWorkspaceVisibilityProvider(null);
    clearIdentitySnapshot();
  });

  it('the two forms answer alike for everyone', () => {
    const indexed = indexPeerSnapshotInputs(inputs);
    for (const userId of server.everyone) {
      expect(indexed(userId)).toEqual(buildPeerSnapshot(inputs, userId));
    }
  });

  describe.each(FORMS)('%s', (_form, build) => {
    it("the operator is the mirror's own snapshot", () => {
      const snapshot = build(inputs, server.operatorUserId);
      expect(snapshot).toBe(inputs.operatorSnapshot);
      expect(snapshot?.localAdmin).toBeDefined();
    });

    it("a directory user holds their own grants and nobody else's", () => {
      const snapshot = build(inputs, server.viewer.userId);
      expect(snapshot?.localAdmin).toBeUndefined();
      expect([...(snapshot?.wraByWorkspaceId.keys() ?? [])]).toEqual([W1]);
      expect(snapshot?.wraByWorkspaceId.get(W1)?.role).toBe('viewer');
      expect(snapshot?.principalKind).toBe('user');
      expect([...(snapshot?.orgs.keys() ?? [])]).toEqual([inputs.hostIdentity?.org.id]);
    });

    it('a directory user carries the internal workspaces as the inputs hold them', () => {
      const snapshot = build(inputs, server.ungranted.userId);
      expect(snapshot?.internalReadWorkspaceIds).toBe(inputs.internalWorkspaceIds);
      expect(hasAct(snapshot, 'workspace:read', { workspaceId: W2 }).allow).toBe(true);
      expect(hasAct(snapshot, 'workspace:read', { workspaceId: W1 }).allow).toBe(false);
    });

    it('a service account keeps its kind, so it never reads internally', () => {
      const snapshot = build(inputs, server.service.userId);
      expect(snapshot?.principalKind).toBe('service');
      expect(hasAct(snapshot, 'workspace:read', { workspaceId: W1 }).allow).toBe(true);
      expect(hasAct(snapshot, 'workspace:read', { workspaceId: W2 }).allow).toBe(false);
    });

    it('a deactivated user and an unknown one answer nothing', () => {
      expect(build(inputs, server.deactivated.userId)).toBeNull();
      expect(build(inputs, server.unknownUserId)).toBeNull();
    });

    it('nobody resolves on a host with no identity of its own', () => {
      const bare: PeerSnapshotInputs = { ...inputs, hostIdentity: undefined };
      for (const userId of server.everyone) expect(build(bare, userId)).toBeNull();
    });

    it('the first record of a user id is the one judged', () => {
      const viewer = recordOf(server.viewer.userId);
      const twice: PeerSnapshotInputs = {
        ...inputs,
        directory: [...inputs.directory, { ...viewer, deactivatedAt: 1 }],
      };
      expect(build(twice, server.viewer.userId)).not.toBeNull();
      const reversed: PeerSnapshotInputs = {
        ...inputs,
        directory: [{ ...viewer, deactivatedAt: 1 }, ...inputs.directory],
      };
      expect(build(reversed, server.viewer.userId)).toBeNull();
    });

    it('the later of two grants on one workspace is the one held', () => {
      const first = inputs.grants.find((wra) => wra.principalId === server.viewer.principalId);
      if (!first) throw new Error('no such grant');
      const twice: PeerSnapshotInputs = {
        ...inputs,
        grants: [...inputs.grants, { ...first, id: '01900000-bbbb-7000-8000-000000000001', role: 'owner' }],
      };
      expect(build(twice, server.viewer.userId)?.wraByWorkspaceId.get(W1)?.role).toBe('owner');
    });
  });
});
