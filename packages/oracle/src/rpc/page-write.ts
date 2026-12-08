/**
 * A page's own write, applied — where both channels that apply a batch
 * whose kinds the caller names end: a batch sent whole, and an activity
 * row's revert. Both are applied as a person's write — the host's own
 * person's, or the peer's a hub routes the frame for: where a batch
 * comes from is this host's to say, never the frame's.
 *
 * A batch that names a record the server writes by itself is refused
 * here, whoever the person is (the Permissions plan, section 5). The
 * refusal sits ahead of the service's apply, not in it: the server's
 * own writer and a host seeding the record from a snapshot go through
 * the service and must land.
 *
 * A batch the page says a door brought in has the request collections
 * it makes held on this device before it is applied (trust at arrival,
 * `@openheaders/core/arrival-trust`); a mark that cannot be kept stops
 * the write. The word is the host's own window's alone: a peer's frame
 * is routed through {@link withoutArrivalWord}.
 */

import { requestCollectionsMade } from '@openheaders/core/arrival-trust';
import { isServerAloneKind } from '@openheaders/core/identity';
import type { SyncApplyRequest, SyncApplyResponse } from '@openheaders/core/protocol';
import type { MutationBatch } from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import { holdCollections } from '../entity/arrival-trust-store';
import { applySyncRequest } from '../sync/service';
import type { PersonWriteSource } from '../sync/write-source';

export function applyPageWrite(request: SyncApplyRequest, by: PersonWriteSource): Promise<SyncApplyResponse> {
  const refused = request.batch.mutations.find((env) => isServerAloneKind(env.body.type));
  if (refused !== undefined) {
    const detail = `${refused.body.type} is the server's alone to write`;
    logger.info('PageWrite', `batch ${request.batch.batchId} refused: ${detail}`);
    return Promise.resolve({
      ok: false,
      outcomes: [],
      failure: { mutationId: refused.mutationId, status: 'schema-rejected', detail },
    });
  }
  if (request.arrival !== true) return applySyncRequest(request, by);
  return holdCollectionsMade(request.batch).then(() => applySyncRequest(request, by));
}

/** A batch is applied to its first envelope's workspace (`applySyncRequest`); its mark is written there too. */
function holdCollectionsMade(batch: MutationBatch): Promise<void> {
  const made = requestCollectionsMade(batch.mutations);
  if (made.length === 0) return Promise.resolve();
  return holdCollections(batch.mutations[0].workspaceId, made);
}

/** A frame as a peer's is routed: without the word of arrival, which no peer is heard to say. */
export function withoutArrivalWord(message: Record<string, unknown>): Record<string, unknown> {
  if (!('arrival' in message)) return message;
  const { arrival: _unheard, ...rest } = message;
  return rest;
}
