/**
 * What each connected backend said of its one address for mocks
 * (`OH.backendMockAddresses`) — one entry a backend record whose
 * handshake WELCOME said it: the address a caller writes, or `null`
 * where the backend runs mocks and none is stated for them, so it takes
 * no mock. No entry where the WELCOME said nothing.
 *
 * Live connection state, kept as the mock-place slot beside it is: a
 * wire's entry clears on its disconnect and the extension SW resets the
 * whole slot at init. Writes are read-modify-write on a shared record
 * and serialize under one mutex.
 */

import { hostStorage } from '../storage/host-storage';
import { OH } from '../storage/keys';
import { createMutex } from '../utils/mutex';
import { backendRunsMocks } from './mock-places';

/** Backend record id → the address its open wire stated for its mocks, `null` where it stated none. */
export type BackendMockAddresses = Readonly<Record<string, string | null>>;

const withMockAddressesLock = createMutex();

/** Keep what one backend's WELCOME said of its address; `null` — it said nothing — removes its entry. */
export function setBackendMocksAddress(backendId: string, said: { address: string | null } | null): Promise<void> {
  return withMockAddressesLock(async () => {
    const stored = (await hostStorage.get(OH.backendMockAddresses)) ?? {};
    if (said === null) {
      if (!(backendId in stored)) return;
      const { [backendId]: _removed, ...rest } = stored;
      await hostStorage.set(OH.backendMockAddresses, rest);
      return;
    }
    if (backendId in stored && stored[backendId] === said.address) return;
    await hostStorage.set(OH.backendMockAddresses, { ...stored, [backendId]: said.address });
  });
}

/**
 * Whether a backend takes a mock handed to it over its open wire: it
 * said it runs mocks, or it stated the address it answers them at.
 */
export async function backendTakesMocks(backendId: string): Promise<boolean> {
  if (await backendRunsMocks(backendId)) return true;
  return typeof (await hostStorage.get(OH.backendMockAddresses))?.[backendId] === 'string';
}

/** Drop every entry — the extension SW calls this at init. */
export function resetBackendMockAddresses(): Promise<void> {
  return withMockAddressesLock(async () => {
    await hostStorage.set(OH.backendMockAddresses, {});
  });
}
