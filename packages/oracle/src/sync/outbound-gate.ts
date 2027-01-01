/**
 * Outbound transport gate — the single authority deciding whether a
 * locally-committed envelope may cross the wire toward the backend.
 *
 * Sender-side sibling of `mutation-stream-bridge` (which owns the
 * receiver-side org filter). Every outbound path funnels through
 * {@link evaluateOutboundEnvelope} — the live forwarder, the reconnect
 * pending-out flush, and (Phase U6.3+) the handshake state-vector fold —
 * so the three eligibility layers live in exactly one place:
 *
 *   1. **Echo guard (C11)** — host-coupled: pairs with the host's
 *      inbound-receiver seen-set, so the predicate is injected by host
 *      boot ({@link setOutboundEchoGuard}). An envelope this host just
 *      received from the backend must not bounce straight back.
 *   2. **Tenancy (Phase U6.2)** — only envelopes stamped with a
 *      *consumed* Org go up (`consumedOrgIds` — a joined backend's Org,
 *      never the identity's own home Org). A consume-only join never
 *      pushes the joiner's own data to the backend; the receiver-side
 *      filter on the backend stays as the security backstop.
 *   3. **Authorization** — the host's own person must hold what the
 *      write asks, by the mapping the door asks: that person is who the
 *      backend sees sending. A write the host made on its own is asked
 *      here for the first time; a person's write was judged where it was
 *      applied and is asked again, since it may have waited in the queue
 *      while a role was taken. No audit row: a write held home is no
 *      decision about a person — the door's row is. A refusal on one act
 *      names it, for whoever then keeps the person's work.
 *
 * Ahead of those three are a **host-local floor** — per-surface UI state
 * (the dock layout singleton) never crosses any wire, either direction
 * (`isHostLocalMutation`; the inbound bridge holds the mirror drop) —
 * an **authorship floor** — a record the server writes by itself (the
 * people record) never goes from a host toward a backend
 * (`isServerAloneKind`; a hub's bridge holds the mirror drop) —
 * and a **reach floor (WS-B B1)**: a same-device-only
 * mutation (a vault root secret) must never cross the wire to an
 * off-device backend. This is the client→backend mirror of the host-side
 * `loopbackOnly` broadcast + `withholdSameDeviceOnly` catch-up gates (which cover
 * only the backend→peer direction). The "is the backend off-device?"
 * predicate is host-injected ({@link setOutboundReachGuard}) because the
 * loopback classification lives in the host.
 *
 * The layers run cheapest-first (reach + echo need no snapshot; tenancy
 * and authz share one), and a drop short-circuits.
 */

import {
  type ActAsked,
  actsOfBatch,
  consumedOrgIds,
  getIdentitySnapshot,
  isServerAloneKind,
  judgeBatchByItsWrites,
  type PriorOfWrite,
} from '@openheaders/core/identity';
import { isHostLocalMutation, isSameDeviceOnlyMutation, type MutationEnvelope } from '@openheaders/core/sync';

/** Which layer withheld the envelope — drives caller logging + queue handling. */
export type OutboundDropLayer = 'local' | 'server-alone' | 'reach' | 'echo' | 'tenancy' | 'authz';

export type OutboundVerdict =
  | { readonly allow: true }
  | {
      readonly allow: false;
      readonly layer: OutboundDropLayer;
      readonly reason?: string;
      /** The act not held, with the workspace it was judged on; only where the authorization layer refused on one. */
      readonly refused?: ActAsked;
    };

/**
 * Predicate identifying an envelope this host received from the backend
 * (so re-sending it would echo). Host-coupled because it reads the
 * host's own inbound-receiver seen-set; the extension SW wires its
 * receiver's `hasRecentlyApplied` here at boot. Defaults to "never an
 * echo" so an unwired gate (cold boot, test harness) doesn't withhold
 * everything.
 */
let isWireEcho: (mutationId: string) => boolean = () => false;

/** Install the echo predicate. Called once by host boot wiring. */
export function setOutboundEchoGuard(predicate: (mutationId: string) => boolean): void {
  isWireEcho = predicate;
}

/**
 * Predicate: is the backend the envelope's `orgId` routes to off-device
 * (non-loopback)? Host-coupled — the extension SW wires the Org-binding
 * lookup (envelope Org → `OH.backends` record → loopback URL test). A
 * same-device-only mutation (vault root secret) must never cross to an
 * off-device backend; it may cross a loopback socket to the same device
 * (sanctioned by plan §B.2 — the same allowance the host-side gate makes
 * for a loopback peer). Per-Org because the multi-backend connection
 * plane routes each envelope by its Org binding — one backend being
 * off-device says nothing about another. Defaults to "same-device" so an
 * unwired host / test harness never withholds — the reach drop engages
 * only once a host opts in by declaring its backends can be off-device.
 */
let isBackendOffDevice: (orgId: string) => boolean = () => false;

/** Install the backend-reach predicate. Called once by host boot wiring. */
export function setOutboundReachGuard(predicate: (orgId: string) => boolean): void {
  isBackendOffDevice = predicate;
}

/**
 * What the host holds before a write that has already landed: the set
 * member the write names is held as the write put it, so an add is
 * judged as a change to what is there.
 */
function priorOfLanded({ body }: MutationEnvelope): PriorOfWrite {
  return { setMember: () => (body.kind === 'addToSet' ? body.item : undefined) };
}

/**
 * Decide whether `envelope` may be sent to the backend. Pure of
 * transport and of side effects — the caller sends, enqueues, or
 * ack-drops based on the verdict.
 */
export function evaluateOutboundEnvelope(envelope: MutationEnvelope): OutboundVerdict {
  // Host-local floor: per-surface UI state (the dock layout singleton)
  // never crosses any wire — an ownership boundary, not a reach one, so
  // it needs no host predicate and runs before everything.
  if (isHostLocalMutation(envelope)) {
    return { allow: false, layer: 'local', reason: `${envelope.body.type} is host-local` };
  }

  // Authorship floor: a record the server writes by itself never goes
  // from a host toward a backend, whoever the person is.
  if (isServerAloneKind(envelope.body.type)) {
    return { allow: false, layer: 'server-alone', reason: `${envelope.body.type} is the server's alone to write` };
  }

  // Reach floor (WS-B B1): a same-device-only mutation (vault root secret)
  // must not cross the wire to an off-device backend — the client→backend
  // mirror of the host-side loopbackOnly broadcast + withholdSameDeviceOnly catch-up
  // gates. Cheapest + strongest (entity-type + a host predicate, no
  // snapshot), so it runs first.
  if (isSameDeviceOnlyMutation(envelope) && isBackendOffDevice(envelope.orgId)) {
    return { allow: false, layer: 'reach', reason: `${envelope.body.type} is same-device-only` };
  }

  if (isWireEcho(envelope.mutationId)) {
    return { allow: false, layer: 'echo' };
  }

  const snapshot = getIdentitySnapshot();
  if (!consumedOrgIds(snapshot).has(envelope.orgId)) {
    return { allow: false, layer: 'tenancy', reason: `orgId ${envelope.orgId} is not a consumed Org` };
  }

  const { decision, refused } = judgeBatchByItsWrites(snapshot, actsOfBatch([envelope], priorOfLanded(envelope)));
  if (!decision.allow) {
    return { allow: false, layer: 'authz', reason: decision.reason, ...(refused === undefined ? {} : { refused }) };
  }

  return { allow: true };
}

/** Test-only — restore the default (no-op) echo + reach guards between cases. */
export function __resetOutboundGateForTests(): void {
  isWireEcho = () => false;
  isBackendOffDevice = () => false;
}
