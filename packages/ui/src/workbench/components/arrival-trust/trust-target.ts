/**
 * What a person trusts to free a held leaf, and the two calls that ask
 * the host to change it: the trust, and its take-back, which is holding
 * again. The rule of what is held is the core's `isLeafHeld`; this names
 * the unit the grant is for: the workspace while it is held as a whole
 * (a scratch draft in it too), else the collection the leaf lives in.
 */

import { type ArrivalTrustRecord, isLeafHeld } from '@openheaders/core/arrival-trust';
import { hostBridge } from '@openheaders/core/bridge';
import { hostLogger as logger } from '@openheaders/core/logger';

const SCOPE = 'ArrivalTrust';

export type TrustTarget =
  | { kind: 'workspace'; workspaceId: string }
  | { kind: 'collection'; workspaceId: string; uid: string };

type Change = 'trust' | 'hold';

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

function ask(change: Change, target: TrustTarget) {
  if (target.kind === 'workspace') {
    return hostBridge.call(change === 'trust' ? 'oh.arrivalTrust.trustWorkspace' : 'oh.arrivalTrust.holdWorkspace', {
      workspaceId: target.workspaceId,
    });
  }
  return hostBridge.call(change === 'trust' ? 'oh.arrivalTrust.trustCollection' : 'oh.arrivalTrust.holdCollection', {
    workspaceId: target.workspaceId,
    uid: target.uid,
  });
}

async function kept(change: Change, target: TrustTarget): Promise<boolean> {
  try {
    const answer = await ask(change, target);
    if (!answer.success) {
      logger.warn(SCOPE, `${change} of a ${target.kind} refused: ${answer.error ?? 'no reason given'}`);
    }
    return answer.success;
  } catch (err) {
    logger.warn(SCOPE, `${change} of a ${target.kind} failed: ${err instanceof Error ? err.message : String(err)}`);
    return false;
  }
}

/**
 * Ask the host to trust the target, naming the workspace the page
 * shows. `false` = the host refused or could not keep the change; the
 * record stands as it was.
 */
export function trustTarget(target: TrustTarget): Promise<boolean> {
  return kept('trust', target);
}

/** Ask the host to hold the target again: a trust taken back. `false` as for the trust. */
export function holdTarget(target: TrustTarget): Promise<boolean> {
  return kept('hold', target);
}
