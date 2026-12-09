/**
 * What may be done to an access token from the OAuth editor, for the
 * person looking at it — one answer each of the three presses that end
 * in a write of the token's record, worked out once from the acts they
 * hold and handed to every such editor on the page.
 *
 * Each answer is one press of the table: nothing here names an act.
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { pressOffered } from '@openheaders/ui/shared/permissions/press-acts';

export interface TokenOffers {
  /** "Get new access token": the grant run, its token kept. */
  readonly getNew: boolean;
  /** "Refresh now": the kept token swapped for a fresh one. */
  readonly refresh: boolean;
  /** "Disconnect", and the removal beside "Get new access token": the kept token removed. */
  readonly disconnect: boolean;
}

/** Every press offered — what an editor has on a surface that hands it no answers. */
export const EVERY_TOKEN_OFFER: TokenOffers = { getNew: true, refresh: true, disconnect: true };

export function tokenOffersOf(held: HeldActs): TokenOffers {
  return {
    getNew: pressOffered(held, 'access-token.get'),
    refresh: pressOffered(held, 'access-token.refresh'),
    disconnect: pressOffered(held, 'access-token.disconnect'),
  };
}
