/**
 * What the Workflow Status window offers, by the acts the person holds —
 * `workflowStatusOffersOf`.
 *
 * Pins:
 *   - a person who holds every act has every control;
 *   - a read-only member has none;
 *   - act by act, exactly the controls a person loses without it: a
 *     row's Run now with either of the two acts a run's writes ask, its
 *     Stop with a workflow's stop alone, its Pause with a workflow's
 *     pause alone, and the empty window's Create workflow with either of
 *     the two a workflow's create asks.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { workflowStatusOffersOf } from '@openheaders/ui/workbench/offers/workflow-status-offers';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'workflow:create': ['createWorkflow'],
  'workflow:update': ['createWorkflow', 'run'],
  'workflow:run': ['run'],
  'workflow:stop': ['stop'],
  'workflow:pause': ['pauseSchedule'],
};

describe('what the Workflow Status window offers', () => {
  it('is every control for a person who holds every act', () => {
    const offers = workflowStatusOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
  });

  it('is nothing for a read-only member', () => {
    expect(offered(workflowStatusOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its controls', (act) => {
    expect(lostWithout(act, workflowStatusOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });
});
