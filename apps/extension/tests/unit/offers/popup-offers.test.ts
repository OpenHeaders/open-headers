/**
 * What the popup and the side panel may write, by the acts the person
 * holds on the active workspace — `popupOffersOf`.
 *
 * Pins:
 *   - a person who holds every act has every write, and that is what a
 *     control drawn under no provider has;
 *   - a read-only member has none;
 *   - while the page does not know yet what the person holds, every
 *     write is offered, as before the page asked;
 *   - act by act, exactly what a person loses without it;
 *   - the two switches follow the pause act alone, the bin a rule's
 *     delete and update, "Add rule" its create and update.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { EVERY_POPUP_OFFER, popupOffersOf } from '@openheaders/ui/popup/offers/popup-offers';
import { heldActsKey, heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const IMPORT_ALONE: readonly string[] = ['importDoor'];

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'rule:create': ['importDoor', 'rule.add'],
  'rule:update': ['importDoor', 'rule.add', 'rule.remove'],
  'rule:delete': ['rule.remove'],
  'rule:pause': ['pauseRuleTree', 'rule.switchOnOff'],
  'request:create': IMPORT_ALONE,
  'request:update': IMPORT_ALONE,
  'template:create': IMPORT_ALONE,
  'template:update': IMPORT_ALONE,
  'environment:create': IMPORT_ALONE,
  'environment:update': IMPORT_ALONE,
  'workflow:create': IMPORT_ALONE,
  'workflow:update': IMPORT_ALONE,
  'mock:create': IMPORT_ALONE,
  'mock:update': IMPORT_ALONE,
  'spec:create': IMPORT_ALONE,
  'spec:update': IMPORT_ALONE,
  'certificate:update': IMPORT_ALONE,
};

describe('what the popup and the side panel may write', () => {
  it('is every write for a person who holds every act', () => {
    const offers = popupOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
  });

  it('is every write for a control drawn under no provider', () => {
    expect(EVERY_POPUP_OFFER).toEqual(popupOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));
  });

  it('is none for a read-only member', () => {
    expect(offered(popupOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it('is every write while the page does not know yet what the person holds', () => {
    const notKnownYet = heldActsOfKey(heldActsKey({ snapshot: null, ownRealm: true, workspaceId: 'workspace-team' }));

    expect(notKnownYet.known).toBe(false);
    expect(notKnownYet.holds('rule:pause')).toBe(false);
    expect(popupOffersOf(notKnownYet)).toEqual(EVERY_POPUP_OFFER);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its writes', (act) => {
    expect(lostWithout(act, popupOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });

  it('is the two switches alone for who may only pause', () => {
    expect(offered(popupOffersOf(aPersonWhoHolds(['workspace:read', 'rule:pause'])))).toEqual([
      'pauseRuleTree',
      'rule.switchOnOff',
    ]);
  });

  it('is the bin alone for who may only remove a rule', () => {
    expect(offered(popupOffersOf(aPersonWhoHolds(['workspace:read', 'rule:delete', 'rule:update'])))).toEqual([
      'rule.remove',
    ]);
  });

  it('is "Add rule" alone for who may only make a rule', () => {
    expect(offered(popupOffersOf(aPersonWhoHolds(['workspace:read', 'rule:create', 'rule:update'])))).toEqual([
      'rule.add',
    ]);
  });
});
