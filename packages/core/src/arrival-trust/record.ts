/**
 * What one device holds back of one workspace until the person there
 * trusts it: the workspace as a whole when it arrived whole (joined from
 * a server, opened from someone else's folder), and each collection a
 * door made. The record says what is HELD, so a workspace with no record
 * holds nothing — what stood on a device before the record existed runs
 * as it did.
 *
 * A device's fact: it lives in `wsKeys(ws).arrivalTrust`, rides no synced
 * entity, no tree file and no export. The two units are independent —
 * trusting a workspace leaves a collection held by itself held.
 */

export interface ArrivalTrustRecord {
  workspaceHeld: boolean;
  /** Uids of the request collections not yet trusted. */
  heldCollections: readonly string[];
}

export const NOTHING_HELD: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: [] };

/** What an unreadable record reads as: the whole workspace held. */
export const WORKSPACE_HELD: ArrivalTrustRecord = { workspaceHeld: true, heldCollections: [] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUidList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((uid) => typeof uid === 'string');
}

/**
 * The record as stored. Nothing stored holds nothing; anything stored
 * that is not a record holds the whole workspace — a damaged record must
 * never read as trust.
 */
export function readArrivalTrustRecord(stored: unknown): ArrivalTrustRecord {
  if (stored === undefined) return NOTHING_HELD;
  if (!isRecord(stored) || typeof stored.workspaceHeld !== 'boolean' || !isUidList(stored.heldCollections)) {
    return WORKSPACE_HELD;
  }
  return { workspaceHeld: stored.workspaceHeld, heldCollections: stored.heldCollections };
}

// The four changes. Each answers the record it was given when it changes
// nothing, so a writer knows by identity that there is nothing to keep.

export function withWorkspaceHeld(record: ArrivalTrustRecord): ArrivalTrustRecord {
  return record.workspaceHeld ? record : { ...record, workspaceHeld: true };
}

export function withWorkspaceTrusted(record: ArrivalTrustRecord): ArrivalTrustRecord {
  return record.workspaceHeld ? { ...record, workspaceHeld: false } : record;
}

export function withCollectionsHeld(record: ArrivalTrustRecord, uids: readonly string[]): ArrivalTrustRecord {
  const added = [...new Set(uids)].filter((uid) => !record.heldCollections.includes(uid));
  return added.length === 0 ? record : { ...record, heldCollections: [...record.heldCollections, ...added] };
}

export function withCollectionTrusted(record: ArrivalTrustRecord, uid: string): ArrivalTrustRecord {
  if (!record.heldCollections.includes(uid)) return record;
  return { ...record, heldCollections: record.heldCollections.filter((held) => held !== uid) };
}
