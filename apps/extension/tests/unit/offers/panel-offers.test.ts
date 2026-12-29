/**
 * What the DevTools panel may write at once or ask the workbench to
 * write, by the acts the person holds on the active workspace —
 * `panelOffersOf`.
 *
 * Pins:
 *   - a person who holds every act has every answer, and that is what a
 *     control drawn under no provider has;
 *   - a read-only member has none;
 *   - while the page does not know yet what the person holds, the
 *     toolbar's two are not offered, as in the workbench, and a rule's
 *     switch, a new rule's roads and "Add to Mock" are left as they
 *     were;
 *   - act by act, exactly what a person loses without it;
 *   - "Create new environment" follows an environment's create alone,
 *     a rule's switch a rule's pause alone, and a new rule and "Add to
 *     Mock" each the two acts of its press together, neither alone.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { EVERY_PANEL_OFFER, panelOffersOf } from '@openheaders/ui/panel/offers/panel-offers';
import { heldActsKey, heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const IMPORT_ALONE: readonly string[] = ['importDoor'];
const A_NEW_RULE_AND_IMPORT: readonly string[] = ['createRule', 'importDoor'];
const A_ROUTE_OF_A_MOCK_AND_IMPORT: readonly string[] = ['addToMock', 'importDoor'];

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'rule:create': A_NEW_RULE_AND_IMPORT,
  'rule:update': A_NEW_RULE_AND_IMPORT,
  'rule:pause': ['switchRule'],
  'request:create': IMPORT_ALONE,
  'request:update': IMPORT_ALONE,
  'template:create': IMPORT_ALONE,
  'template:update': IMPORT_ALONE,
  'environment:create': ['createEnvironment', 'importDoor'],
  'environment:update': IMPORT_ALONE,
  'workflow:create': IMPORT_ALONE,
  'workflow:update': IMPORT_ALONE,
  'mock:create': A_ROUTE_OF_A_MOCK_AND_IMPORT,
  'mock:update': A_ROUTE_OF_A_MOCK_AND_IMPORT,
  'spec:create': IMPORT_ALONE,
  'spec:update': IMPORT_ALONE,
  'certificate:update': IMPORT_ALONE,
};

describe('what the DevTools panel may write or ask the workbench to write', () => {
  it('is every answer for a person who holds every act', () => {
    const offers = panelOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
  });

  it('is every answer for a control drawn under no provider', () => {
    expect(EVERY_PANEL_OFFER).toEqual(panelOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));
  });

  it('is none for a read-only member', () => {
    expect(offered(panelOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it("holds the toolbar's two back while the page does not know yet what the person holds, and leaves a rule's switch, a new rule's roads and \"Add to Mock\" as they were", () => {
    const notKnownYet = heldActsOfKey(heldActsKey({ snapshot: null, ownRealm: true, workspaceId: 'workspace-team' }));

    expect(notKnownYet.known).toBe(false);
    expect(offered(panelOffersOf(notKnownYet))).toEqual(['addToMock', 'createRule', 'switchRule']);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its writes', (act) => {
    expect(lostWithout(act, panelOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });

  it('is "Create new environment" alone for who may only make an environment', () => {
    expect(offered(panelOffersOf(aPersonWhoHolds(['workspace:read', 'environment:create'])))).toEqual([
      'createEnvironment',
    ]);
  });

  it("is a rule's switch alone for who may only pause a rule", () => {
    expect(offered(panelOffersOf(aPersonWhoHolds(['workspace:read', 'rule:pause'])))).toEqual(['switchRule']);
  });

  it('is a new rule alone for who may only make and update a rule', () => {
    expect(offered(panelOffersOf(aPersonWhoHolds(['workspace:read', 'rule:create', 'rule:update'])))).toEqual([
      'createRule',
    ]);
  });

  it.each([['rule:create'], ['rule:update']] as const)('is no new rule with %s alone', (act) => {
    expect(offered(panelOffersOf(aPersonWhoHolds(['workspace:read', act])))).toEqual([]);
  });

  it('is "Add to Mock" alone for who may only make and update a mock', () => {
    expect(offered(panelOffersOf(aPersonWhoHolds(['workspace:read', 'mock:create', 'mock:update'])))).toEqual([
      'addToMock',
    ]);
  });

  it.each([['mock:create'], ['mock:update']] as const)('is no "Add to Mock" with %s alone', (act) => {
    expect(offered(panelOffersOf(aPersonWhoHolds(['workspace:read', act])))).toEqual([]);
  });
});
