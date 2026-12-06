/**
 * THE rule of trust at arrival: a leaf is held while its workspace is
 * held, or while the collection it lives in is. A held leaf runs no
 * script and reads no secret of the device (`held-lookups.ts`); the
 * seats that enforce that ask here and nowhere else.
 */

import type { ArrivalTrustRecord } from './record';

/** `collectionUid` undefined = the leaf lives in no collection (a scratch draft). */
export function isLeafHeld(record: ArrivalTrustRecord, collectionUid: string | undefined): boolean {
  if (record.workspaceHeld) return true;
  return collectionUid !== undefined && record.heldCollections.includes(collectionUid);
}
