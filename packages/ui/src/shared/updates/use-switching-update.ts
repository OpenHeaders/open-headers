/**
 * The offered update that switches this install to the Windows package
 * when the person restarts into it — a classic Windows install's alone.
 *
 * Read over the `packageSwitch` capability and followed on its broadcast.
 * A host without the capability asks nothing and answers null, so every
 * update surface that reads this stays as it is there.
 */

import { getHostBridge } from '@openheaders/core/bridge';
import { getCapability } from '@openheaders/core/capabilities';
import { useEffect, useState } from 'react';

/** The version of the update that switches this install; null while none does. */
export function useSwitchingUpdateVersion(): string | null {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    const packageSwitch = getCapability('packageSwitch')?.();
    if (!packageSwitch) return;
    let cancelled = false;
    packageSwitch.updateOffer().then(
      (offer) => {
        if (!cancelled) setVersion(offer.version);
      },
      () => {
        // The host did not answer: no update is said to switch.
      },
    );
    const unsubscribe = getHostBridge()?.subscribe('packageSwitchUpdateOffer', (offer) => setVersion(offer.version));
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  return version;
}
