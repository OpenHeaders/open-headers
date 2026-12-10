/**
 * A "Not accepted" entry applied again — the record's third gesture.
 *
 * The person's refused writes of the item are minted fresh, with new ids
 * and the time of the press, and the entry's own discard follows them in
 * the same batch. A batch is applied all or nothing, so the entry leaves
 * the record only where its writes go in.
 *
 * A fresh write keeps its body and its kind's mutator version: the door
 * and the kind's own mutators read it as they read the first.
 */

import {
  type MutationBatch,
  type MutationEnvelope,
  newBatchId,
  newMutationId,
  PRE_BOOTSTRAP_ORG_ID,
} from '../../envelope';
import { tickHlc } from '../../hlc';
import { EXTENSION_WORKSPACE_ENTITY_TYPE } from '../extension-workspace/types';
import type { MutatorContext, MutatorIntent } from '../types';
import type { NotAcceptedEntry } from './entry';
import { discardNotAccepted } from './record';

/** An item an entry is of, as a page names it to its host. */
export type NotAcceptedItem = Pick<NotAcceptedEntry, 'itemType' | 'itemId'>;

/**
 * Why a named entry was not applied again. `not-listed`: the record
 * holds no entry of the item. `no-apply-again`: the entry is one that is
 * not applied again. `deleted-since`: the item was deleted after the
 * refusal. `permission-denied`: the door refused the fresh writes.
 * `not-applied`: the engine did not take them.
 */
export type NotAcceptedNotAppliedReason =
  | 'not-listed'
  | 'no-apply-again'
  | 'deleted-since'
  | 'permission-denied'
  | 'not-applied';

/** What became of one named entry. An entry that is not applied stays in the record. */
export type NotAcceptedApplyOutcome = NotAcceptedItem &
  ({ applied: true } | { applied: false; reason: NotAcceptedNotAppliedReason });

/**
 * Whether an entry is one that is applied again. The workspace list's
 * are not: their writes are of the list's own scope while the entry is
 * kept in a workspace's record, so no one batch holds both.
 */
export function notAcceptedEntryAppliesAgain(entry: Pick<NotAcceptedEntry, 'itemType'>): boolean {
  return entry.itemType !== EXTENSION_WORKSPACE_ENTITY_TYPE;
}

export interface ApplyNotAcceptedAgainArgs {
  entry: NotAcceptedEntry;
}

/**
 * An entry's writes minted fresh, in their order: each a step later
 * than the one before, from the context's time.
 */
export function freshNotAcceptedWrites(
  ctx: MutatorContext,
  entry: Pick<NotAcceptedEntry, 'writes'>,
): MutationEnvelope[] {
  return entry.writes.map(
    (write, step): MutationEnvelope => ({
      mutationId: newMutationId(),
      hlc: tickHlc(ctx.hlc, step),
      origin: { surfaceId: ctx.surfaceId, deviceId: ctx.deviceId, userId: ctx.userId },
      workspaceId: ctx.workspaceId,
      orgId: ctx.orgId ?? PRE_BOOTSTRAP_ORG_ID,
      mutatorVersion: write.mutatorVersion,
      body: write.body,
    }),
  );
}

export function applyNotAcceptedAgain(ctx: MutatorContext, { entry }: ApplyNotAcceptedAgainArgs): MutatorIntent {
  const batchId = ctx.batchId ?? newBatchId();
  const fresh = freshNotAcceptedWrites(ctx, entry);
  const discard = discardNotAccepted({ ...ctx, batchId, hlc: tickHlc(ctx.hlc, fresh.length) }, entry);
  const batch: MutationBatch = { batchId, mutations: [...fresh, ...discard.batch.mutations] };
  return { batch, sideEffects: [] };
}
