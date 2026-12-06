/**
 * What the popup and the side panel may offer to make, by the acts the
 * person holds on the active workspace — `popupOffersOf`.
 *
 * Pins:
 *   - a person who holds every act has every offer, and that is what a
 *     control drawn under no provider has;
 *   - a read-only member has none;
 *   - while the page does not know yet what the person holds, every
 *     offer is made, as before the page asked;
 *   - act by act, exactly what a person loses without it;
 *   - "New rule" follows a rule's create and update, "New request" a
 *     request's, the plus beside Workflows a workflow's.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { EVERY_POPUP_OFFER, popupOffersOf } from '@openheaders/ui/popup/offers/popup-offers';
import { heldActsKey, heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const IMPORT_ALONE: readonly string[] = ['importDoor'];

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'rule:create': ['importDoor', 'newRule'],
  'rule:update': ['importDoor', 'newRule'],
  'request:create': ['importDoor', 'newRequest'],
  'request:update': ['importDoor', 'newRequest'],
  'template:create': IMPORT_ALONE,
  'template:update': IMPORT_ALONE,
  'environment:create': IMPORT_ALONE,
  'environment:update': IMPORT_ALONE,
  'workflow:create': ['importDoor', 'newWorkflow'],
  'workflow:update': ['importDoor', 'newWorkflow'],
  'mock:create': IMPORT_ALONE,
  'mock:update': IMPORT_ALONE,
  'spec:create': IMPORT_ALONE,
  'spec:update': IMPORT_ALONE,
  'certificate:update': IMPORT_ALONE,
};

describe('what the popup and the side panel may offer to make', () => {
  it('is every offer for a person who holds every act', () => {
    const offers = popupOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
  });

  it('is every offer for a control drawn under no provider', () => {
    expect(EVERY_POPUP_OFFER).toEqual(popupOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));
  });

  it('is none for a read-only member', () => {
    expect(offered(popupOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it('is every offer while the page does not know yet what the person holds', () => {
    const notKnownYet = heldActsOfKey(heldActsKey({ snapshot: null, ownRealm: true, workspaceId: 'workspace-team' }));

    expect(notKnownYet.known).toBe(false);
    expect(notKnownYet.holds('rule:create')).toBe(false);
    expect(popupOffersOf(notKnownYet)).toEqual(EVERY_POPUP_OFFER);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its offers', (act) => {
    expect(lostWithout(act, popupOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });

  it('is none for who may only pause or remove a rule: nothing here switches or bins one', () => {
    expect(
      offered(popupOffersOf(aPersonWhoHolds(['workspace:read', 'rule:pause', 'rule:delete', 'rule:update']))),
    ).toEqual([]);
  });

  it('is "New rule" alone for who may only make a rule', () => {
    expect(offered(popupOffersOf(aPersonWhoHolds(['workspace:read', 'rule:create', 'rule:update'])))).toEqual([
      'newRule',
    ]);
  });

  it('is "New request" alone for who may only make a request', () => {
    expect(offered(popupOffersOf(aPersonWhoHolds(['workspace:read', 'request:create', 'request:update'])))).toEqual([
      'newRequest',
    ]);
  });

  it('is the plus beside Workflows alone for who may only make a workflow', () => {
    expect(offered(popupOffersOf(aPersonWhoHolds(['workspace:read', 'workflow:create', 'workflow:update'])))).toEqual([
      'newWorkflow',
    ]);
  });
});
