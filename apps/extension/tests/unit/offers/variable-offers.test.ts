/**
 * What the card on a `{{reference}}` may write, by the acts the person
 * holds — `variableOffersOf`.
 *
 * Pins:
 *   - a person who holds every act has every write, and that is what a
 *     surface handed no answers gives its cards;
 *   - a read-only member has none;
 *   - act by act, exactly the writes a person loses without it: an
 *     environment's variables and the workspace's go together, a
 *     collection's with its own tree's update alone, a live variable's
 *     override with a workflow's update, its workflow's run with either
 *     of the two acts a run's writes ask, the road to a new workflow
 *     with either of the two its create asks, and what the workspace's
 *     server answers a mock's card with the act each answer is judged by.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { EVERY_VARIABLE_OFFER, variableOffersOf } from '@openheaders/ui/workbench/offers/variable-offers';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'environment:update': ['save.environment', 'save.workspace'],
  'rule:update': ['save.collection.rule'],
  'request:update': ['save.collection.request'],
  'template:update': ['save.collection.template'],
  'workflow:create': ['liveCreateWorkflow'],
  'workflow:update': ['liveCreateWorkflow', 'liveOverride', 'liveRun'],
  'workflow:run': ['liveRun'],
  'mock:run': ['mockAtServer.run'],
  'mock:calls': ['mockAtServer.rawCalls'],
};

describe('what a variable card may write', () => {
  it('is every write for a person who holds every act', () => {
    const offers = variableOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
  });

  it('is every write on a surface handed no answers', () => {
    expect(EVERY_VARIABLE_OFFER).toEqual(variableOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));
  });

  it('is nothing for a read-only member', () => {
    expect(offered(variableOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its writes', (act) => {
    expect(lostWithout(act, variableOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });
});
