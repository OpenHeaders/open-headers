/**
 * Admin-visibility probe — asks the daemon whether the calling subject
 * may administer it (`oh.daemon.admin.status`). Drives WHETHER admin
 * affordances render; it never authorizes anything — the server gates
 * every admin call per frame regardless of what this store reads.
 *
 * Resolution by host: the desktop renderer reaches its own spine over
 * IPC (the operator — always admin); the web tab forwards the probe up
 * the wire and reads its peer's `daemon.admin` resolution. Whether
 * there is a plane to ask at all is the host's `serverAdmin`
 * capability: a host that registers none (the extension) settles
 * `denied` here without a dial — the channel would land nowhere.
 *
 * ONE probe per session, shared: the answer lives in a module store so
 * synchronous readers (`offeredToolWindowIds` offering the
 * Administration dock window) and React surfaces (the hook) see the same
 * fact, and a late answer — the web tab's probe lands only after the
 * wire handshake — notifies every subscriber so the dock draws the
 * window where the layout holds it.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { hasCapability } from '@openheaders/core/capabilities';
import { useSyncExternalStore } from 'react';

export type ServerAdminStatus = 'unknown' | 'admin' | 'denied';

/** Who the probe says the caller is — the served tab's signed-in user. */
export interface ServerAdminIdentity {
  readonly displayName: string;
  readonly email: string | null;
}

let status: ServerAdminStatus = 'unknown';
let identity: ServerAdminIdentity | null = null;
/** A real server answer landed — the fact is settled for this session. */
let definitive = false;
let inFlight = false;
/** A reprobe asked while a (likely stale) probe was still in flight —
 *  honored the moment that attempt settles without an answer. */
let reprobeQueued = false;
let lastAttemptAt = 0;
const listeners = new Set<() => void>();

/** Floor between re-probes after a transport rejection — the web tab's
 *  probe can fire before the wire handshake, and the next render
 *  retries it once the cooldown passes. */
const RETRY_COOLDOWN_MS = 2_000;

function notify(): void {
  for (const listener of listeners) listener();
}

function setStatus(next: ServerAdminStatus): void {
  if (status === next) return;
  status = next;
  notify();
}

/**
 * Fire the probe. A response (either way) settles the store for the
 * session; a REJECTION — wire not yet joined, or a host with no daemon
 * surface — reads as `denied` for honesty but stays transient: any
 * later read past the cooldown asks again, so the answer arriving
 * after the handshake still reconciles the admin affordances in.
 */
function ensureProbe(): void {
  if (definitive || inFlight) return;
  // No server-admin plane on this host: the verdict is denied by
  // construction and final. Settled synchronously, so the read that
  // triggered it already returns the fact — no notify, which would
  // re-enter React from inside a snapshot read.
  if (!hasCapability('serverAdmin')) {
    definitive = true;
    status = 'denied';
    identity = null;
    return;
  }
  const now = Date.now();
  if (now - lastAttemptAt < RETRY_COOLDOWN_MS) return;
  lastAttemptAt = now;
  inFlight = true;
  void hostBridge
    .call('oh.daemon.admin.status')
    .then((resp) => {
      // Settling is itself a state change even when the value stands
      // (transient denied → settled denied): the web mount decision
      // waits on `settled` before choosing a surface, so notify
      // unconditionally.
      definitive = true;
      status = resp.admin ? 'admin' : 'denied';
      identity = resp.user ?? null;
      notify();
    })
    .catch(() => setStatus('denied'))
    .finally(() => {
      inFlight = false;
      // A queued reprobe means a readiness signal arrived while this
      // attempt was stuck (a probe that raced the wire handshake waits
      // out its full response timeout) — re-ask immediately instead of
      // leaving the transient denied to stand with nothing to retry it.
      if (!definitive && reprobeQueued) {
        reprobeQueued = false;
        lastAttemptAt = 0;
        ensureProbe();
      }
    });
}

/** Synchronous read for non-React seams (the tool-window registry). */
export function getServerAdminStatus(): ServerAdminStatus {
  ensureProbe();
  return status;
}

/** True once a real server answer landed — `denied` before this point
 *  is a transient transport rejection, not a verdict. */
export function getServerAdminStatusSettled(): boolean {
  return definitive;
}

/** The caller's identity from the settled probe; null before it lands or when the server names none. */
export function getServerAdminIdentity(): ServerAdminIdentity | null {
  ensureProbe();
  return identity;
}

/**
 * Re-ask NOW, skipping the retry cooldown. For hosts that observe a
 * transport-level readiness signal — the web tab's wire handshake
 * completing — where the pre-join probe's rejection is known stale.
 * A settled answer stays settled; this never re-opens it.
 */
export function reprobeServerAdminStatus(): void {
  if (definitive) return;
  if (inFlight) {
    reprobeQueued = true;
    return;
  }
  lastAttemptAt = 0;
  ensureProbe();
}

export function subscribeServerAdminStatus(listener: () => void): () => void {
  ensureProbe();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Test seam — resets the store so each rig starts unprobed. */
export function __resetServerAdminStatusForTests(): void {
  status = 'unknown';
  identity = null;
  definitive = false;
  inFlight = false;
  reprobeQueued = false;
  lastAttemptAt = 0;
  listeners.clear();
}

export function useServerAdminStatus(): ServerAdminStatus {
  return useSyncExternalStore(subscribeServerAdminStatus, getServerAdminStatus, getServerAdminStatus);
}

export function useServerAdminIdentity(): ServerAdminIdentity | null {
  return useSyncExternalStore(subscribeServerAdminStatus, getServerAdminIdentity, getServerAdminIdentity);
}

export function useServerAdminStatusSettled(): boolean {
  return useSyncExternalStore(subscribeServerAdminStatus, getServerAdminStatusSettled, getServerAdminStatusSettled);
}
