/**
 * What a sidebar row carries, by the acts the person holds —
 * `rowOffersOf`.
 *
 * Pins:
 *   - a person who holds every act is offered every control;
 *   - a read-only member is offered none;
 *   - act by act, exactly the controls a person loses without it — a
 *     press that asks several acts goes with any one of them;
 *   - an act no row's control asks takes nothing away.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { rowOffersOf } from '@openheaders/ui/workbench/offers/row-offers';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const RULE_CONTAINER_MAKES = [
  'rules.collection.addFolder',
  'rules.collection.addRule',
  'rules.folder.addFolder',
  'rules.folder.addRule',
];
const TEMPLATE_CONTAINER_MAKES = ['templates.collection.addFolder', 'templates.folder.addFolder'];
const REQUEST_CONTAINER_MAKES = [
  'requests.collection.addFolder',
  'requests.collection.addRequest',
  'requests.folder.addFolder',
  'requests.folder.addRequest',
];
const WORKFLOW_FROM_REQUESTS = ['requests.collection.createWorkflow', 'requests.folder.createWorkflow'];

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'rule:create': [...RULE_CONTAINER_MAKES, 'templates.ruleFromSystemTemplate'],
  'rule:update': [
    ...RULE_CONTAINER_MAKES,
    'rules.collection.remove',
    'rules.collection.rename',
    'rules.folder.remove',
    'rules.folder.rename',
    'rules.move',
    'rules.rule.remove',
    'rules.rule.rename',
    'templates.ruleFromSystemTemplate',
  ],
  'rule:delete': ['rules.collection.remove', 'rules.folder.remove', 'rules.rule.remove'],
  'rule:pause': ['rules.collection.pause', 'rules.folder.pause', 'rules.rule.switchOnOff'],

  'template:create': TEMPLATE_CONTAINER_MAKES,
  'template:update': [
    ...TEMPLATE_CONTAINER_MAKES,
    'templates.collection.remove',
    'templates.collection.rename',
    'templates.folder.remove',
    'templates.folder.rename',
    'templates.move',
    'templates.template.remove',
    'templates.template.rename',
  ],
  'template:delete': ['templates.collection.remove', 'templates.folder.remove', 'templates.template.remove'],

  'request:create': [...REQUEST_CONTAINER_MAKES, 'requests.example.duplicate', 'requests.request.convertToGraphql'],
  'request:update': [
    ...REQUEST_CONTAINER_MAKES,
    'requests.collection.remove',
    'requests.collection.rename',
    'requests.example.duplicate',
    'requests.example.remove',
    'requests.example.rename',
    'requests.folder.remove',
    'requests.folder.rename',
    'requests.move',
    'requests.request.convertToGraphql',
    'requests.request.remove',
    'requests.request.rename',
  ],
  'request:delete': [
    'requests.collection.remove',
    'requests.example.remove',
    'requests.folder.remove',
    'requests.request.convertToGraphql',
    'requests.request.remove',
  ],

  'spec:update': [
    'specs.file.makeRoot',
    'specs.file.remove',
    'specs.file.rename',
    'specs.rulesFile.remove',
    'specs.spec.rename',
  ],
  'spec:delete': ['specs.spec.remove'],

  'mock:create': ['mocks.duplicate'],
  'mock:update': ['mocks.duplicate', 'mocks.rename'],
  'mock:delete': ['mocks.remove'],

  'environment:update': ['environments.rename'],
  'environment:delete': ['environments.remove'],

  'workflow:create': WORKFLOW_FROM_REQUESTS,
  'workflow:update': [...WORKFLOW_FROM_REQUESTS, 'workflows.rename'],
  'workflow:delete': ['workflows.remove'],
};

describe('what a sidebar row carries', () => {
  it('is every control for a person who holds every act', () => {
    const offers = rowOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
  });

  it('is no control for a read-only member', () => {
    expect(offered(rowOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its controls', (act) => {
    expect(lostWithout(act, rowOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });
});
