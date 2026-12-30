import { authorizedOrgIds, getIdentitySnapshot, isServerAloneKind } from '@openheaders/core/identity';
import {
  faultOfWrite,
  filterEnvelopesByOrg,
  isHostLocalMutation,
  type MutationBatch,
  type MutationEnvelope,
} from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';

import { holdWorkspace } from '../../entity/arrival-trust-store';
import { grantOwnerOnCreatedWorkspaces } from '../../workspace/created-workspace-owner';
import { getOracleHostHooks } from '../host-hooks';
import { applySyncRequest } from '../service';
import type { InboundMutationActor } from './actor';
import { workspacesToHold } from './arrival';
import { judgeOwnReceive } from './own-receive-gate';
import { judgePeerBatch } from './peer-gate';
import { capturePriorsForActivity } from './priors';
import { type InboundApplyOutcome, type InboundRefusal, NOTHING_REFUSED } from './refusal';
import { holdInFlight, isSeen, releaseInFlight, rememberApplied } from './seen';

function refusedWhole(batch: MutationBatch, scopeId: string, refused: InboundRefusal): InboundApplyOutcome {
  return { refused, scopeId, mutationIds: batch.mutations.map((env) => env.mutationId) };
}

/**
 * Apply a peer-sourced single envelope. Idempotent: a second call
 * with the same mutationId is a no-op (the oracle's commit path is
 * also idempotent at apply time, but the early return saves the
 * round-trip + redundant broadcast).
 */
export async function applyInboundMutationEnvelope(
  envelope: MutationEnvelope,
  actor?: InboundMutationActor,
): Promise<InboundApplyOutcome> {
  if (isSeen(envelope.mutationId)) return NOTHING_REFUSED;
  const batch: MutationBatch = { batchId: `wire-${envelope.mutationId}`, mutations: [envelope] };
  return applyInboundMutationBatch(batch, actor);
}

/**
 * Apply a peer-sourced batch. Short-circuits when every envelope is
 * already known. Successful apply records each envelope in the seen
 * set; a failed apply leaves the seen set untouched so a subsequent
 * redelivery can retry.
 *
 * **Receiver-side org filter (the unified-oracle model §6.1 / §6.3).**
 * The sender-side transport readers (state-vector / delta-stream /
 * snapshot-threshold) filter the *sender's own* log by the *sender's
 * own* authorized Org set — a no-op for cross-host isolation, since a
 * host's log always carries its own Orgs. Cross-host isolation is
 * enforced HERE, on ingest: every envelope whose `orgId` is outside
 * THIS host's authorized set is dropped before apply. This covers both
 * the handshake snapshot-bootstrap tail and the live delta stream —
 * both arrive as {@link MutationEnvelope}s through this one path — and
 * in particular the `__global__` workspace-list singleton, whose row
 * is what would otherwise materialize a peer's workspace as a bare
 * duplicate on a Coexist "keep both" mode-switch.
 *
 * **Receiver-side gate (Phase U2.3).** After the org filter, the
 * surviving batch is gated: on a hub, a peer by what each write asks
 * ({@link judgePeerBatch}); on a client, the own person's read of the
 * workspace ({@link judgeOwnReceive}).
 *
 * **The answer.** A gate's no comes back as the refusal with the batch's
 * scope and every id it refused, for the caller to tell or not. Every
 * other end — applied, already known, nothing left after the filters, an
 * apply the engine did not take — answers that nothing was refused.
 *
 * The highest inbound HLC folds into the scope's sequencer at the
 * oracle's commit point (`onBatchApplied`, Phase C C12), for the
 * per-workspace and the global oracle alike, so the NEXT local mint
 * strictly exceeds every envelope this peer has observed — the bridge
 * adds no fold of its own.
 */
export async function applyInboundMutationBatch(
  input: MutationBatch,
  actor?: InboundMutationActor,
): Promise<InboundApplyOutcome> {
  const allKnown = input.mutations.every((e) => isSeen(e.mutationId));
  if (allKnown) return NOTHING_REFUSED;

  const authorized = authorizedOrgIds(getIdentitySnapshot());
  const orgAccepted = [...filterEnvelopesByOrg(input.mutations, authorized)];
  if (orgAccepted.length < input.mutations.length) {
    const dropped = input.mutations.length - orgAccepted.length;
    logger.info(
      'MutationStreamBridge',
      `inbound batch ${input.batchId}: dropped ${dropped}/${input.mutations.length} envelope(s) outside the host's authorized Org set`,
    );
  }
  // Host-local UI state (layout) never rides the wire — mirror of the
  // outbound gate's floor, so a peer that predates the rule (or a
  // hostile one) can't overwrite this host's layout.
  const wireAccepted = orgAccepted.filter((env) => !isHostLocalMutation(env));
  if (wireAccepted.length < orgAccepted.length) {
    logger.info(
      'MutationStreamBridge',
      `inbound batch ${input.batchId}: dropped ${orgAccepted.length - wireAccepted.length} host-local envelope(s)`,
    );
  }
  // A record the server writes by itself is no peer's to write, the
  // operator's included. A client host is handed no actor and takes
  // the record from its back end as sent.
  const ownersAccepted = actor ? wireAccepted.filter((env) => !isServerAloneKind(env.body.type)) : wireAccepted;
  if (ownersAccepted.length < wireAccepted.length) {
    logger.info(
      'MutationStreamBridge',
      `inbound batch ${input.batchId}: dropped ${wireAccepted.length - ownersAccepted.length} envelope(s) of a record the server writes by itself`,
    );
  }
  // A write no engine takes is dropped ahead of the gate: the gate reads
  // the scope an envelope names and the engine is picked by its kind, so
  // an envelope where the two differ would be judged in one place and
  // land in another.
  const accepted = ownersAccepted.filter((env) => faultOfWrite(env) === null);
  if (accepted.length < ownersAccepted.length) {
    logger.info(
      'MutationStreamBridge',
      `inbound batch ${input.batchId}: dropped ${ownersAccepted.length - accepted.length} envelope(s) no engine takes`,
    );
  }
  if (accepted.length === 0) return NOTHING_REFUSED;
  // Stamp-at-ingest (the sync-engine design §23.6): when a hub gates a
  // peer, every accepted envelope's `origin.userId` is overwritten from
  // the authenticated actor — attribution comes from the credential,
  // not the frame, mirroring the awareness-presence stamp. Client hosts
  // (no actor) apply envelopes verbatim.
  const attributed = actor
    ? accepted.map((env) => ({ ...env, origin: { ...env.origin, userId: actor.userId } }))
    : accepted;
  const batch: MutationBatch =
    !actor && accepted.length === input.mutations.length ? input : { batchId: input.batchId, mutations: attributed };

  // A batch has one scope: every envelope left names the scope its kind
  // lives in, and the apply below rejects a batch of two. So the batch is
  // gated on the first. A peer is judged by what each write asks — see
  // `judgePeerBatch`. Without an actor (client hosts) the host's own
  // person is asked whether they read the batch's scope.
  const ws = batch.mutations[0].workspaceId;
  let createdWorkspaceIds: readonly string[] = [];
  let visibilityChangedWorkspaceIds: readonly string[] = [];
  if (actor) {
    const gate = judgePeerBatch(batch, ws, actor);
    if (gate.refusal !== null) return refusedWhole(batch, ws, gate.refusal);
    createdWorkspaceIds = gate.createdWorkspaceIds;
    visibilityChangedWorkspaceIds = gate.visibilityChangedWorkspaceIds;
  } else {
    const refusal = judgeOwnReceive(ws);
    if (refusal !== null) return refusedWhole(batch, ws, refusal);
  }

  // A workspace that arrives is held whole on this device before its row
  // lands. A mark that cannot be kept throws: the batch is not applied,
  // the seen set is untouched, and a redelivery tries again.
  for (const workspaceId of workspacesToHold(batch)) await holdWorkspace(workspaceId);

  capturePriorsForActivity(batch);
  // Side effects are HOST-LOCAL runtime concerns (active-flip →
  // per-workspace store swap; workspace remove → per-workspace data
  // purge; a rule edit → DNR recompile). The wire frame carries only
  // the envelope; the oracle derives the intents from the envelopes it
  // commits, so a replayed frame enqueues nothing.
  holdInFlight(batch.mutations);
  try {
    const response = await applySyncRequest({ type: 'oh.sync.apply', batch }, 'inbound');
    if (!response.ok) return NOTHING_REFUSED;
    for (const env of batch.mutations) rememberApplied(env);
    if (actor && createdWorkspaceIds.length > 0) {
      await grantOwnerOnCreatedWorkspaces(actor, createdWorkspaceIds);
    }
    // F5: an applied visibility flip re-judges connected tabs — the
    // serving host's hook runs the retraction fan-out for peers the
    // flip narrowed out (the widening direction rides the slot
    // mutation's own read-filtered broadcast).
    for (const workspaceId of visibilityChangedWorkspaceIds) {
      getOracleHostHooks().onWorkspaceVisibilityChanged?.(workspaceId, actor?.userId);
    }
    return NOTHING_REFUSED;
  } finally {
    releaseInFlight(batch.mutations);
  }
}
