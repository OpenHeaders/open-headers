/**
 * Backend-connection registry — the persisted `OH.backends` list plus an
 * in-memory mirror for synchronous reads (the multi-backend plan §2/§3).
 *
 * The list holds every back-end this app instance has joined: a URL, a
 * per-backend paired token, autoConnect, and the `enabled` kill switch.
 * The local host engine (extension SW / desktop embedded oracle) is tier
 * zero — always on, never a record here.
 *
 * Mirror discipline follows the identity registry: hosts refresh from
 * `HostStorage` at boot and subscribe the persisted slot for
 * cross-context changes; connection modules and UI read synchronously
 * through {@link getBackends} / {@link getPrimaryBackend}. Subscribers
 * fire only when the installed list actually changed, so a redundant
 * refresh never tears down a healthy socket.
 *
 * Phase-1 cap: the single-connection runtime reads entry #0 as "the"
 * backend. {@link updatePrimaryBackend} is the one writer — it creates
 * the entry with defaults on first write and patches it in place after.
 * The N-socket connection plane (Phase 2) generalizes the readers; the
 * record shape doesn't change.
 */

import { pruneJoinedOrgsForBackend } from '../identity/registry';
import { WS_PORT, WS_SERVER_URL } from '../protocol';
import { hostStorage } from '../storage/host-storage';
import { OH } from '../storage/keys';
import type { BackendConnection } from '../types';
import { createMutex } from '../utils/mutex';
import { uuidv7 } from '../utils/uuidv7';
import { clearBackendActs } from './acts';
import { dismissBackendIdentityChange } from './identity-changes';
import { pruneBackendOrgConflictsForBackend } from './org-conflicts';
import { setBackendServesPublicCopies } from './public-copies';

let current: readonly BackendConnection[] = [];
const listeners = new Set<() => void>();

/**
 * Install the mirror; notify only when the list actually changed. An
 * unchanged install keeps the prior array reference so React snapshot
 * reads (`useSyncExternalStore`) stay stable, and a redundant refresh
 * never triggers a reconnect downstream.
 */
function install(next: readonly BackendConnection[]): void {
  if (JSON.stringify(next) === JSON.stringify(current)) return;
  current = next;
  for (const fn of [...listeners]) fn();
}

/** Synchronous read of the mirrored registry. Empty before first refresh. */
export function getBackends(): readonly BackendConnection[] {
  return current;
}

/** Entry #0 of the registry — "the" backend under the Phase-1 cap. */
export function getPrimaryBackend(): BackendConnection | null {
  return current[0] ?? null;
}

/** The record with `id`, or null when no such backend is registered. */
export function getBackend(id: string): BackendConnection | null {
  return current.find((b) => b.id === id) ?? null;
}

/** Subscribe to registry changes. Returned function unregisters. */
export function subscribeBackends(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Serializes every `OH.backends` read-modify-write cycle plus the
 * refresh path — the slot is a non-atomic `get`-then-`set`, and a
 * refresh interleaving a write could install a pre-write list last.
 */
const withBackendsLock = createMutex();

/**
 * Refresh the mirror from `HostStorage` — hosts call this at boot and
 * surfaces call it on mount, exactly like the identity snapshot.
 */
export function refreshBackendsFromHostStorage(): Promise<readonly BackendConnection[]> {
  return withBackendsLock(async () => {
    const stored = (await hostStorage.get(OH.backends)) ?? [];
    install(stored);
    return current;
  });
}

/**
 * Keep the mirror hot on cross-context writes (a settings-pane edit in
 * the workbench page landing in the SW, and vice versa). Returns the
 * unsubscribe function.
 */
export function watchBackendsInHostStorage(): () => void {
  return hostStorage.subscribe(OH.backends, (next) => {
    install(next ?? []);
  });
}

/** Fields a caller may patch on the primary record. */
export type BackendConnectionPatch = Partial<Omit<BackendConnection, 'id' | 'addedAt'>>;

function freshBackendConnection(): BackendConnection {
  return {
    id: uuidv7(),
    label: '',
    url: WS_SERVER_URL,
    authToken: '',
    autoConnect: true,
    enabled: false,
    addedAt: new Date().toISOString(),
    lastConnectedAt: null,
  };
}

/**
 * Patch entry #0, creating it with defaults (loopback URL, unpaired,
 * autoConnect on, disabled) when the registry is empty. The Phase-1
 * writer for every connection-shaped edit: URL, token, autoConnect, the
 * enabled kill switch, and the `lastConnectedAt` stamp.
 */
export function updatePrimaryBackend(patch: BackendConnectionPatch): Promise<BackendConnection> {
  return withBackendsLock(async () => {
    const stored = (await hostStorage.get(OH.backends)) ?? [];
    const base = stored[0] ?? freshBackendConnection();
    const next: BackendConnection = { ...base, ...patch };
    const list = [next, ...stored.slice(1)];
    await hostStorage.set(OH.backends, list);
    install(list);
    return next;
  });
}

/** Caller-suppliable fields of a new record; everything else is minted. */
export type CreateBackendInput = Partial<Pick<BackendConnection, 'label' | 'url' | 'authToken' | 'autoConnect'>>;

/**
 * Append a new backend record. Born DISABLED regardless of input — a
 * record only earns its wire through the explicit probe-gated enable
 * (the multi-backend plan §4: nothing connects until the probe passes).
 * Unspecified fields take the same defaults as the cap-1 first write.
 */
export function createBackend(input: CreateBackendInput = {}): Promise<BackendConnection> {
  return withBackendsLock(async () => {
    const stored = (await hostStorage.get(OH.backends)) ?? [];
    const next: BackendConnection = { ...freshBackendConnection(), ...input, enabled: false };
    const list = [...stored, next];
    await hostStorage.set(OH.backends, list);
    install(list);
    return next;
  });
}

/**
 * Delete the record with `id` and prune its `OH.joinedOrgs` rows — the
 * deliberate unbind (fold-by-presence drops the Orgs the moment the
 * record is gone; the prune keeps the persisted rows from lingering as
 * tolerated orphans). Returns false when no such record existed. Each
 * store runs under its own lock; the prune follows the removal so a
 * concurrent refresh never re-folds the pruned rows.
 */
export async function removeBackend(id: string): Promise<boolean> {
  const removed = await withBackendsLock(async () => {
    const stored = (await hostStorage.get(OH.backends)) ?? [];
    const list = stored.filter((b) => b.id !== id);
    if (list.length === stored.length) return false;
    await hostStorage.set(OH.backends, list);
    install(list);
    return true;
  });
  if (!removed) return false;
  await pruneJoinedOrgsForBackend(id);
  await pruneBackendOrgConflictsForBackend(id);
  await dismissBackendIdentityChange(id);
  await clearBackendActs(id);
  await setBackendServesPublicCopies(id, null);
  return true;
}

/**
 * Patch the record with `id` in place (id/addedAt preserved). Unlike
 * {@link updatePrimaryBackend} this never creates — a patch for a
 * record that no longer exists returns null (it raced a remove). The
 * connection manager's bookkeeping writer (`lastConnectedAt` stamps on
 * every wire, not just entry #0).
 */
export function updateBackend(id: string, patch: BackendConnectionPatch): Promise<BackendConnection | null> {
  return withBackendsLock(async () => {
    const stored = (await hostStorage.get(OH.backends)) ?? [];
    const base = stored.find((b) => b.id === id);
    if (!base) return null;
    const next: BackendConnection = { ...base, ...patch, id: base.id, addedAt: base.addedAt };
    const list = stored.map((b) => (b.id === id ? next : b));
    await hostStorage.set(OH.backends, list);
    install(list);
    return next;
  });
}

/** Drop the in-memory mirror. Test-only. */
export function __clearBackendsForTests(): void {
  current = [];
  listeners.clear();
}

/**
 * Is this WebSocket URL reachable over the loopback interface — i.e. a
 * back-end on this same machine? Drives loopback-only affordances (the
 * active-workspace mirroring gate): a loopback desktop's active-workspace
 * changes mirror down to the joined browser, a LAN/WAN peer's never do.
 */
export function isLoopbackBackendUrl(raw: string): boolean {
  if (!raw) return false;
  try {
    const host = new URL(raw).hostname.toLowerCase().replace(/^\[|\]$/g, '');
    return host === 'localhost' || host === '::1' || /^127\./.test(host);
  } catch {
    return false;
  }
}

/**
 * Is this the desktop app's own WebSocket URL — loopback on the port the
 * desktop app binds (`WS_PORT`; the Backup and Sync UX plan D3)? A
 * loopback address on any other port is a standalone daemon on this
 * machine, a server in its own right. A desktop app rebound to another
 * port reads as that too — the rule knows the default bind alone.
 */
export function isDesktopAppBackendUrl(raw: string): boolean {
  if (!isLoopbackBackendUrl(raw)) return false;
  return new URL(raw).port === String(WS_PORT);
}
