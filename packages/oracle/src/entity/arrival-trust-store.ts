/**
 * Arrival-trust store — what THIS device holds back of each workspace
 * until the person there trusts it (`@openheaders/core/arrival-trust`
 * has the record and the rule).
 *
 * One key a workspace, `oh.ws.<id>.arrivalTrust`, read from host storage
 * at each use and mirrored nowhere: a send may be for a workspace that
 * is not the active one, and on a browser host the page and the worker
 * must read the same answer. A read that fails holds the workspace; a
 * change that fails throws to whoever asked for it.
 *
 * Taking a trust back is holding again. Purge-on-delete is the
 * coordinator's `perWorkspaceDataKeys` list.
 */

import {
  type ArrivalTrustRecord,
  readArrivalTrustRecord,
  WORKSPACE_HELD,
  withCollectionsHeld,
  withCollectionTrusted,
  withWorkspaceHeld,
  withWorkspaceTrusted,
} from '@openheaders/core/arrival-trust';
import { logger } from '@openheaders/core/utils';
import { entityLockName, withLock } from '@openheaders/oracle/coordination';
import { hostStorage, wsKeys } from '@openheaders/oracle/storage';

export async function readArrivalTrust(workspaceId: string): Promise<ArrivalTrustRecord> {
  try {
    return readArrivalTrustRecord(await hostStorage.get(wsKeys(workspaceId).arrivalTrust));
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    logger.warn('ArrivalTrustStore', `read failed for ws=${workspaceId}, holding it: ${why}`);
    return WORKSPACE_HELD;
  }
}

async function change(
  workspaceId: string,
  op: string,
  next: (record: ArrivalTrustRecord) => ArrivalTrustRecord,
): Promise<void> {
  await withLock(
    entityLockName(workspaceId, 'arrival-trust', 'singleton'),
    async () => {
      const key = wsKeys(workspaceId).arrivalTrust;
      const current = readArrivalTrustRecord(await hostStorage.get(key));
      const changed = next(current);
      if (changed !== current) await hostStorage.set(key, changed);
    },
    { op },
  );
}

export function holdWorkspace(workspaceId: string): Promise<void> {
  return change(workspaceId, 'arrival-trust-hold-workspace', withWorkspaceHeld);
}

export function trustWorkspace(workspaceId: string): Promise<void> {
  return change(workspaceId, 'arrival-trust-trust-workspace', withWorkspaceTrusted);
}

export function holdCollections(workspaceId: string, uids: readonly string[]): Promise<void> {
  return change(workspaceId, 'arrival-trust-hold-collections', (record) => withCollectionsHeld(record, uids));
}

export function trustCollection(workspaceId: string, uid: string): Promise<void> {
  return change(workspaceId, 'arrival-trust-trust-collection', (record) => withCollectionTrusted(record, uid));
}
