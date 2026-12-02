/**
 * Who a row's fields are by, attached where a row is composed.
 *
 * Every kind's row is composed from one materialized entity — by the
 * flat and singleton projector factories, and by the folder trees'
 * projector — and each hands that entity here. So the row a page is
 * handed on a change, the rows it loads at mount and the rows a
 * snapshot holds all say the same, with no kind writing it for itself.
 */

import type { SyncAuthoredPostState } from '@openheaders/core/protocol';
import { type MaterializedEntity, rowAuthorsOf } from '@openheaders/core/sync';

/** The row with its authors beside it — the row itself where no field of the entity names a person. */
export function withRowAuthors<R extends SyncAuthoredPostState>(row: R, materialized: MaterializedEntity): R {
  const authors = rowAuthorsOf(materialized);
  return authors === undefined ? row : { ...row, authors };
}
