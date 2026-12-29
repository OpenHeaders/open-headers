/**
 * What may be made, by the acts the person holds — `createOffersOf` and
 * the "+" that names no place.
 *
 * Pins:
 *   - a person who holds every act may make every kind of thing;
 *   - a read-only member may make none — and is still offered an HTTP
 *     request's new tab, which writes nothing;
 *   - act by act, exactly the kinds a person loses without it: the
 *     sample collection goes with any one of the eight it asks, an
 *     import's door with any one of the fifteen a workspace file asks;
 *   - the door asks a workspace file's press alone, which holds: the
 *     page's own landing asks no act a workspace file's does not;
 *   - a request of a kind with no new tab, started from a "+" that names
 *     no place, also asks a collection's create where the workspace has
 *     none.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { PRESS_ACTS } from '@openheaders/ui/shared/permissions/press-acts';
import {
  type CreateOffers,
  createOffersOf,
  offersRequestWithNoPlace,
} from '@openheaders/ui/workbench/offers/create-offers';
import { ALL_REQUEST_KINDS, type RequestKind } from '@openheaders/ui/workbench/request-kind-menu';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'rule:create': ['importDoor', 'rule', 'ruleCollection', 'ruleFolder'],
  'rule:update': ['importDoor', 'rule', 'ruleCollection', 'ruleFolder'],
  'template:create': ['importDoor', 'templateCollection'],
  'template:update': ['importDoor', 'templateCollection'],
  'request:create': ['importDoor', 'request', 'requestCollection', 'requestFolder', 'sampleCollection'],
  'request:update': ['importDoor', 'request', 'requestCollection', 'requestFolder', 'sampleCollection'],
  'spec:create': ['importDoor', 'sampleCollection', 'spec'],
  'spec:update': ['importDoor', 'sampleCollection', 'spec'],
  'mock:create': ['importDoor', 'mock', 'sampleCollection'],
  'mock:update': ['importDoor', 'mock', 'sampleCollection'],
  'environment:create': ['environment', 'importDoor'],
  'environment:update': ['importDoor'],
  'certificate:update': ['importDoor'],
  'script:create': ['scriptPackage'],
  'workflow:create': ['importDoor', 'liveVariable', 'sampleCollection', 'workflow'],
  'workflow:update': ['importDoor', 'sampleCollection', 'workflow'],
};

const KINDS: readonly RequestKind[] = ALL_REQUEST_KINDS.map((kind) => kind.key);

const offeredKinds = (offers: CreateOffers, hasRequestCollection: boolean): RequestKind[] =>
  KINDS.filter((kind) => offersRequestWithNoPlace(offers, kind, hasRequestCollection));

describe('what may be made', () => {
  it('is every kind of thing for a person who holds every act', () => {
    const offers = createOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
  });

  it('is nothing for a read-only member', () => {
    expect(offered(createOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its kinds', (act) => {
    expect(lostWithout(act, createOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });
});

describe("an import's door", () => {
  it("leads to no landing that asks an act a workspace file's does not", () => {
    const ofAWorkspaceFile: readonly WorkspaceAct[] = PRESS_ACTS['import.workspace-file'];

    expect(PRESS_ACTS['import.source'].filter((act) => !ofAWorkspaceFile.includes(act))).toEqual([]);
  });
});

describe('a request started from a "+" that names no place', () => {
  it("is an HTTP request's new tab for a read-only member, and no other kind", () => {
    expect(offeredKinds(createOffersOf(A_PERSON_WHO_ONLY_READS), true)).toEqual(['http']);
  });

  it('is every kind for a person who holds every act, with a collection or with none', () => {
    const offers = createOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offeredKinds(offers, true)).toEqual(KINDS);
    expect(offeredKinds(offers, false)).toEqual(KINDS);
  });

  it("asks a collection's create too where the workspace has none", () => {
    const offers: CreateOffers = { ...createOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING), requestCollection: false };

    expect(offeredKinds(offers, true)).toEqual(KINDS);
    expect(offeredKinds(offers, false)).toEqual(['http']);
  });
});
