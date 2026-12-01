/**
 * A page's own write, applied — where both channels that apply a batch
 * whose kinds the caller names end: a batch sent whole, and an activity
 * row's revert.
 *
 * A batch that names a record the server writes by itself is refused
 * here, whoever the person is (the Permissions plan, section 5). The
 * refusal sits ahead of the service's apply, not in it: the server's
 * own writer and a host seeding the record from a snapshot go through
 * the service and must land.
 */

import { isServerAloneKind } from '@openheaders/core/identity';
import type { SyncApplyRequest, SyncApplyResponse } from '@openheaders/core/protocol';
import { logger } from '@openheaders/core/utils';
import { applySyncRequest } from '../sync/service';

export function applyPageWrite(request: SyncApplyRequest): Promise<SyncApplyResponse> {
  const refused = request.batch.mutations.find((env) => isServerAloneKind(env.body.type));
  if (refused === undefined) return applySyncRequest(request);

  const detail = `${refused.body.type} is the server's alone to write`;
  logger.info('PageWrite', `batch ${request.batch.batchId} refused: ${detail}`);
  return Promise.resolve({
    ok: false,
    outcomes: [],
    failure: { mutationId: refused.mutationId, status: 'schema-rejected', detail },
  });
}
