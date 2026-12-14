/**
 * useBackendPublicCopies — whether each backend's server serves a
 * published copy to anyone with its link, live
 * (`OH.backendPublicCopies`): one entry a backend record whose handshake
 * WELCOME said it, on or off, kept across a disconnect as the said acts
 * are. A backend that said nothing holds no entry. Same host-storage
 * subscription shape as {@link useBackendReach}.
 */

import type { BackendPublicCopies } from '@openheaders/core/backends';
import { getHostStorage, OH } from '@openheaders/core/storage';
import { useEffect, useState } from 'react';

const EMPTY: BackendPublicCopies = {};

export function useBackendPublicCopies(): BackendPublicCopies {
  const [kept, setKept] = useState<BackendPublicCopies>(EMPTY);

  useEffect(() => {
    const storage = getHostStorage();
    if (!storage) return;
    let cancelled = false;
    const hydrate = (): void => {
      void storage.get(OH.backendPublicCopies).then((value) => {
        if (!cancelled) setKept(value ?? EMPTY);
      });
    };
    hydrate();
    const unsubscribe = storage.subscribe(OH.backendPublicCopies, hydrate);
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  return kept;
}
