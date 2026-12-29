/**
 * useGrpcKeptDefinition — what this device keeps of one gRPC request's
 * server: the reflected definition's local-plane entry, read once per
 * request and followed while mounted, so an ask made from the request's
 * editor reaches every other reader of the same request on the page.
 */

import { useEffect, useState } from 'react';
import {
  type GrpcDefinitionCacheEntry,
  readGrpcDefinitionCache,
  subscribeGrpcDefinitionCache,
} from './grpc-definition-cache';

export function useGrpcKeptDefinition(
  workspaceId: string | null,
  requestUid: string | null,
): GrpcDefinitionCacheEntry | null {
  const [kept, setKept] = useState<GrpcDefinitionCacheEntry | null>(null);
  useEffect(() => {
    setKept(null);
    if (workspaceId === null || requestUid === null) return;
    let alive = true;
    // An answer written while the read is out is the newer one — it stands.
    let heard = false;
    const unsubscribe = subscribeGrpcDefinitionCache(workspaceId, requestUid, (entry) => {
      heard = true;
      setKept(entry);
    });
    void readGrpcDefinitionCache(workspaceId, requestUid).then((entry) => {
      if (alive && !heard) setKept(entry);
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [workspaceId, requestUid]);
  return kept;
}
