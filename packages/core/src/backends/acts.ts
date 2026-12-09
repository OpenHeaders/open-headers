/**
 * What each backend's server last told this host the person may do
 * (`OH.backendActs`) — one entry a delivering wire, folded from the acts
 * messages that rode it.
 *
 * Durable, unlike the reach and mock-place slots beside it: an entry
 * outlives its socket and a restart, because the server's last word
 * stands while it cannot be heard. Writes are read-modify-write on a
 * shared record and serialize under one mutex, so a wire's message and
 * its WELCOME's clear land in the order they arrived.
 *
 * A write that changed something refreshes the identity mirror, so the
 * one record every reader asks follows the server's word at once (the
 * Permissions plan, section 2: one record a workspace). The refresh runs
 * after the store's lock is released — it reads the slot again under its
 * own, so the last one to run installs what is stored.
 */

import { keptActsAfter } from '../identity/acts/kept';
import { refreshIdentitySnapshotFromHostStorage } from '../identity/registry';
import type { SyncActsMessage } from '../protocol/acts';
import { hostStorage } from '../storage/host-storage';
import { OH } from '../storage/keys';
import { createMutex } from '../utils/mutex';

const withActsLock = createMutex();

/** Run one write of the slot under its lock; `write` answers whether it changed what is stored. */
async function writeThenRefresh(write: () => Promise<boolean>): Promise<void> {
  const changed = await withActsLock(write);
  if (changed) await refreshIdentitySnapshotFromHostStorage();
}

/** Fold one acts message into the backend's entry; a message that changes nothing writes nothing. */
export function applyBackendActsMessage(backendId: string, message: SyncActsMessage): Promise<void> {
  return writeThenRefresh(async () => {
    const stored = (await hostStorage.get(OH.backendActs)) ?? {};
    const kept = stored[backendId] ?? null;
    const next = keptActsAfter(kept, message);
    if (next === null || next === kept) return false;
    await hostStorage.set(OH.backendActs, { ...stored, [backendId]: next });
    return true;
  });
}

/** Drop one backend's entry — its server does not tell acts, or its record was removed. */
export function clearBackendActs(backendId: string): Promise<void> {
  return writeThenRefresh(async () => {
    const stored = (await hostStorage.get(OH.backendActs)) ?? {};
    if (!(backendId in stored)) return false;
    const { [backendId]: _removed, ...rest } = stored;
    await hostStorage.set(OH.backendActs, rest);
    return true;
  });
}
