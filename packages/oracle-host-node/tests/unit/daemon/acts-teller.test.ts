/**
 * The acts teller's laws (the Permissions plan, section 2):
 *   - a peer that connects is told its person's whole fact, alone
 *   - a change tells the people it touches what differs, on every socket
 *     of theirs, and a change that moves nobody's acts sends nothing
 *   - a workspace made, deleted or flipped is judged again for everyone
 *     connected, and tells only whoever stands differently on it
 *   - what a host folds from everything it was sent is the fact a fresh
 *     resolve gives
 *   - with nobody connected nothing is read
 *
 * The directory, the grants, the mirror and the visibility provider are
 * the real ones on a host-storage fake that tells its listeners; the
 * socket server is a fake that records each frame and who it reached.
 */

import {
  actsFactOf,
  clearIdentitySnapshot,
  createDaemonUser,
  ensureSyntheticIdentity,
  ensureWorkspaceRoleAssignments,
  grantWorkspaceRole,
  type KeptActs,
  KNOWN_ACTS,
  keptActsAfter,
  notifyWorkspaceVisibilityChanged,
  refreshIdentitySnapshotFromHostStorage,
  resolveDaemonPeerIdentitySnapshot,
  revokeWorkspaceRole,
  SERVER_ACTS,
  setDaemonUserDaemonAdmin,
  setWorkspaceVisibilityProvider,
  wholeActsMessage,
  workspaceIdsToJudge,
} from '@openheaders/core/identity';
import { setHostLogger } from '@openheaders/core/logger';
import { SYNC_ACTS_TYPE, type SyncActsMessage, SyncActsMessageSchema } from '@openheaders/core/protocol';
import { OH, setHostStorage } from '@openheaders/core/storage';
import type { DaemonUserRecord } from '@openheaders/core/types';
import * as v from 'valibot';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type ActsTeller, createActsTeller } from '../../../src/daemon/acts-teller';
import type { OracleWsServer, PeerChangeListener, PeerSummary } from '../../../src/host-runtime/ws-server';
import { createHostStorageFake } from '../_host-storage-fake';

const W1 = 'ws-docs';
const W2 = 'ws-api';
const W3 = 'ws-billing';

function peerOf(userId: string | null, peerId: string): PeerSummary {
  return {
    peerId,
    role: 'extension',
    agent: '@openheaders/extension@test',
    workspaceId: W1,
    nodeId: `node-${peerId}`,
    installId: null,
    tokenId: `token-${peerId}`,
    userId,
    isLoopback: false,
  };
}

interface FakeServer {
  readonly server: OracleWsServer;
  /** Put a peer past the greeting, as the socket server does: the registry first, then the notice. */
  connect(peer: PeerSummary): void;
  disconnect(peer: PeerSummary): void;
  /** Every acts message one peer was sent, in order, as its host would read it. */
  sentTo(peer: PeerSummary): SyncActsMessage[];
  count(): number;
}

function fakeServer(connected: PeerSummary[] = []): FakeServer {
  const peers = [...connected];
  const sent: Array<{ frame: Record<string, unknown>; to: string[] }> = [];
  const listeners = new Set<PeerChangeListener>();
  const server: OracleWsServer = {
    broadcast: () => undefined,
    broadcastFrame(frame, opts) {
      const to = peers.filter((p) => (opts?.filterPeer ? opts.filterPeer(p) : true)).map((p) => p.peerId);
      sent.push({ frame: JSON.parse(JSON.stringify(frame)), to });
    },
    connectedCount: () => peers.length,
    connectedTokenIds: () => new Set<string>(),
    closePeersByTokenId: () => 0,
    listConnectedPeers: () => [...peers],
    subscribePeerChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close: async () => undefined,
  };
  return {
    server,
    connect(peer) {
      peers.push(peer);
      for (const listener of [...listeners]) listener({ kind: 'connect', peer });
    },
    disconnect(peer) {
      peers.splice(peers.indexOf(peer), 1);
      for (const listener of [...listeners]) listener({ kind: 'disconnect', peer });
    },
    sentTo: (peer) =>
      sent
        .filter((entry) => entry.to.includes(peer.peerId))
        .map((entry) => v.parse(SyncActsMessageSchema, entry.frame)),
    count: () => sent.length,
  };
}

/** Everything queued behind the last write has run: the storage fake holds no real wait. */
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

function heldOn(message: SyncActsMessage | KeptActs, workspaceId: string): readonly string[] | undefined {
  return workspaceId in message.workspaces ? message.lists[message.workspaces[workspaceId]] : undefined;
}

/** What a host keeps after folding every message it was sent. */
function folded(messages: readonly SyncActsMessage[]): KeptActs | null {
  return messages.reduce<KeptActs | null>((kept, message) => keptActsAfter(kept, message), null);
}

function said(kept: KeptActs | null) {
  if (kept === null) return null;
  return {
    known: kept.known,
    server: kept.server,
    workspaces: Object.fromEntries(Object.keys(kept.workspaces).map((id) => [id, heldOn(kept, id)])),
  };
}

describe('the acts teller', () => {
  let storage: ReturnType<typeof createHostStorageFake>;
  let operatorUserId: string;
  let hostWorkspaces: string[];
  let internal: string[];
  let john: DaemonUserRecord;
  let teller: ActsTeller;
  let net: FakeServer;

  async function admit(displayName: string): Promise<DaemonUserRecord> {
    const created = await createDaemonUser({ displayName });
    if (!created.ok) throw new Error(`the directory refused ${displayName}: ${created.reason}`);
    return created.record;
  }

  /** The fact a fresh resolve gives a person now — what a host should hold. */
  async function factNow(userId: string) {
    const snapshot = await resolveDaemonPeerIdentitySnapshot(userId);
    return actsFactOf(snapshot, workspaceIdsToJudge(snapshot, new Set(hostWorkspaces)));
  }

  beforeAll(() => {
    setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
  });

  beforeEach(async () => {
    storage = createHostStorageFake();
    setHostStorage(storage);
    const identity = await ensureSyntheticIdentity({ hostKind: 'daemon', now: '2026-12-01T00:00:00.000Z' });
    operatorUserId = identity.user.id;
    hostWorkspaces = [W1, W2];
    await ensureWorkspaceRoleAssignments(hostWorkspaces);
    await refreshIdentitySnapshotFromHostStorage();
    internal = [];
    setWorkspaceVisibilityProvider(() => new Map(internal.map((id) => [id, 'internal'])));
    john = await admit('John Doe');
    await grantWorkspaceRole({ principalId: john.principal.id, workspaceId: W1, role: 'viewer' });
    teller = createActsTeller({ listWorkspaceIds: () => hostWorkspaces });
    net = fakeServer();
    teller.setWsServer(net.server);
  });

  afterEach(() => {
    teller.dispose();
    setWorkspaceVisibilityProvider(null);
    clearIdentitySnapshot();
  });

  describe('a peer that connects', () => {
    it("is told its person's whole fact, and no other peer is", async () => {
      const johnsPeer = peerOf(john.user.id, 'john-1');
      const janesPeer = peerOf((await admit('Jane Doe')).user.id, 'jane-1');
      net.connect(janesPeer);
      await settled();

      net.connect(johnsPeer);
      await settled();

      const [whole, ...rest] = net.sentTo(johnsPeer);
      expect(rest).toEqual([]);
      expect(whole).toEqual(wholeActsMessage(await factNow(john.user.id)));
      expect(whole.whole && whole.known).toEqual(KNOWN_ACTS);
      expect(heldOn(whole, W1)).toContain('workspace:read');
      expect(heldOn(whole, W1)).not.toContain('rule:update');
      expect(net.sentTo(janesPeer)).toHaveLength(1);
    });

    it('is told a whole fact that holds nothing when it is bound to nobody the server knows', async () => {
      const stranger = peerOf('no-such-user', 'stranger-1');

      net.connect(stranger);
      await settled();

      expect(net.sentTo(stranger)).toEqual([
        { type: SYNC_ACTS_TYPE, whole: true, known: KNOWN_ACTS, server: [], lists: [], workspaces: {} },
      ]);
    });

    it('is told nothing when it acts as no user', async () => {
      net.connect(peerOf(null, 'unbound-1'));
      await settled();

      expect(net.count()).toBe(0);
    });

    it('is told when it was past the greeting before the teller was attached', async () => {
      const johnsPeer = peerOf(john.user.id, 'john-1');
      const attachedLate = fakeServer([johnsPeer]);

      teller.setWsServer(attachedLate.server);
      await settled();

      expect(attachedLate.sentTo(johnsPeer)).toEqual([wholeActsMessage(await factNow(john.user.id))]);
    });
  });

  describe('a change', () => {
    it('tells a promoted person what differs, on every socket of theirs', async () => {
      const first = peerOf(john.user.id, 'john-1');
      const second = peerOf(john.user.id, 'john-2');
      net.connect(first);
      net.connect(second);
      await settled();

      await grantWorkspaceRole({ principalId: john.principal.id, workspaceId: W1, role: 'editor' });
      await settled();

      for (const peer of [first, second]) {
        const [, change, ...rest] = net.sentTo(peer);
        expect(rest).toEqual([]);
        expect(change.whole).toBe(false);
        expect('server' in change).toBe(false);
        expect(Object.keys(change.workspaces)).toEqual([W1]);
        expect(heldOn(change, W1)).toContain('rule:update');
      }
    });

    it('sends nothing when it touches nobody connected', async () => {
      net.connect(peerOf(john.user.id, 'john-1'));
      await settled();
      const told = net.count();

      const jane = await admit('Jane Doe');
      await grantWorkspaceRole({ principalId: jane.principal.id, workspaceId: W2, role: 'owner' });
      await settled();

      expect(net.count()).toBe(told);
    });

    it('sends nothing when it touches someone connected and moves none of their acts', async () => {
      net.connect(peerOf(john.user.id, 'john-1'));
      net.connect(peerOf(operatorUserId, 'operator-1'));
      await settled();
      const told = net.count();

      // John's row is rewritten with the role it had; the operator's snapshot is replaced by an equal one.
      await grantWorkspaceRole({ principalId: john.principal.id, workspaceId: W1, role: 'viewer', origin: 'idp' });
      await refreshIdentitySnapshotFromHostStorage();
      await settled();

      expect(net.count()).toBe(told);
    });

    it('points a workspace the person lost at an empty list', async () => {
      const johnsPeer = peerOf(john.user.id, 'john-1');
      net.connect(johnsPeer);
      await settled();

      await revokeWorkspaceRole(john.principal.id, W1);
      await settled();

      const [, change] = net.sentTo(johnsPeer);
      expect(heldOn(change, W1)).toEqual([]);
    });

    it("carries the server's acts when a person is made an admin of the server", async () => {
      const johnsPeer = peerOf(john.user.id, 'john-1');
      net.connect(johnsPeer);
      await settled();

      await setDaemonUserDaemonAdmin(john.user.id, true);
      await settled();

      const [, change] = net.sentTo(johnsPeer);
      expect(change.server).toEqual((await factNow(john.user.id)).server);
      expect(change.server?.length).toBeGreaterThan(0);
      expect(change.workspaces).toEqual({});
    });
  });

  describe('a workspace made, deleted or flipped', () => {
    it('tells a member with no grant the read an internal workspace gives, and takes it back', async () => {
      const jane = await admit('Jane Doe');
      const janesPeer = peerOf(jane.user.id, 'jane-1');
      const johnsPeer = peerOf(john.user.id, 'john-1');
      net.connect(janesPeer);
      net.connect(johnsPeer);
      await settled();

      internal = [W2];
      notifyWorkspaceVisibilityChanged();
      await settled();

      const [, gained] = net.sentTo(janesPeer);
      expect(Object.keys(gained.workspaces)).toEqual([W2]);
      expect(heldOn(gained, W2)).toContain('workspace:read');
      expect(heldOn(net.sentTo(johnsPeer)[1], W2)).toContain('workspace:read');

      internal = [];
      notifyWorkspaceVisibilityChanged();
      await settled();

      expect(heldOn(net.sentTo(janesPeer)[2], W2)).toEqual([]);
    });

    it('tells the operator a workspace the host made, and one it deleted as lost', async () => {
      const operatorsPeer = peerOf(operatorUserId, 'operator-1');
      const johnsPeer = peerOf(john.user.id, 'john-1');
      net.connect(operatorsPeer);
      net.connect(johnsPeer);
      await settled();
      expect(Object.keys(net.sentTo(operatorsPeer)[0].workspaces).sort()).toEqual([W1, W2].sort());

      hostWorkspaces = [W1, W2, W3];
      notifyWorkspaceVisibilityChanged();
      await settled();

      const made = net.sentTo(operatorsPeer)[1];
      expect(Object.keys(made.workspaces)).toEqual([W3]);
      expect(heldOn(made, W3)).toContain('workspace:delete');

      hostWorkspaces = [W1, W3];
      notifyWorkspaceVisibilityChanged();
      await settled();

      expect(heldOn(net.sentTo(operatorsPeer)[2], W2)).toEqual([]);
      expect(net.sentTo(johnsPeer)).toHaveLength(1);
    });
  });

  describe('everything a host was sent, folded', () => {
    it('is the fact a fresh resolve gives, after a run of changes', async () => {
      const johnsPeer = peerOf(john.user.id, 'john-1');
      const operatorsPeer = peerOf(operatorUserId, 'operator-1');
      net.connect(johnsPeer);
      net.connect(operatorsPeer);
      await settled();

      await grantWorkspaceRole({ principalId: john.principal.id, workspaceId: W1, role: 'owner' });
      await grantWorkspaceRole({ principalId: john.principal.id, workspaceId: W2, role: 'viewer' });
      internal = [W2];
      notifyWorkspaceVisibilityChanged();
      await setDaemonUserDaemonAdmin(john.user.id, true);
      await revokeWorkspaceRole(john.principal.id, W1);
      hostWorkspaces = [W1, W2, W3];
      await ensureWorkspaceRoleAssignments(hostWorkspaces);
      await refreshIdentitySnapshotFromHostStorage();
      notifyWorkspaceVisibilityChanged();
      await settled();

      expect(said(folded(net.sentTo(johnsPeer)))).toEqual(
        said(keptActsAfter(null, wholeActsMessage(await factNow(john.user.id)))),
      );
      const operatorKeeps = said(folded(net.sentTo(operatorsPeer)));
      expect(operatorKeeps).toEqual(said(keptActsAfter(null, wholeActsMessage(await factNow(operatorUserId)))));
      expect(operatorKeeps?.server).toEqual(SERVER_ACTS);
      expect(Object.keys(operatorKeeps?.workspaces ?? {}).sort()).toEqual([W1, W2, W3].sort());
    });
  });

  describe('with nobody connected', () => {
    it('reads nothing at a write, and reads afresh at the next connect', async () => {
      const johnsPeer = peerOf(john.user.id, 'john-1');
      net.connect(johnsPeer);
      await settled();
      net.disconnect(johnsPeer);
      let directoryReads = 0;
      setHostStorage({
        ...storage,
        get: (spec) => {
          if (spec.key === OH.daemonUsers.key) directoryReads++;
          return storage.get(spec);
        },
      });

      await grantWorkspaceRole({ principalId: john.principal.id, workspaceId: W1, role: 'editor' });
      await settled();
      await grantWorkspaceRole({ principalId: john.principal.id, workspaceId: W1, role: 'owner' });
      await settled();
      expect(directoryReads).toBe(0);

      const back = peerOf(john.user.id, 'john-2');
      net.connect(back);
      await settled();

      expect(net.sentTo(back)).toEqual([wholeActsMessage(await factNow(john.user.id))]);
      expect(heldOn(net.sentTo(back)[0], W1)).toContain('workspace:delete');
    });
  });

  describe('the server it follows', () => {
    it('tells peers of the server it was handed last, and nothing more on the one before', async () => {
      const johnsPeer = peerOf(john.user.id, 'john-1');
      net.connect(johnsPeer);
      await settled();
      const toldBefore = net.count();

      teller.setWsServer(null);
      const rebound = fakeServer();
      teller.setWsServer(rebound.server);
      net.connect(peerOf(john.user.id, 'john-stale'));
      const again = peerOf(john.user.id, 'john-2');
      rebound.connect(again);
      await grantWorkspaceRole({ principalId: john.principal.id, workspaceId: W1, role: 'editor' });
      await settled();

      expect(net.count()).toBe(toldBefore);
      expect(rebound.sentTo(again).map((message) => message.whole)).toEqual([true, false]);
    });

    it('tells nothing once disposed', async () => {
      const johnsPeer = peerOf(john.user.id, 'john-1');
      net.connect(johnsPeer);
      await settled();
      const told = net.count();

      teller.dispose();
      net.connect(peerOf(john.user.id, 'john-2'));
      await grantWorkspaceRole({ principalId: john.principal.id, workspaceId: W1, role: 'editor' });
      await settled();

      expect(net.count()).toBe(told);
    });
  });
});
