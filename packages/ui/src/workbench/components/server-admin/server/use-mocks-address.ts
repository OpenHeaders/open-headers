/**
 * The address this server's mocks answer under (`oh.daemon.mocks.list`)
 * — the one its config states, the one a server that answers this
 * computer alone works out, or none. It is the administrator's to state
 * in the server's config, so the page only reads it: once, when it
 * opens. Null until the server answered, and where it did not.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { useEffect, useState } from 'react';

export interface MocksAddress {
  /** Null where the server has none, and so takes no mock. */
  readonly address: string | null;
  /** Whether the server's config states it. */
  readonly stated: boolean;
}

export function useMocksAddress(): MocksAddress | null {
  const [said, setSaid] = useState<MocksAddress | null>(null);

  useEffect(() => {
    let cancelled = false;
    void hostBridge
      .call('oh.daemon.mocks.list')
      .then(({ address, stated }) => {
        if (!cancelled) setSaid({ address, stated });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return said;
}
