/**
 * What this host holds open under an act — a socket it dialed for a
 * peer, a send still running. The gate asks the act when the thing
 * opens (`peer-act-gate.ts`); this module goes on asking for as long as
 * it stays open. It listens to everything a peer's snapshot is built
 * from and, when one of those may read differently, judges again each
 * person and workspace it holds something for, and ends what is
 * refused: what a host holds open for a person lives no longer than the
 * act it was opened under.
 *
 * The ask and the hold are one door. The listening starts before the
 * gate reads, so a change that lands between the gate's answer and the
 * hold is judged too. A refusal that ends something writes the gate's
 * own row and says the gate's own sentence; an ask that passes writes
 * none. Holding nothing, it reads nothing.
 */

import { listenToPeerSnapshotInputs } from '@openheaders/core/identity';
import { hostLogger as logger } from '@openheaders/core/logger';
import type { WsPeerRpcContext } from '../host-runtime/ws-server';
import { assertPeerAct, auditPeerAct, judgePeerAct, type PeerActGate, peerActRefusal } from './peer-act-gate';

const SCOPE = 'held-under-act';

/** An act granted for something about to open. */
export interface GrantedAct {
  /**
   * Keep `end` for as long as the thing stays open: it is called with
   * the refusal's sentence once the act is taken back. Returns the
   * release, called when the thing ends by itself.
   */
  hold(end: (refusal: string) => void): () => void;
}

export interface HeldUnderAct {
  /** Ask `gate` as the peer's user, audited; a refusal throws, as the gate's does. */
  ask(peer: WsPeerRpcContext, gate: PeerActGate, workspaceId: string): Promise<GrantedAct>;
  dispose(): void;
}

interface Held {
  readonly userId: string;
  readonly workspaceId: string;
  readonly gate: PeerActGate;
  readonly end: (refusal: string) => void;
}

export function createHeldUnderAct(): HeldUnderAct {
  const held = new Set<Held>();
  let stopListening: (() => void) | null = null;
  let changes = 0;
  let tail: Promise<void> = Promise.resolve();
  let judgingWaits = false;
  let disposed = false;

  /** One ask a person, workspace and act, however much is held under it. */
  async function judgeAgain(): Promise<void> {
    const asks = new Map<string, Held[]>();
    for (const entry of held) {
      const key = JSON.stringify([entry.userId, entry.workspaceId, entry.gate.act]);
      const same = asks.get(key);
      if (same) same.push(entry);
      else asks.set(key, [entry]);
    }
    for (const entries of asks.values()) {
      const { userId, workspaceId, gate } = entries[0];
      const decision = await judgePeerAct(userId, gate, workspaceId);
      if (decision.allow) continue;
      const stillOpen = entries.filter((entry) => held.delete(entry));
      if (stillOpen.length === 0) continue;
      auditPeerAct(userId, gate, workspaceId, decision);
      const refusal = peerActRefusal(gate, workspaceId, decision);
      for (const entry of stillOpen) entry.end(refusal);
    }
  }

  /** Notices that arrive while a judging waits fold into it. */
  function judgeSoon(): void {
    if (judgingWaits) return;
    judgingWaits = true;
    tail = tail.then(async () => {
      judgingWaits = false;
      if (disposed || held.size === 0) return;
      try {
        await judgeAgain();
      } catch (err) {
        logger.warn(SCOPE, 'judging again failed; what is open is asked again at the next change', err);
      }
    });
  }

  function heard(): void {
    changes++;
    if (held.size > 0) judgeSoon();
  }

  return {
    async ask(peer, gate, workspaceId) {
      stopListening ??= listenToPeerSnapshotInputs(heard);
      const asked = changes;
      await assertPeerAct(peer, gate, workspaceId);
      const { userId } = peer;
      return {
        hold(end) {
          const entry: Held = { userId, workspaceId, gate, end };
          held.add(entry);
          if (changes !== asked) judgeSoon();
          return () => {
            held.delete(entry);
          };
        },
      };
    },
    dispose() {
      disposed = true;
      stopListening?.();
      stopListening = null;
      held.clear();
    },
  };
}
