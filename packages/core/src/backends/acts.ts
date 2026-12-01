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
 */

import { keptActsAfter } from '../identity/acts/kept';
import type { SyncActsMessage } from '../protocol/acts';
import { hostStorage } from '../storage/host-storage';
import { OH } from '../storage/keys';
import { createMutex } from '../utils/mutex';

const withActsLock = createMutex();

/** Fold one acts message into the backend's entry; a message that changes nothing writes nothing. */
export function applyBackendActsMessage(backendId: string, message: SyncActsMessage): Promise<void> {
  return withActsLock(async () => {
    const stored = (await hostStorage.get(OH.backendActs)) ?? {};
    const kept = stored[backendId] ?? null;
    const next = keptActsAfter(kept, message);
    if (next === null || next === kept) return;
    await hostStorage.set(OH.backendActs, { ...stored, [backendId]: next });
  });
}

/** Drop one backend's entry — its server does not tell acts, or its record was removed. */
export function clearBackendActs(backendId: string): Promise<void> {
  return withActsLock(async () => {
    const stored = (await hostStorage.get(OH.backendActs)) ?? {};
    if (!(backendId in stored)) return;
    const { [backendId]: _removed, ...rest } = stored;
    await hostStorage.set(OH.backendActs, rest);
  });
}
