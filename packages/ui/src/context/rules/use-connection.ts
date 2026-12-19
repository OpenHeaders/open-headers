/**
 * useConnection — whether the desktop app is connected, as every
 * surface's `RuleProvider` reports it.
 *
 * The host broadcasts each change. A system surface also learns it from
 * every answer to its own ask (`use-active-rules.ts`) and notes it here.
 * A workbench surface asks the host for nothing else on a timer, so it
 * asks for the connection itself: at its mount and every few seconds.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { useCallback, useEffect, useState } from 'react';

const ASK_AGAIN_MS = 5000;

export interface Connection {
  isConnected: boolean;
  /** Take the connection an answer of the host carried. */
  noteConnected: (connected: boolean) => void;
  /** Ask the host for the connection now. */
  readConnection: () => void;
}

/** `asks`: whether this surface asks the host for the connection itself. */
export function useConnection(asks: boolean): Connection {
  const [isConnected, setIsConnected] = useState(false);

  const readConnection = useCallback(() => {
    hostBridge
      .call('popupOpen')
      .then((resp) => setIsConnected(resp.connected ?? false))
      .catch(() => setIsConnected(false));
  }, []);

  useEffect(
    () => hostBridge.subscribe('connectionStatus', (payload) => setIsConnected(payload.connected ?? false)),
    [],
  );

  useEffect(() => {
    if (!asks) return;
    readConnection();
    const asking = setInterval(readConnection, ASK_AGAIN_MS);
    return () => clearInterval(asking);
  }, [asks, readConnection]);

  return { isConnected, noteConnected: setIsConnected, readConnection };
}
