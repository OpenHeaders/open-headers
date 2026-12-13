/**
 * A hub's gate on a peer's batch (the Permissions plan, section 8, slice
 * 10): each write is held against the peer by the act the mapping says it
 * asks (`./peer-ask`), read against what the engine of the batch's scope
 * holds now. The batch applies all or nothing, so one ask
 * not held refuses it whole.
 *
 * A deny is audited and handed back as the refusal. It never throws — a
 * single disallowed batch never tears the socket down; the audit log is
 * the forensic record.
 */

import {
  type ActAsked,
  type CapabilityDecision,
  emitAuditEntry,
  hasAct,
  hasCapability,
  judgeBatchByItsWrites,
  type PriorOfWrite,
} from '@openheaders/core/identity';
import { EXTENSION_WORKSPACE_GLOBAL_SCOPE, type MutationBatch } from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';

import { priorHeldBy } from '../door/prior';
import { getGlobalOracle } from '../global-service';
import { getOracleForWorkspace } from '../service';
import type { InboundMutationActor } from './actor';
import {
  ASKED_OF_THE_OPERATOR,
  listAskOf,
  whatAListWriteAsks,
  whatAWorkspaceWriteAsks,
  workspaceBatchAskOf,
} from './peer-ask';
import { type InboundAsk, type InboundRefusal, refusalOf } from './refusal';

export type PeerGateResult =
  | { readonly refusal: InboundRefusal }
  | {
      readonly refusal: null;
      /** Workspace ids this batch mints — the post-apply owner-WRA subjects. */
      readonly createdWorkspaceIds: readonly string[];
      /** Workspace ids whose visibility this batch flips — the post-apply hook subjects. */
      readonly visibilityChangedWorkspaceIds: readonly string[];
    };

const NOTHING_MADE_OR_FLIPPED: PeerGateResult = {
  refusal: null,
  createdWorkspaceIds: [],
  visibilityChangedWorkspaceIds: [],
};

const HOLDS_NOTHING: PriorOfWrite = { setMember: () => undefined };

function priorOfScope(scope: string): PriorOfWrite {
  const engine = scope === EXTENSION_WORKSPACE_GLOBAL_SCOPE ? getGlobalOracle() : getOracleForWorkspace(scope);
  return engine ? priorHeldBy(engine) : HOLDS_NOTHING;
}

/** One audit row for the decision; the refusal when it is a no. */
function audited(actor: InboundMutationActor, asked: InboundAsk, decision: CapabilityDecision): InboundRefusal | null {
  emitAuditEntry({ actorUserId: actor.userId, ...asked, decision });
  if (decision.allow) return null;
  logger.info(
    'MutationStreamBridge',
    `inbound batch dropped: ${decision.reason ?? 'denied'} (${asked.act ?? asked.capability} on ${asked.workspaceId ?? 'no workspace'})`,
  );
  return refusalOf(asked, decision);
}

export function judgePeerBatch(batch: MutationBatch, scope: string, actor: InboundMutationActor): PeerGateResult {
  const prior = priorOfScope(scope);
  return scope === EXTENSION_WORKSPACE_GLOBAL_SCOPE
    ? judgeListBatch(batch, actor, prior)
    : judgeWorkspaceBatch(batch, scope, actor, prior);
}

/**
 * The workspace list sits above every workspace, so each write is judged
 * and audited on the workspace its slot names: a row a write an ask. A
 * write that names none is the operator's alone — deliberately not
 * `daemon.admin`, a grantable role.
 */
function judgeListBatch(batch: MutationBatch, actor: InboundMutationActor, prior: PriorOfWrite): PeerGateResult {
  const created = new Set<string>();
  const flipped = new Set<string>();
  for (const { body } of batch.mutations) {
    const ask = whatAListWriteAsks(body, prior);
    if (ask.of === 'the-operator') {
      const refusal = audited(actor, ASKED_OF_THE_OPERATOR, hasCapability(actor.snapshot, 'daemon.operator'));
      if (refusal !== null) return { refusal };
      continue;
    }
    for (const asked of ask.asked) {
      const decision = hasAct(actor.snapshot, asked.act, { workspaceId: asked.workspaceId });
      const refusal = audited(actor, listAskOf(asked), decision);
      if (refusal !== null) return { refusal };
      if (asked.act === 'workspace:create') created.add(asked.workspaceId);
      if (asked.act === 'workspace:visibility') flipped.add(asked.workspaceId);
    }
  }
  return { refusal: null, createdWorkspaceIds: [...created], visibilityChangedWorkspaceIds: [...flipped] };
}

/**
 * A workspace's batch is one decision and one audit row: every act its
 * writes ask must be held, and a no names the one that was not.
 */
function judgeWorkspaceBatch(
  batch: MutationBatch,
  scope: string,
  actor: InboundMutationActor,
  prior: PriorOfWrite,
): PeerGateResult {
  const asked = new Map<string, ActAsked>();
  for (const { body } of batch.mutations) {
    for (const one of whatAWorkspaceWriteAsks(scope, body, prior)) asked.set(one.act, one);
  }
  const { decision, refused } = judgeBatchByItsWrites(actor.snapshot, {
    asked: [...asked.values()],
    operatorAlone: false,
  });
  const refusal = audited(actor, workspaceBatchAskOf(scope, refused), decision);
  return refusal === null ? NOTHING_MADE_OR_FLIPPED : { refusal };
}
