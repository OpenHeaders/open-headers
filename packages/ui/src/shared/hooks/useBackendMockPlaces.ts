/**
 * useBackendMockPlaces — the connected backends that run mocks, live
 * (`OH.backendMockPlaces`): one entry a backend record whose handshake
 * WELCOME said so, dropped when that wire closes and at SW init. The
 * execution-place reader offers a place for a mock only where the
 * place's entry stands.
 *
 * `enabled` false reads nothing and answers empty: a surface whose
 * Start honours no place has no use for another backend's word, so it
 * runs no read and holds no subscription. Same host-storage
 * subscription shape as {@link useBackendReach}.
 */

import { getHostStorage, OH } from '@openheaders/core/storage';
import { useEffect, useState } from 'react';

/** Backend record ids whose open wire said the backend runs mocks. */
export type BackendMockPlaces = Readonly<Record<string, true>>;

const EMPTY: BackendMockPlaces = {};

function toPlaces(stored: Record<string, true> | undefined): BackendMockPlaces {
  return stored !== undefined && Object.keys(stored).length > 0 ? stored : EMPTY;
}

export function useBackendMockPlaces(enabled: boolean): BackendMockPlaces {
  const [places, setPlaces] = useState<BackendMockPlaces>(EMPTY);

  useEffect(() => {
    if (!enabled) return;
    const storage = getHostStorage();
    if (!storage) return;
    let cancelled = false;
    const hydrate = (): void => {
      void storage.get(OH.backendMockPlaces).then((value) => {
        if (!cancelled) setPlaces(toPlaces(value));
      });
    };
    hydrate();
    const unsubscribe = storage.subscribe(OH.backendMockPlaces, hydrate);
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [enabled]);

  return places;
}
