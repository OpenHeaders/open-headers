/**
 * The probe-gated enable, as plain functions — the moment a record earns
 * its wire (the multi-backend plan §4: nothing connects until the probe
 * passes). Two callers share it: a listed row's own Connect
 * (`use-backend-enable-switch.ts`), and a row in progress landing — a
 * new connection, or a listed one whose credential was replaced — which
 * has no React around it.
 *
 *   1. {@link probeForEnable} — a reachability + auth dial of the address
 *      with its credential. A failure aborts; nothing is committed.
 *   2. The caller commits `enabled: true`; the connection manager
 *      reconciles and dials.
 *   3. {@link waitForJoin} — until the join settled: this surface
 *      followed the adopted workspace (a first join promotes the
 *      backend's), or the wire went green, or the WELCOME was refused.
 */

import { getBackend, subscribeBackends } from '@openheaders/core/backends';
import { getHostBridge } from '@openheaders/core/bridge';
import { getOrgBackendBindings } from '@openheaders/core/identity';
import { getHostStorage, OH } from '@openheaders/core/storage';
import type { BackendConnection, BackendSyncStatusSnapshot } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { type ProbeConnectionResult, probeBackendConnection } from '../../../shared/backend';
import { getCurrentHost } from '../../../shared/host-vocabulary';

/**
 * Post-green grace before the synced race ends the wait — covers the
 * adopted workspace's mirror broadcast still crossing the bridge, so a
 * join that DOES repoint the active workspace lets the adopt settle win
 * instead of ending a frame early.
 */
const SYNCED_GRACE_MS = 300;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** The gate's dial: the address with its credential, by this host's own role. */
export function probeForEnable(target: Pick<BackendConnection, 'url' | 'authToken'>): Promise<ProbeConnectionResult> {
  const host = getCurrentHost();
  const role = host === 'desktop' ? 'desktop' : host === 'web' ? 'web' : 'extension';
  return probeBackendConnection(target.url, {
    agent: `${role}-enable-probe`,
    nodeId: `probe-${generateUid()}`,
    workspaceId: `probe-${generateUid()}`,
    role,
    // The daemon gates every HELLO on a paired token (loopback included).
    authToken: target.authToken,
  });
}

/**
 * Adoption happens on FIRST join only — a re-enable of a record whose
 * Orgs are already bound reconnects without repointing the active
 * workspace, so waiting on the adopt would just burn its settle timeout.
 */
export function isRejoin(backendId: string): boolean {
  return [...getOrgBackendBindings().values()].includes(backendId);
}

/**
 * Resolves the moment a WELCOME refusal lands for `backendId` — a fresh
 * `OH.backendOrgConflicts` row (the Org is provided elsewhere) or a
 * fresh pending `OH.backendIdentityChanges` row (a different host
 * answers at the address), either stamped at/after `sinceMs`. A refused
 * join never adopts, so without this the wait would sit out the full
 * adopt-settle timeout. Never resolves when no refusal arrives — always
 * race it against the settle, and `cancel()` in a finally.
 */
function watchJoinRefusal(backendId: string, sinceMs: number): { refused: Promise<void>; cancel: () => void } {
  let cancel = (): void => {};
  const refused = new Promise<void>((resolve) => {
    const storage = getHostStorage();
    if (!storage) return;
    const unsubscribers: Array<() => void> = [];
    const stop = (): void => {
      for (const unsubscribe of unsubscribers) unsubscribe();
    };
    const check = (): void => {
      void Promise.all([storage.get(OH.backendOrgConflicts), storage.get(OH.backendIdentityChanges)]).then(
        ([conflicts, changes]) => {
          const conflicted = (conflicts ?? []).some((c) => c.backendId === backendId && Date.parse(c.at) >= sinceMs);
          const held = (changes ?? []).some(
            (c) => c.backendId === backendId && c.resolution === 'pending' && Date.parse(c.at) >= sinceMs,
          );
          if (conflicted || held) {
            stop();
            resolve();
          }
        },
      );
    };
    unsubscribers.push(storage.subscribe(OH.backendOrgConflicts, check));
    unsubscribers.push(storage.subscribe(OH.backendIdentityChanges, check));
    cancel = stop;
    check();
  });
  return { refused, cancel };
}

/**
 * Resolves once `backendId`'s per-backend sync slot reports green — the
 * join has settled. The adopt settle only fires when the active
 * workspace CHANGES, so a join that promotes the workspace this surface
 * is already on would otherwise sit out the full settle timeout; the
 * handshake sequences the adopted workspace first in the fan-out, so by
 * the first green the promotion decision has already executed. Never
 * resolves when the wire stays un-green (or no bridge is installed) —
 * always race it against the settle, and `cancel()` in a finally.
 */
function watchBackendSynced(backendId: string): { synced: Promise<void>; cancel: () => void } {
  let cancel = (): void => {};
  const synced = new Promise<void>((resolve) => {
    const bridge = getHostBridge();
    if (!bridge) return;
    let unsubscribe: (() => void) | undefined;
    const check = (snapshot: BackendSyncStatusSnapshot): void => {
      if (snapshot[backendId]?.state !== 'green') return;
      unsubscribe?.();
      resolve();
    };
    unsubscribe = bridge.subscribe('backendSyncStatusUpdated', check);
    cancel = () => unsubscribe?.();
    void bridge
      .call('getBackendSyncStatusSnapshot')
      .catch(() => null)
      .then((resp) => {
        if (resp?.snapshot) check(resp.snapshot);
      });
  });
  return { synced, cancel };
}

export interface JoinWait {
  readonly backendId: string;
  /** When `enabled: true` was committed — a refusal stamped earlier is an old one. */
  readonly flippedAtMs: number;
  /**
   * Re-pins this surface onto the workspace a first join adopts. Null
   * where nothing follows — a rejoin, a surface that follows global
   * active.
   */
  readonly adopt: (() => Promise<void>) | null;
  /**
   * With nothing to adopt, how long the wait holds for the wire's green
   * or a refusal. Left out, such a wait ends at once.
   */
  readonly settleMs?: number;
}

/** What the wait holds for besides the wire: the adopt's own settle, or the patience it was given. */
function settleOf(wait: JoinWait): Promise<void> {
  if (wait.adopt) return wait.adopt();
  return wait.settleMs === undefined ? Promise.resolve() : sleep(wait.settleMs);
}

/**
 * Wait out the join the commit started. `refused` when the WELCOME was
 * refused (an Org provided elsewhere, a different host at the address);
 * the connection row's strip carries the reason.
 */
export async function waitForJoin(wait: JoinWait): Promise<'joined' | 'refused'> {
  const refusal = watchJoinRefusal(wait.backendId, wait.flippedAtMs);
  const joinSettled = watchBackendSynced(wait.backendId);
  let refused = false;
  try {
    await Promise.race([
      settleOf(wait),
      // A join that leaves the active workspace unchanged never fires
      // the adopt settle — end the wait on the wire's green instead.
      joinSettled.synced.then(() => sleep(SYNCED_GRACE_MS)),
      refusal.refused.then(() => {
        refused = true;
      }),
    ]);
  } finally {
    refusal.cancel();
    joinSettled.cancel();
  }
  return refused ? 'refused' : 'joined';
}

/**
 * Wait for a connected record's wire to open again after its address
 * changed. Its slot is green before the change and green after, so the
 * slot cannot tell the two apart; the stamp the connection manager
 * writes each time a wire opens can. False when no wire opened within
 * `settleMs`, or the record is gone.
 */
export function waitForRedial(backendId: string, openedBefore: string | null, settleMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const settle = (opened: boolean): void => {
      clearTimeout(timer);
      unsubscribe();
      resolve(opened);
    };
    const check = (): void => {
      const record = getBackend(backendId);
      if (record === null) settle(false);
      else if (record.lastConnectedAt !== openedBefore) settle(true);
    };
    const timer = setTimeout(() => settle(false), settleMs);
    const unsubscribe = subscribeBackends(check);
    check();
  });
}
