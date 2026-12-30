/**
 * useGrpcMethodListAsk — the ask the method list makes by itself. A
 * request its server defines (no linked spec) has no methods to list
 * until the server is asked: the list, once open, asks for them — where
 * an address is written and what this device keeps did not come from
 * it. Opening the list is the person's own act on a finished address
 * and a set lock; nothing is asked while an address is typed, or for a
 * request merely opened.
 *
 * One ask by itself per address and lock: an ask that gave nothing is
 * not made again until one of the two changes — the list's own line
 * says why and asks again on a press.
 */

import { useEffect, useRef } from 'react';
import type { GrpcDefinitionState } from './useGrpcDefinition';

interface UseGrpcMethodListAskArgs {
  /** The method list is open. */
  open: boolean;
  definition: GrpcDefinitionState;
  /** The server address as the request writes it now. */
  url: string;
  /** The request's lock — an ask refused under one is another ask under the other. */
  tls: boolean;
  /** The ask of the server — null where it is not offered or cannot go now. */
  ask: (() => void) | null;
}

export function useGrpcMethodListAsk({ open, definition, url, tls, ask }: UseGrpcMethodListAskArgs): void {
  const { choice, kept, reflecting } = definition;
  // The address and lock the list last asked at by itself.
  const askedAt = useRef<string | null>(null);
  useEffect(() => {
    if (!open || ask === null || choice !== 'reflection' || reflecting) return;
    if (kept !== null && kept.url === url) return;
    const at = `${tls ? 'tls' : 'plaintext'} ${url}`;
    if (askedAt.current === at) return;
    askedAt.current = at;
    ask();
  }, [open, ask, choice, reflecting, kept, url, tls]);
}
