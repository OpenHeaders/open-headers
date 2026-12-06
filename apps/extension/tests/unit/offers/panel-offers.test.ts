/**
 * What the DevTools panel's toolbar may ask the workbench to write, by
 * the acts the person holds on the active workspace — `panelOffersOf`.
 *
 * Pins:
 *   - a person who holds every act has both, and that is what a control
 *     drawn under no provider has;
 *   - a read-only member has neither;
 *   - while the page does not know yet what the person holds, neither is
 *     offered, as in the workbench;
 *   - act by act, exactly what a person loses without it;
 *   - "Create new environment" follows an environment's create alone.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { EVERY_PANEL_OFFER, panelOffersOf } from '@openheaders/ui/panel/offers/panel-offers';
import { heldActsKey, heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const IMPORT_ALONE: readonly string[] = ['importDoor'];

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'rule:create': IMPORT_ALONE,
  'rule:update': IMPORT_ALONE,
  'request:create': IMPORT_ALONE,
  'request:update': IMPORT_ALONE,
  'template:create': IMPORT_ALONE,
  'template:update': IMPORT_ALONE,
  'environment:create': ['createEnvironment', 'importDoor'],
  'environment:update': IMPORT_ALONE,
  'workflow:create': IMPORT_ALONE,
  'workflow:update': IMPORT_ALONE,
  'mock:create': IMPORT_ALONE,
  'mock:update': IMPORT_ALONE,
  'spec:create': IMPORT_ALONE,
  'spec:update': IMPORT_ALONE,
  'certificate:update': IMPORT_ALONE,
};

describe("what the DevTools panel's toolbar may ask the workbench to write", () => {
  it('is both for a person who holds every act', () => {
    const offers = panelOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
  });

  it('is both for a control drawn under no provider', () => {
    expect(EVERY_PANEL_OFFER).toEqual(panelOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));
  });

  it('is neither for a read-only member', () => {
    expect(offered(panelOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it('is neither while the page does not know yet what the person holds', () => {
    const notKnownYet = heldActsOfKey(heldActsKey({ snapshot: null, ownRealm: true, workspaceId: 'workspace-team' }));

    expect(notKnownYet.known).toBe(false);
    expect(offered(panelOffersOf(notKnownYet))).toEqual([]);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its writes', (act) => {
    expect(lostWithout(act, panelOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });

  it('is "Create new environment" alone for who may only make an environment', () => {
    expect(offered(panelOffersOf(aPersonWhoHolds(['workspace:read', 'environment:create'])))).toEqual([
      'createEnvironment',
    ]);
  });
});
