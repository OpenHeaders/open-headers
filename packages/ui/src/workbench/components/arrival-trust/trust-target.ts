/**
 * What a person trusts to free a held leaf, and the one call that asks
 * the host for it. The rule of what is held is the core's `isLeafHeld`;
 * this names the unit the grant is for: the workspace while it is held
 * as a whole (a scratch draft in it too), else the collection the leaf
 * lives in.
 */

import { type ArrivalTrustRecord, isLeafHeld } from '@openheaders/core/arrival-trust';
import { hostBridge } from '@openheaders/core/bridge';
import { hostLogger as logger } from '@openheaders/core/logger';

const SCOPE = 'ArrivalTrust';

export type TrustTarget =
  | { kind: 'workspace'; workspaceId: string }
  | { kind: 'collection'; workspaceId: string; uid: string };

/** `collectionUid` undefined = the leaf lives in no collection; `null` = the leaf is not held. */
export function heldTargetOf(
  record: ArrivalTrustRecord,
  workspaceId: string,
  collectionUid: string | undefined,
): TrustTarget | null {
  if (record.workspaceHeld) return { kind: 'workspace', workspaceId };
  if (collectionUid !== undefined && isLeafHeld(record, collectionUid)) {
    return { kind: 'collection', workspaceId, uid: collectionUid };
  }
  return null;
}

/**
 * Ask the host to trust the target, naming the workspace the page
 * shows. `false` = the host refused or could not keep the change; the
 * record stands as it was.
 */
export async function trustTarget(target: TrustTarget): Promise<boolean> {
  try {
    const answer =
      target.kind === 'workspace'
        ? await hostBridge.call('oh.arrivalTrust.trustWorkspace', { workspaceId: target.workspaceId })
        : await hostBridge.call('oh.arrivalTrust.trustCollection', {
            workspaceId: target.workspaceId,
            uid: target.uid,
          });
    if (!answer.success) logger.warn(SCOPE, `trust of a ${target.kind} refused: ${answer.error ?? 'no reason given'}`);
    return answer.success;
  } catch (err) {
    logger.warn(SCOPE, `trust of a ${target.kind} failed: ${err instanceof Error ? err.message : String(err)}`);
    return false;
  }
}
