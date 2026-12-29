/**
 * The presses — what each press of a control that writes asks of the
 * person, as the acts the workspace's server judges its batches by.
 *
 * One row a press, named by what the person does. A row lists every act
 * the press's batches ask, so a control is offered only where the whole
 * press would be accepted. Most presses ask more than their own verb:
 *
 *   - a thing made or removed in a tree also takes or frees a slot in
 *     its parent's order, which is the tree's `update`;
 *   - a thing made with members of its own — a spec's files, a mock's
 *     routes, a workflow's steps — writes them as its `update`.
 *
 * The rows are not typed from memory: a suite presses each one through
 * its own write client against the engine, holds the row to the batches
 * sent, and has the engine's gate take them from a person who holds
 * exactly the row (`press-acts-proof`).
 *
 * Three presses write nothing themselves, and each one's row is what the
 * host writes when its work ends: a workflow's run — the value it
 * captured, and a draft variable brought live by its first value — and
 * an access token got or refreshed, the token the exchange came back
 * with.
 *
 * One press sends nothing and leaves nothing: a Stop cuts a run on the
 * host it goes on. Its row is the act the control is offered on — the
 * act an agent's Stop is judged by — and the same suite holds that no
 * batch is sent for it.
 */

import type { WorkspaceAct } from '@openheaders/core/identity';
import type { HeldActs } from './held-acts';

export const PRESS_ACTS = {
  'rule-collection.create': ['rule:create', 'rule:update'],
  'rule-collection.rename': ['rule:update'],
  'rule-collection.delete': ['rule:delete', 'rule:update'],
  'rule-folder.create': ['rule:create', 'rule:update'],
  'rule-folder.rename': ['rule:update'],
  'rule-folder.delete': ['rule:delete', 'rule:update'],
  'rule.create': ['rule:create', 'rule:update'],
  'rule.rename': ['rule:update'],
  'rule.delete': ['rule:delete', 'rule:update'],
  'rule.restore': ['rule:create', 'rule:update'],
  'rule.switch': ['rule:pause'],
  'rule-tree.pause': ['rule:pause'],
  'rule-tree.move': ['rule:update'],
  'rule-collection-variables.save': ['rule:update'],

  'template-collection.create': ['template:create', 'template:update'],
  'template-collection.rename': ['template:update'],
  'template-collection.delete': ['template:delete', 'template:update'],
  'template-folder.create': ['template:create', 'template:update'],
  'template-folder.rename': ['template:update'],
  'template-folder.delete': ['template:delete', 'template:update'],
  'template.create': ['template:create', 'template:update'],
  'template.rename': ['template:update'],
  'template.delete': ['template:delete', 'template:update'],
  'template-tree.move': ['template:update'],
  'template-collection-variables.save': ['template:update'],

  'request-collection.create': ['request:create', 'request:update'],
  'request-collection.rename': ['request:update'],
  'request-collection.delete': ['request:delete', 'request:update'],
  'request-folder.create': ['request:create', 'request:update'],
  'request-folder.rename': ['request:update'],
  'request-folder.delete': ['request:delete', 'request:update'],
  'request.create': ['request:create', 'request:update'],
  'request.rename': ['request:update'],
  'request.delete': ['request:delete', 'request:update'],
  'request.convert-to-graphql': ['request:create', 'request:update', 'request:delete'],
  'request-example.create': ['request:create', 'request:update'],
  'request-example.rename': ['request:update'],
  'request-example.duplicate': ['request:create', 'request:update'],
  'request-example.delete': ['request:delete', 'request:update'],
  'request-tree.move': ['request:update'],
  'request-collection-variables.save': ['request:update'],
  'sample-collection.add': [
    'request:create',
    'request:update',
    'spec:create',
    'spec:update',
    'mock:create',
    'mock:update',
    'workflow:create',
    'workflow:update',
  ],
  'access-token.get': ['request:run'],
  'access-token.refresh': ['request:run'],
  'access-token.disconnect': ['request:run'],

  'spec.create': ['spec:create', 'spec:update'],
  'spec.rename': ['spec:update'],
  'spec.delete': ['spec:delete'],
  'spec-file.rename': ['spec:update'],
  'spec-file.make-root': ['spec:update'],
  'spec-file.delete': ['spec:update'],
  'spec-rules.delete': ['spec:update'],
  'spec.generate-collection': ['request:create', 'request:update'],
  'spec.update-collection': ['request:create', 'request:update', 'request:delete'],

  'mock.create': ['mock:create', 'mock:update'],
  'mock.rename': ['mock:update'],
  'mock.duplicate': ['mock:create', 'mock:update'],
  'mock.delete': ['mock:delete'],

  'environment.create': ['environment:create'],
  'environment.rename': ['environment:update'],
  'environment.delete': ['environment:delete'],
  'environment-variables.save': ['environment:update'],
  'workspace-variables.save': ['environment:update'],

  'workflow.create': ['workflow:create', 'workflow:update'],
  'workflow.rename': ['workflow:update'],
  'workflow.delete': ['workflow:delete'],
  'workflow.run': ['workflow:run', 'workflow:update'],
  'workflow.stop': ['workflow:stop'],
  'workflow.pause-schedule': ['workflow:pause'],
  'live-variable.create': ['workflow:create'],
  'live-variable.rename': ['workflow:update'],
  'live-variable.delete': ['workflow:delete'],
  'live-variable.override': ['workflow:update'],

  'script-package.create': ['script:create'],
  'script-package.append': ['script:update'],
  'script-package.delete': ['script:delete'],

  'trusted-certificate.add': ['certificate:update'],
  'trusted-certificate.rename': ['certificate:update'],
  'trusted-certificate.remove': ['certificate:update'],

  'workspace-file.upload': ['file:create'],
  'workspace-file.rename': ['file:update'],
  'workspace-file.delete': ['file:delete'],

  'fallback-order.move': ['workflow:run'],
  'fallback-order.remove': ['workflow:run'],

  'workspace.move': ['workspace:update'],
  'workspace.color-and-icon': ['workspace:update'],
  'workspace.edit': ['workspace:update'],
  'workspace.delete': ['workspace:delete'],
  'workspace.visibility': ['workspace:update', 'workspace:visibility'],

  'import.source': [
    'request:create',
    'request:update',
    'spec:create',
    'spec:update',
    'environment:create',
    'environment:update',
    'rule:create',
    'rule:update',
  ],
  'import.workspace-file': [
    'rule:create',
    'rule:update',
    'request:create',
    'request:update',
    'template:create',
    'template:update',
    'environment:create',
    'environment:update',
    'workflow:create',
    'workflow:update',
    'mock:create',
    'mock:update',
    'spec:create',
    'spec:update',
    'certificate:update',
  ],
} as const satisfies Record<string, readonly WorkspaceAct[]>;

export type Press = keyof typeof PRESS_ACTS;

/** Whether a press is offered: every act its batch asks is held. */
export function pressOffered(held: HeldActs, press: Press): boolean {
  return held.holdsEvery(PRESS_ACTS[press]);
}
