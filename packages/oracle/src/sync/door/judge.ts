/**
 * The door (the Permissions plan, section 2): a person's batch judged
 * where it is applied, by what each of its writes asks, on the workspace
 * each write names — whoever the caller is. The engine asks under its
 * lock, of the writes it does not hold yet, before any of them is stored.
 * A batch the host made on its own and one a back end sent are not asked.
 *
 * A batch that names a record the server writes by itself is refused
 * whoever the person is, with no audit row: no decision about a person is
 * made. Every other batch is one decision and one audit row, under the
 * capability a write is audited by.
 */

import {
  actsOfBatch,
  emitAuditEntry,
  isServerAloneKind,
  judgeBatchByItsWrites,
  type PriorOfWrite,
} from '@openheaders/core/identity';
import type { MutationEnvelope } from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import type { PersonWriteSource } from '../write-source';
import { personJudged } from './person';
import { permissionDeniedWords, serverAloneWords } from './refusal';

/** Why a batch is not applied, in the shape of a failed apply. */
export interface WriteRefusal {
  readonly mutationId: string;
  readonly status: 'permission-denied';
  readonly detail: string;
}

/** `null` where the batch may be applied. `writes` holds at least one write. */
export type PersonWriteJudge = (
  writes: readonly MutationEnvelope[],
  by: PersonWriteSource,
  prior: PriorOfWrite,
) => WriteRefusal | null;

const AUDITED_AS = 'workspace.write';

export const judgePersonWrite: PersonWriteJudge = (writes, by, prior) => {
  const asks = actsOfBatch(writes, prior);
  const serverAlone = asks.serverAlone ? writes.find((write) => isServerAloneKind(write.body.type)) : undefined;
  if (serverAlone !== undefined) {
    return refusalOf(serverAlone.mutationId, serverAloneWords(serverAlone.body.type));
  }

  const { userId, snapshot } = personJudged(by);
  const { decision, refused } = judgeBatchByItsWrites(snapshot, asks);
  const judgedOn = refused?.workspaceId ?? writes[0].workspaceId;
  emitAuditEntry({
    actorUserId: userId,
    capability: AUDITED_AS,
    ...(refused ? { act: refused.act } : {}),
    workspaceId: judgedOn,
    decision,
  });
  if (decision.allow) return null;
  const words = permissionDeniedWords(refused?.act ?? AUDITED_AS, decision.reason ?? 'denied', judgedOn);
  return refusalOf(writes[0].mutationId, words);
};

function refusalOf(mutationId: string, detail: string): WriteRefusal {
  logger.info('Door', `write refused: ${detail}`);
  return { mutationId, status: 'permission-denied', detail };
}
