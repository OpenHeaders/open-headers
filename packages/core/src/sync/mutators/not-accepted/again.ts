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
import { extensionWorkspaceRemovedBy } from '../extension-workspace/removal';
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
 * refusal. `last-workspace`: the entry is a workspace's removal, and the
 * workspace is the last one of its place on this host.
 * `permission-denied`: the door refused the fresh writes. `not-applied`:
 * the engine did not take them.
 */
export type NotAcceptedNotAppliedReason =
  | 'not-listed'
  | 'no-apply-again'
  | 'deleted-since'
  | 'last-workspace'
  | 'permission-denied'
  | 'not-applied';

/** What became of one named entry. An entry that is not applied stays in the record. */
export type NotAcceptedApplyOutcome = NotAcceptedItem &
  ({ applied: true } | { applied: false; reason: NotAcceptedNotAppliedReason });

/**
 * The workspace an entry applied again deletes: the one its last write
 * takes off the workspace list. `undefined` for every other entry.
 */
export function notAcceptedWorkspaceRemoval(entry: Pick<NotAcceptedEntry, 'writes'>): string | undefined {
  const last = entry.writes[entry.writes.length - 1];
  return last === undefined ? undefined : extensionWorkspaceRemovedBy(last.body);
}

/**
 * Whether an entry is one that is applied again. Of the workspace
 * list's, only a workspace's removal is: the list's writes are of its
 * own scope while the entry is kept in a workspace's record, so no one
 * batch holds both, and a removal alone has a road of its own — the
 * host's delete of the workspace, then the entry's discard.
 */
export function notAcceptedEntryAppliesAgain(entry: Pick<NotAcceptedEntry, 'itemType' | 'writes'>): boolean {
  return entry.itemType !== EXTENSION_WORKSPACE_ENTITY_TYPE || notAcceptedWorkspaceRemoval(entry) !== undefined;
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
