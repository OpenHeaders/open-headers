/**
 * What a mock's tab may ask of the place the mock runs at, for the
 * person looking at it — two answers: the mock's run (Start, Stop, the
 * Update and the Refresh of a running mock, the Clear of its state, and
 * the question the tab asks by itself, whether what runs is what was
 * saved), and a call of its log opened whole.
 *
 * They are no presses of the table. A mock handed to a place is the
 * place's own call, sent as no batch, so each is asked by the act a
 * server judges it by. Only the workspace's server judges the person:
 * the desktop app runs a mock for whoever sits at it — its own page,
 * and a browser paired with it — as it sends a request for them.
 */

import type { ExecutionPlaceResolution } from '@openheaders/core/execution-place';
import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';

export interface MockRunOffers {
  /** Start, Stop, Update, Refresh and Clear — and the tab's own question of the running mock against the saved one. */
  readonly run: boolean;
  /** A call opened whole, as it came; without it a call opens with its secrets as markers and no bodies. */
  readonly rawCalls: boolean;
}

/** Every answer yes — what a place that judges nobody gives. */
export const EVERY_MOCK_RUN_OFFER: MockRunOffers = { run: true, rawCalls: true };

/** What the workspace's server answers the person. */
export function serverMockRunOffersOf(held: HeldActs): MockRunOffers {
  return { run: held.holds('mock:run'), rawCalls: held.holds('mock:calls') };
}

/**
 * What the place a mock resolves to answers: the server's own answers
 * where the tab's calls go to it, every answer elsewhere. A place that
 * is not ready takes no call, so nothing is withheld on its account.
 */
export function mockRunOffersAt(
  resolution: Pick<ExecutionPlaceResolution, 'place' | 'state'>,
  atServer: MockRunOffers,
): MockRunOffers {
  return resolution.state === 'ready' && resolution.place === 'workspace-server' ? atServer : EVERY_MOCK_RUN_OFFER;
}
