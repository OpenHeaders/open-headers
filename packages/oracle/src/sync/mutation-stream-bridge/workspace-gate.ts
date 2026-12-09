import {
  emitAuditEntry,
  getIdentitySnapshot,
  hasAct,
  hasCapability,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import { logger } from '@openheaders/core/utils';

import type { InboundMutationActor } from './actor';
import { type InboundAsk, type InboundRefusal, refusalOf } from './refusal';

/** What a client's own person is asked before the host applies a batch its back end sent. */
const RECEIVED_BY_ITS_OWN_PERSON: WorkspaceAct = 'workspace:read';

/**
 * Per-batch inbound gate (Phase U2.3 / Phase 5 slice 2), audited as
 * `workspace.write` on the envelope's workspaceId. Who is judged decides
 * what is asked:
 *
 *   - a hub gating a peer (the caller resolved an `actor`) asks whether
 *     the peer may WRITE the workspace — LocalAdmin allows; a directory
 *     user resolves through their WRA grants;
 *   - a client taking its back end's batch (no actor) asks whether its
 *     own person READS the workspace (the Permissions plan, section 2):
 *     what the server sends down is theirs to receive whether or not
 *     they may write it.
 *
 * A deny is audited and handed back as the refusal, `null` when the
 * batch may be applied. It never throws — a single disallowed batch
 * never tears the socket down (a future newer-protocol sender may ship a
 * workspace the local user no longer has access to mid-revocation). The
 * audit log is the forensic record.
 */
export function judgeReceive(workspaceId: string, actor?: InboundMutationActor): InboundRefusal | null {
  const snapshot = actor ? actor.snapshot : getIdentitySnapshot();
  const decision = actor
    ? hasCapability(snapshot, 'workspace.write', { workspaceId })
    : hasAct(snapshot, RECEIVED_BY_ITS_OWN_PERSON, { workspaceId });
  const asked: InboundAsk = {
    capability: 'workspace.write',
    ...(actor ? {} : { act: RECEIVED_BY_ITS_OWN_PERSON }),
    workspaceId,
  };
  emitAuditEntry({ actorUserId: actor?.userId ?? snapshot?.user.id ?? 'unknown', ...asked, decision });
  if (decision.allow) return null;
  logger.info('MutationStreamBridge', `inbound batch dropped: ${decision.reason ?? 'denied'} on ws ${workspaceId}`);
  return refusalOf(asked, decision);
}
