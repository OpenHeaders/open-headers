/**
 * What may be made, by the acts the person holds — `createOffersOf`.
 *
 * Pins:
 *   - a person who holds every act may make every kind of thing;
 *   - a read-only member may make none (a request's new tab, which
 *     writes nothing, is no part of the table: `create-roads`);
 *   - act by act, exactly the kinds a person loses without it: the
 *     sample collection goes with any one of the eight it asks, an
 *     import's door with any one of the fifteen a workspace file asks;
 *   - the door asks a workspace file's press alone, which holds: the
 *     page's own landing asks no act a workspace file's does not.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { PRESS_ACTS } from '@openheaders/ui/shared/permissions/press-acts';
import { createOffersOf } from '@openheaders/ui/workbench/offers/create-offers';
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
