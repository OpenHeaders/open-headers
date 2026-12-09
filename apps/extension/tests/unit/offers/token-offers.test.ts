/**
 * What the OAuth editor may do to an access token, by the acts the
 * person holds — `tokenOffersOf`.
 *
 * Pins:
 *   - a person who holds every act has every press, and that is what a
 *     surface handed no answers gives its editors;
 *   - a read-only member has none, and neither has anyone before the
 *     page knows what they hold;
 *   - act by act, exactly the presses a person loses without it: all
 *     three go with the run of a request, and with no other act.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import { EVERY_TOKEN_OFFER, tokenOffersOf } from '@openheaders/ui/workbench/offers/token-offers';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'request:run': ['disconnect', 'getNew', 'refresh'],
};

describe('what the OAuth editor may do to an access token', () => {
  it('is every press for a person who holds every act', () => {
    const offers = tokenOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
  });

  it('is every press on a surface handed no answers', () => {
    expect(EVERY_TOKEN_OFFER).toEqual(tokenOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));
  });

  it('is nothing for a read-only member', () => {
    expect(offered(tokenOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it('is nothing before the page knows what the person holds', () => {
    expect(offered(tokenOffersOf(heldActsOfKey('')))).toEqual([]);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its presses', (act) => {
    expect(lostWithout(act, tokenOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });
});
