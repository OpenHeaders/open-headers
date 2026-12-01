/**
 * The connected backends that run mocks (`OH.backendMockPlaces`) — one
 * entry a backend record whose handshake WELCOME said so.
 *
 * Live connection state, kept as the reach slot beside it is: a wire's
 * entry clears on its disconnect and the extension SW resets the whole
 * slot at init, so an entry never outlives its socket. Writes are
 * read-modify-write on a shared record and serialize under one mutex.
 */

import { hostStorage } from '../storage/host-storage';
import { OH } from '../storage/keys';
import { createMutex } from '../utils/mutex';

/** Backend record ids whose open wire said the backend runs mocks. */
export type BackendMockPlaces = Readonly<Record<string, true>>;

const withMockPlacesLock = createMutex();

/** Record whether one backend runs mocks; `false` removes its entry. */
export function setBackendRunsMocks(backendId: string, runs: boolean): Promise<void> {
  return withMockPlacesLock(async () => {
    const stored = (await hostStorage.get(OH.backendMockPlaces)) ?? {};
    if (runs) {
      if (stored[backendId] === true) return;
      await hostStorage.set(OH.backendMockPlaces, { ...stored, [backendId]: true });
      return;
    }
    if (!(backendId in stored)) return;
    const { [backendId]: _removed, ...rest } = stored;
    await hostStorage.set(OH.backendMockPlaces, rest);
  });
}

/** Whether a backend's WELCOME on its open wire said it runs mocks. */
export async function backendRunsMocks(backendId: string): Promise<boolean> {
  return (await hostStorage.get(OH.backendMockPlaces))?.[backendId] === true;
}

/** Drop every entry — the extension SW calls this at init. */
export function resetBackendMockPlaces(): Promise<void> {
  return withMockPlacesLock(async () => {
    await hostStorage.set(OH.backendMockPlaces, {});
  });
}
