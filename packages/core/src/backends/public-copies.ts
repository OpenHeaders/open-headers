/**
 * Whether each backend's server serves a workspace's published copy to
 * anyone with its link (`OH.backendPublicCopies`) — one entry a backend
 * record whose handshake WELCOME said it, on or off.
 *
 * Durable, as the kept acts beside it are and unlike the reach and
 * mock-place slots: a page that reads what a server last told this host
 * reads this with it, so the word stands across a disconnect and a
 * restart. A WELCOME that does not say it drops the entry, and removing
 * the record drops it too. Writes are read-modify-write on a shared
 * record and serialize under one mutex.
 */

import { hostStorage } from '../storage/host-storage';
import { OH } from '../storage/keys';
import { createMutex } from '../utils/mutex';

/** Backend record id → what its server's last WELCOME said; no entry where it said nothing. */
export type BackendPublicCopies = Readonly<Record<string, boolean>>;

const withPublicCopiesLock = createMutex();

/** Keep what one backend's WELCOME said; `null` — it said nothing — removes its entry. */
export function setBackendServesPublicCopies(backendId: string, serves: boolean | null): Promise<void> {
  return withPublicCopiesLock(async () => {
    const stored = (await hostStorage.get(OH.backendPublicCopies)) ?? {};
    if (serves === null) {
      if (!(backendId in stored)) return;
      const { [backendId]: _removed, ...rest } = stored;
      await hostStorage.set(OH.backendPublicCopies, rest);
      return;
    }
    if (stored[backendId] === serves) return;
    await hostStorage.set(OH.backendPublicCopies, { ...stored, [backendId]: serves });
  });
}
