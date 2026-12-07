import { type ArrivalTrustRecord, readArrivalTrustRecord, WORKSPACE_HELD } from '@openheaders/core/arrival-trust';
import { hostLogger as logger } from '@openheaders/core/logger';
import { hostStorage, wsKeys } from '@openheaders/core/storage';
import { useEffect, useState } from 'react';

const SCOPE = 'useArrivalTrust';

interface KnownRecord {
  workspaceId: string;
  record: ArrivalTrustRecord;
}

/**
 * What this device holds back of the workspace a page shows — the live
 * reading of its `oh.ws.<id>.arrivalTrust` key through host storage,
 * parsed by the core's reader. The host writes the key (a join, an
 * import, a person's trust); the page only reads it here.
 *
 * `undefined` is "not known": no workspace, or the first read has not
 * landed — a surface draws as it did before. A read that fails holds
 * the whole workspace, as the host's own read does.
 */
export function useArrivalTrust(workspaceId: string | null): ArrivalTrustRecord | undefined {
  const [known, setKnown] = useState<KnownRecord | null>(null);

  useEffect(() => {
    if (workspaceId === null) return;
    const key = wsKeys(workspaceId).arrivalTrust;
    let cancelled = false;
    let changed = false;
    const dispose = hostStorage.subscribe(key, (next) => {
      changed = true;
      setKnown({ workspaceId, record: readArrivalTrustRecord(next) });
    });
    hostStorage
      .get(key)
      .then((stored) => {
        // A change that landed first is newer than this read.
        if (!cancelled && !changed) setKnown({ workspaceId, record: readArrivalTrustRecord(stored) });
      })
      .catch((err: Error) => {
        logger.warn(SCOPE, `read failed for ws=${workspaceId}, holding it: ${err.message}`);
        if (!cancelled && !changed) setKnown({ workspaceId, record: WORKSPACE_HELD });
      });
    return () => {
      cancelled = true;
      dispose();
    };
  }, [workspaceId]);

  return known !== null && known.workspaceId === workspaceId ? known.record : undefined;
}
