/**
 * What the places of a request offer, by the acts the person holds —
 * `placeOffersOf`.
 *
 * Pins:
 *   - a person who holds every act is offered the server for a send;
 *   - a read-only member is not, and neither is anyone before the page
 *     knows what they hold;
 *   - act by act, exactly what a person loses without it: the server
 *     goes with the run of a request, and with no other act.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import { placeOffersOf } from '@openheaders/ui/workbench/offers/place-offers';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'request:run': ['serverSend'],
};

describe('what the places of a request offer', () => {
  it('is the server for a send, for a person who holds every act', () => {
    const offers = placeOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
    expect(offers.serverSend).toBe(true);
  });

  it('is no server for a read-only member', () => {
    expect(offered(placeOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it('is no server before the page knows what the person holds', () => {
    expect(offered(placeOffersOf(heldActsOfKey('')))).toEqual([]);
  });

  it('is the server for who holds the run of a request and nothing else that writes', () => {
    expect(placeOffersOf(aPersonWhoHolds(['workspace:read', 'request:run'])).serverSend).toBe(true);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its answers', (act) => {
    expect(lostWithout(act, placeOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });
});
