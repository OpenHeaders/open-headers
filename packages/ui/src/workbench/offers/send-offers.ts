/**
 * Whether a request's send is offered to the person looking at it — one
 * answer for an editor's primary (Send, Query, Invoke, Connect) and for
 * every other road into it: the chord, the URL bar's Enter, a Resend, a
 * Reconnect, and the schema a GraphQL request fetches by the same road.
 *
 * It is no press of the table. A send whose socket the workspace's
 * server opens is the server's own call, sent as no batch, so it is
 * asked by the act that server judges it by (`place-offers`). Only the
 * server judges the person: a device that opens the socket itself, or
 * hands it to the desktop app, sends for whoever sits at it.
 */

import type { ExecutionPlaceResolution } from '@openheaders/core/execution-place';

/**
 * What the place a send resolves to answers: the server's own answer
 * where the send goes to it, yes elsewhere. A place that is not ready
 * takes no send, so nothing is withheld on its account.
 */
export function sendOfferedAt(
  resolution: Pick<ExecutionPlaceResolution, 'place' | 'state'>,
  atServer: boolean,
): boolean {
  return resolution.state === 'ready' && resolution.place === 'workspace-server' ? atServer : true;
}
