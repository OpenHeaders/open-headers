/**
 * The acts teller — the server telling each connected host what its
 * person may do (the Permissions plan, section 2: the server works out
 * by itself when to tell a host again).
 *
 * Right after a peer's greeting it sends that peer the person's whole
 * fact. From then on it listens to everything a peer's snapshot is built
 * from and, when one of those may read differently, judges again only
 * the connected people the difference can touch, and sends a person only
 * what differs. A change that moves nobody's acts sends nothing.
 *
 * It keeps what it last heard — the inputs and the host's workspaces —
 * and nothing per connection: what a person was last told IS their fact
 * over what was last heard. With nobody connected it keeps nothing and
 * reads nothing.
 *
 * One queue: a connect's whole message and a change's settle run in the
 * order they arrived, and notices that arrive while a settle waits fold
 * into it. Delivery is best-effort — a host that missed a change is told
 * the whole again at its next greeting.
 *
 * Wiring (see the boot spine): the bind supervisor's `onServerChange`
 * drives `setWsServer` so the subscription follows the live server
 * across rebinds.
 */

import {
  type ActsFact,
  actsChangeMessage,
  actsFactOf,
  type IdentitySnapshot,
  indexPeerSnapshotInputs,
  listenToPeerSnapshotInputs,
  type PeerSnapshotInputs,
  peerSnapshotInputsChange,
  readPeerSnapshotInputs,
  wholeActsMessage,
  workspaceIdsToJudge,
} from '@openheaders/core/identity';
import { hostLogger as logger } from '@openheaders/core/logger';
import type { SyncActsMessage } from '@openheaders/core/protocol';
import type { OracleWsServer, PeerSummary } from '../host-runtime/ws-server';

const SCOPE = 'acts-teller';

export interface ActsTellerDeps {
  /** Every workspace of this host — what its operator's fact is judged over. */
  readonly listWorkspaceIds: () => readonly string[];
}

export interface ActsTeller {
  /** Late-bound live server slot — the bind supervisor's swaps flow through. */
  setWsServer(server: OracleWsServer | null): void;
  dispose(): void;
}

/** Everything a fact is judged from, as read at one moment. */
interface Heard {
  readonly inputs: PeerSnapshotInputs;
  readonly workspaceIds: ReadonlySet<string>;
  /** A person's snapshot over these inputs; both lists are indexed at the first ask. */
  snapshotOf(userId: string): IdentitySnapshot | null;
}

export function createActsTeller(deps: ActsTellerDeps): ActsTeller {
  let server: OracleWsServer | null = null;
  let unsubscribePeerChange: (() => void) | null = null;
  let heard: Heard | null = null;
  let tail: Promise<void> = Promise.resolve();
  let settleWaits = false;
  let disposed = false;

  async function hear(): Promise<Heard> {
    const inputs = await readPeerSnapshotInputs();
    let indexed: ((userId: string) => IdentitySnapshot | null) | null = null;
    return {
      inputs,
      workspaceIds: new Set(deps.listWorkspaceIds()),
      snapshotOf: (userId) => {
        indexed ??= indexPeerSnapshotInputs(inputs);
        return indexed(userId);
      },
    };
  }

  function enqueue(task: () => Promise<void>): void {
    tail = tail.then(async () => {
      if (disposed) return;
      try {
        await task();
      } catch (err) {
        logger.warn(SCOPE, 'telling acts failed; a peer converges at its next greeting', err);
      }
    });
  }

  function factOf(from: Heard, userId: string, only?: ReadonlySet<string>): ActsFact {
    const snapshot = from.snapshotOf(userId);
    return actsFactOf(snapshot, workspaceIdsToJudge(snapshot, from.workspaceIds, only));
  }

  function send(to: OracleWsServer, message: SyncActsMessage, filterPeer: (peer: PeerSummary) => boolean): void {
    to.broadcastFrame({ ...message }, { filterPeer });
  }

  function tellWhole(peer: PeerSummary): void {
    const { userId } = peer;
    if (userId === null) return;
    enqueue(async () => {
      const live = server;
      if (live === null) return;
      heard ??= await hear();
      send(live, wholeActsMessage(factOf(heard, userId)), (candidate) => candidate.peerId === peer.peerId);
    });
  }

  function tellWhatDiffers(live: OracleWsServer, connected: ReadonlySet<string>, before: Heard, after: Heard): void {
    const change = peerSnapshotInputsChange(before.inputs, after.inputs);
    // A workspace made or deleted is judged again for everyone too: the
    // operator holds it by no row any list could show.
    const judgedAgain = new Set(change.workspaceIds);
    for (const workspaceId of before.workspaceIds) {
      if (!after.workspaceIds.has(workspaceId)) judgedAgain.add(workspaceId);
    }
    for (const workspaceId of after.workspaceIds) {
      if (!before.workspaceIds.has(workspaceId)) judgedAgain.add(workspaceId);
    }
    // People on the same footing are told the same thing: each distinct
    // message goes out once, to everyone it is for — the socket server
    // walks its sockets once a frame.
    const told = new Map<string, { readonly message: SyncActsMessage; readonly userIds: Set<string> }>();
    for (const userId of connected) {
      const whole = change.everyone || change.userIds.has(userId);
      if (!whole && judgedAgain.size === 0) continue;
      const only = whole ? undefined : judgedAgain;
      const message = actsChangeMessage(factOf(before, userId, only), factOf(after, userId, only));
      if (message === null) continue;
      const text = JSON.stringify(message);
      const same = told.get(text);
      if (same) same.userIds.add(userId);
      else told.set(text, { message, userIds: new Set([userId]) });
    }
    for (const { message, userIds } of told.values()) {
      send(live, message, (peer) => peer.userId !== null && userIds.has(peer.userId));
    }
  }

  function settle(): void {
    if (settleWaits) return;
    settleWaits = true;
    enqueue(async () => {
      settleWaits = false;
      const before = heard;
      if (before === null) return;
      const live = server;
      const connected = new Set<string>();
      for (const peer of live?.listConnectedPeers() ?? []) {
        if (peer.userId !== null) connected.add(peer.userId);
      }
      if (live === null || connected.size === 0) {
        heard = null;
        return;
      }
      const after = await hear();
      heard = after;
      tellWhatDiffers(live, connected, before, after);
    });
  }

  const stopListening = listenToPeerSnapshotInputs(settle);

  return {
    setWsServer(next) {
      unsubscribePeerChange?.();
      unsubscribePeerChange = null;
      server = next;
      if (next === null) return;
      unsubscribePeerChange = next.subscribePeerChange((event) => {
        if (event.kind === 'connect') tellWhole(event.peer);
      });
      // Peers already past the greeting on an attached server are told too.
      for (const peer of next.listConnectedPeers()) tellWhole(peer);
    },
    dispose() {
      disposed = true;
      stopListening();
      unsubscribePeerChange?.();
      unsubscribePeerChange = null;
      server = null;
      heard = null;
    },
  };
}
