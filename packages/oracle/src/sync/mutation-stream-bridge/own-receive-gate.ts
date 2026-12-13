import { emitAuditEntry, getIdentitySnapshot, hasAct, type WorkspaceAct } from '@openheaders/core/identity';
import { logger } from '@openheaders/core/utils';

import { type InboundAsk, type InboundRefusal, refusalOf } from './refusal';

/** What a client's own person is asked before the host applies a batch its back end sent. */
const RECEIVED_BY_ITS_OWN_PERSON: WorkspaceAct = 'workspace:read';

/**
 * A client's gate on a batch its back end sent (the Permissions plan,
 * section 2), audited as `workspace.write` on the batch's workspace: the
 * host's own person is asked whether they READ the workspace — what the
 * server sends down is theirs to receive whether or not they may write
 * it.
 *
 * A deny is audited and handed back as the refusal, `null` when the
 * batch may be applied. It never throws — a single disallowed batch
 * never tears the socket down (a future newer-protocol sender may ship a
 * workspace the local user no longer has access to mid-revocation). The
 * audit log is the forensic record.
 */
export function judgeOwnReceive(workspaceId: string): InboundRefusal | null {
  const snapshot = getIdentitySnapshot();
  const decision = hasAct(snapshot, RECEIVED_BY_ITS_OWN_PERSON, { workspaceId });
  const asked: InboundAsk = { capability: 'workspace.write', act: RECEIVED_BY_ITS_OWN_PERSON, workspaceId };
  emitAuditEntry({ actorUserId: snapshot?.user.id ?? 'unknown', ...asked, decision });
  if (decision.allow) return null;
  logger.info('MutationStreamBridge', `inbound batch dropped: ${decision.reason ?? 'denied'} on ws ${workspaceId}`);
  return refusalOf(asked, decision);
}
