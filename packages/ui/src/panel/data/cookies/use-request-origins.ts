/**
 * The origins a request list reached, for the Storage window's cookie
 * hosts. The list changes with every request that streams in; the
 * origins it reached change rarely, and the array handed out keeps its
 * identity until they do — nothing downstream re-derives per request.
 */

import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import { useMemo, useRef } from 'react';
import { requestChainUrls, requestOrigins } from './cookie-hosts';

interface RequestRow {
  lifecycle: Pick<RequestLifecycle, 'url' | 'redirectHops'>;
}

function* lifecyclesOf(rows: readonly RequestRow[]): Generator<RequestRow['lifecycle']> {
  for (const row of rows) yield row.lifecycle;
}

export function useRequestOrigins(rows: readonly RequestRow[]): readonly string[] {
  const heldRef = useRef<readonly string[]>([]);
  return useMemo(() => {
    const next = requestOrigins(requestChainUrls(lifecyclesOf(rows)));
    const held = heldRef.current;
    if (held.length === next.length && next.every((origin, i) => origin === held[i])) return held;
    heldRef.current = next;
    return next;
  }, [rows]);
}
