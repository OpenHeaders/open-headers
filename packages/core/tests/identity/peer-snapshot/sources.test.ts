/**
 * The tie between what a peer's snapshot reads and what can be listened
 * to (the Permissions plan, section 2): a resolve reads no storage key
 * the listen did not subscribe to, and every input fires the listen
 * under its own name.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearIdentitySnapshot,
  getIdentitySnapshot,
  grantWorkspaceRole,
  listenToPeerSnapshotInputs,
  notifyWorkspaceVisibilityChanged,
  type PeerSnapshotInputName,
  readPeerSnapshotInputs,
  refreshIdentitySnapshotFromHostStorage,
  renameHomeOrg,
  resolveDaemonPeerIdentitySnapshot,
  setDaemonUserWorkspaceCreate,
  setWorkspaceVisibilityProvider,
} from '../../../src/identity';
import { buildPeerSnapshot } from '../../../src/identity/peer-snapshot/build';
import { setHostStorage } from '../../../src/storage/host-storage';
import { createRecordingHostStorage, type RecordingHostStorage } from './_recording-host-storage';
import { type SeededServer, seedServer, W1, W2 } from './_seeded-server';

describe('the inputs of a peer snapshot', () => {
  let recording: RecordingHostStorage;
  let server: SeededServer;

  beforeEach(async () => {
    recording = createRecordingHostStorage();
    setHostStorage(recording.storage);
    server = await seedServer();
    setWorkspaceVisibilityProvider(() => new Map([[W2, 'internal']]));
  });

  afterEach(() => {
    setWorkspaceVisibilityProvider(null);
    clearIdentitySnapshot();
  });

  it('a resolve reads no storage key the listen did not subscribe to', async () => {
    const stop = listenToPeerSnapshotInputs(() => {});
    const listenedTo = recording.keysListenedTo();
    for (const userId of server.everyone) {
      recording.forgetReads();
      await resolveDaemonPeerIdentitySnapshot(userId);
      const read = [...recording.keysRead()];
      expect(read.length).toBeGreaterThan(0);
      expect(read.filter((key) => !listenedTo.has(key))).toEqual([]);
    }
    stop();
  });

  it('a resolve is the builder over one read of the inputs', async () => {
    for (const userId of server.everyone) {
      expect(await resolveDaemonPeerIdentitySnapshot(userId)).toEqual(
        buildPeerSnapshot(await readPeerSnapshotInputs(), userId),
      );
    }
    expect(await resolveDaemonPeerIdentitySnapshot(server.operatorUserId)).toBe(getIdentitySnapshot());
  });

  describe('the listen', () => {
    let heard: PeerSnapshotInputName[];
    let stop: () => void;

    beforeEach(() => {
      heard = [];
      stop = listenToPeerSnapshotInputs((input) => heard.push(input));
    });

    afterEach(() => {
      stop();
    });

    it("hears the host's own identity written, and the mirror refreshed behind it", async () => {
      await renameHomeOrg('John Doe and partners');
      expect(heard).toEqual(['hostIdentity', 'operatorSnapshot']);
    });

    it('hears the mirror refreshed alone', async () => {
      await refreshIdentitySnapshotFromHostStorage();
      expect(heard).toEqual(['operatorSnapshot']);
    });

    it('hears the directory written', async () => {
      await setDaemonUserWorkspaceCreate(server.viewer.userId, true);
      expect(heard).toEqual(['directory']);
    });

    it('hears the grants written', async () => {
      await grantWorkspaceRole({ principalId: server.viewer.principalId, workspaceId: W1, role: 'editor' });
      expect(heard).toEqual(['grants']);
    });

    it("hears the host's word on visibility, and a provider installed", () => {
      notifyWorkspaceVisibilityChanged();
      setWorkspaceVisibilityProvider(() => new Map([[W1, 'internal']]));
      expect(heard).toEqual(['internalWorkspaceIds', 'internalWorkspaceIds']);
    });

    it('hears every input the read hands out', async () => {
      await renameHomeOrg('John Doe and partners');
      await setDaemonUserWorkspaceCreate(server.viewer.userId, true);
      await grantWorkspaceRole({ principalId: server.viewer.principalId, workspaceId: W1, role: 'editor' });
      notifyWorkspaceVisibilityChanged();
      expect([...new Set(heard)].sort()).toEqual(Object.keys(await readPeerSnapshotInputs()).sort());
    });

    it('hears nothing once unregistered, and holds no key', async () => {
      stop();
      await renameHomeOrg('John Doe and partners');
      await setDaemonUserWorkspaceCreate(server.viewer.userId, true);
      await grantWorkspaceRole({ principalId: server.viewer.principalId, workspaceId: W1, role: 'editor' });
      notifyWorkspaceVisibilityChanged();
      expect(heard).toEqual([]);
      expect(recording.keysListenedTo().size).toBe(0);
    });
  });
});
