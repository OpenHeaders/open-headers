/**
 * Renderer-side entry point for a person's Discard of "Not accepted"
 * entries.
 *
 * Only the host writes an entry; a page takes entries out. One press is
 * one batch: a row's Discard names its entry, Discard all names every
 * entry the list shows.
 */

import {
  type DiscardNotAcceptedArgs,
  discardNotAccepted,
  type MutationBatch,
  newBatchId,
} from '@openheaders/core/sync';
import {
  applySyncPayload,
  type BaseSyncWriteOptions,
  resolveRendererContext,
  type SyncSimpleResult,
} from './apply-payload';

export type NotAcceptedResult = SyncSimpleResult;

export interface NotAcceptedWriteOptions extends BaseSyncWriteOptions {}

export async function applyNotAcceptedDiscard(
  items: readonly DiscardNotAcceptedArgs[],
  opts: NotAcceptedWriteOptions,
): Promise<NotAcceptedResult> {
  const handle = resolveRendererContext(opts);
  const batchId = opts.batchId ?? newBatchId();
  const batch: MutationBatch = {
    batchId,
    mutations: items.flatMap((item) => discardNotAccepted(handle.next({ batchId }), item).batch.mutations),
  };
  return applySyncPayload({ batch });
}
