/**
 * What the card on a `{{reference}}` may write, for the person looking
 * at it — one answer a place a variable is kept in, worked out once from
 * the acts they hold and handed to every card on the page.
 *
 * A place's answer covers a value changed there and a variable made
 * there: both are the same press. A secret of the Vault is the person's
 * own and asks nothing, so the Vault has no answer here.
 *
 * A live variable's card has three more: the override typed over its
 * workflow's value, that workflow's run, and the road to a new workflow
 * where none fills the name.
 *
 * A mock's card starts the mock: where that goes to the workspace's
 * server, the card follows the server's answers (`mock-run-offers`).
 *
 * Each answer is one press of the table, and a mock's are those of the
 * server it may run at: nothing here names an act.
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { type Press, pressOffered } from '@openheaders/ui/shared/permissions/press-acts';
import type { CollectionFamily } from '@openheaders/ui/shared/variables';
import { EVERY_MOCK_RUN_OFFER, type MockRunOffers, serverMockRunOffersOf } from './mock-run-offers';

export interface VariableOffers {
  readonly save: {
    /** A variable of an environment. */
    readonly environment: boolean;
    /** A variable of the workspace. */
    readonly workspace: boolean;
    /** A variable of a collection, by the tree the collection is in. */
    readonly collection: Readonly<Record<CollectionFamily, boolean>>;
  };
  /** A live variable's value typed over its workflow's, and that override cleared. */
  readonly liveOverride: boolean;
  /** A live variable's workflow run from its card: Run and Run again. */
  readonly liveRun: boolean;
  /** The card's road to a new workflow, where no workflow fills the name. */
  readonly liveCreateWorkflow: boolean;
  /** A mock's card, where its Start goes to the workspace's server: what that server answers the person. */
  readonly mockAtServer: MockRunOffers;
}

/** Every write offered — what a card has on a surface that hands it no answers. */
export const EVERY_VARIABLE_OFFER: VariableOffers = {
  save: {
    environment: true,
    workspace: true,
    collection: { rule: true, request: true, template: true },
  },
  liveOverride: true,
  liveRun: true,
  liveCreateWorkflow: true,
  mockAtServer: EVERY_MOCK_RUN_OFFER,
};

export function variableOffersOf(held: HeldActs): VariableOffers {
  const offered = (press: Press): boolean => pressOffered(held, press);
  return {
    save: {
      environment: offered('environment-variables.save'),
      workspace: offered('workspace-variables.save'),
      collection: {
        rule: offered('rule-collection-variables.save'),
        request: offered('request-collection-variables.save'),
        template: offered('template-collection-variables.save'),
      },
    },
    liveOverride: offered('live-variable.override'),
    liveRun: offered('workflow.run'),
    liveCreateWorkflow: offered('workflow.create'),
    mockAtServer: serverMockRunOffersOf(held),
  };
}
