/**
 * useBackendMockAddresses — what each connected backend said of its one
 * address for mocks, live (`OH.backendMockAddresses`): the address, or
 * `null` where it runs mocks and states none; dropped when that wire
 * closes and at SW init. The execution-place reader offers a server for
 * a mock where its entry holds an address, and says why not where it
 * holds none.
 *
 * `enabled` false reads nothing and answers empty, as
 * {@link useBackendMockPlaces} beside it does.
 */

import type { BackendMockAddresses } from '@openheaders/core/backends';
import { getHostStorage, OH } from '@openheaders/core/storage';
import { useEffect, useState } from 'react';

const EMPTY: BackendMockAddresses = {};

function toAddresses(stored: Record<string, string | null> | undefined): BackendMockAddresses {
  return stored !== undefined && Object.keys(stored).length > 0 ? stored : EMPTY;
}

export function useBackendMockAddresses(enabled: boolean): BackendMockAddresses {
  const [addresses, setAddresses] = useState<BackendMockAddresses>(EMPTY);

  useEffect(() => {
    if (!enabled) return;
    const storage = getHostStorage();
    if (!storage) return;
    let cancelled = false;
    const hydrate = (): void => {
      void storage.get(OH.backendMockAddresses).then((value) => {
        if (!cancelled) setAddresses(toAddresses(value));
      });
    };
    hydrate();
    const unsubscribe = storage.subscribe(OH.backendMockAddresses, hydrate);
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [enabled]);

  return addresses;
}
