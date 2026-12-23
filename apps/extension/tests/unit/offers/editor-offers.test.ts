/**
 * What an open tab carries beyond its Save, by the acts the person holds
 * — `editorOffersOf`.
 *
 * Pins:
 *   - a person who holds every act has every control;
 *   - a read-only member has none;
 *   - act by act, exactly the controls a person loses without it: a
 *     rule's switch and a container's Pause go together, Save as Template
 *     goes with either of the two acts a template's create asks, a
 *     request's convert with any of the three its press asks and its
 *     Save Response with either of the two a saved example asks, a spec
 *     tab's Generate Collection with either of the two a request's
 *     create asks and its Update with those or a request's delete, the
 *     Live Variables page's Delete with a workflow's delete, the Package
 *     Library's with a script's, and a breadcrumb's rename with its own
 *     thing's update alone;
 *   - a workflow's Run, a live variable's Refresh and the Live Variables
 *     page's go together, with either of the two acts a run's writes
 *     ask; a run's Stop goes with a workflow's stop alone, the schedule's
 *     Pause with a workflow's pause alone, and a live variable's override
 *     with a workflow's update;
 *   - what the workspace's server answers about a mock's run goes with
 *     the run of a mock, and a call opened whole with a mock's calls;
 *   - what it answers about a request's send goes with the run of a
 *     request alone.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { editorOffersOf } from '@openheaders/ui/workbench/offers/editor-offers';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'rule:create': ['rule.restore'],
  'rule:update': ['rename.collection.rule', 'rename.folder.rule', 'rename.rule', 'rule.restore'],
  'rule:pause': ['rule.switchOnOff', 'ruleContainer.pause'],
  'template:create': ['rule.saveAsTemplate'],
  'template:update': ['rename.collection.template', 'rename.folder.template', 'rule.saveAsTemplate'],
  'request:create': [
    'request.convertToGraphql',
    'request.saveResponse',
    'spec.generateCollection',
    'spec.updateCollection',
  ],
  'request:update': [
    'rename.collection.request',
    'rename.folder.request',
    'rename.request',
    'request.convertToGraphql',
    'request.saveResponse',
    'spec.generateCollection',
    'spec.updateCollection',
  ],
  'request:delete': ['request.convertToGraphql', 'spec.updateCollection'],
  'request:run': ['request.sendAtServer'],
  'environment:update': ['rename.environment'],
  'spec:update': ['rename.spec'],
  'mock:update': ['rename.mock'],
  'mock:run': ['mockAtServer.run'],
  'mock:calls': ['mockAtServer.rawCalls'],
  'workflow:update': [
    'liveVariable.override',
    'liveVariable.refresh',
    'liveVariables.refresh',
    'rename.liveVariable',
    'rename.workflow',
    'workflow.run',
  ],
  'workflow:run': ['liveVariable.refresh', 'liveVariables.refresh', 'workflow.run'],
  'workflow:stop': ['workflow.stop'],
  'workflow:pause': ['workflow.pauseSchedule'],
  'workflow:delete': ['liveVariables.delete'],
  'script:delete': ['packageLibrary.delete'],
};

describe('what an open tab carries beyond its Save', () => {
  it('is every control for a person who holds every act', () => {
    const offers = editorOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
  });

  it('is nothing for a read-only member', () => {
    expect(offered(editorOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its controls', (act) => {
    expect(lostWithout(act, editorOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });
});
