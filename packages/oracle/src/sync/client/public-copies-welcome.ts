/**
 * The host's side of a WELCOME's word on public links: whether the
 * backend serves a workspace's published copy to anyone with its link.
 *
 * Kept under the record of the wire that delivered it, so a connection
 * can only ever write its own backend's entry. A WELCOME that does not
 * say drops the entry, so a backend's silence reads as it did before
 * any backend said it.
 */

import { setBackendServesPublicCopies } from '@openheaders/core/backends';
import { logger } from '@openheaders/core/utils';

const SCOPE = 'PublicCopiesWelcome';

/** Heed an accepted WELCOME: keep what it said, on or off; `null` — it said nothing — keeps no entry. */
export function heedWelcomeServesPublicCopies(backendId: string, serves: boolean | null): void {
  void setBackendServesPublicCopies(backendId, serves).catch((err: unknown) =>
    logger.warn(SCOPE, 'backendPublicCopies write failed', err),
  );
}
