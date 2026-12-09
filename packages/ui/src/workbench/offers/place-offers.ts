/**
 * What the places of a request offer the person looking at it — one
 * answer: the workspace's server as a place for a send, worked out from
 * the acts they hold on the workspace.
 *
 * It is no press of the table. A send handed to a server is the
 * server's own call, sent as no batch, so it is asked by the act the
 * server judges it by. A pick of a place writes this device's storage
 * alone, and no role is asked for it.
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';

export interface PlaceOffers {
  /** The server's row of the place button, its option of the Runs on row, and its leg of a send. */
  readonly serverSend: boolean;
}

export function placeOffersOf(held: HeldActs): PlaceOffers {
  return { serverSend: held.holds('request:run') };
}
