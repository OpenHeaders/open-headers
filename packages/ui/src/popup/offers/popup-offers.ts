/**
 * What the popup and the side panel may offer to make, for the person
 * looking at them — one answer a control, worked out once from the acts
 * they hold on the active workspace and handed to the home's cards and
 * the workspace pill. The onboarding page reads its own offers by the
 * same answers.
 *
 * Nothing is written from these surfaces: each offer is a way into the
 * workbench, where the thing is made and its Save writes. Each answer is
 * one press of the table: nothing here names an act.
 *
 * Until the page knows what the person holds, every answer is yes. These
 * surfaces are opened often and for a moment, and the page learns the
 * answers a few frames after its first draw: a control held back until
 * then would come in late at every open, for a person who holds it. A
 * press made in those frames is judged as every press is.
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { type Press, pressOffered } from '@openheaders/ui/shared/permissions/press-acts';

export interface PopupOffers {
  /** "New rule": a new rule's tab in the workbench. */
  readonly newRule: boolean;
  /** "New request": a new request's tab in the workbench. */
  readonly newRequest: boolean;
  /** The plus beside Workflows: a new workflow's draft in the workbench. */
  readonly newWorkflow: boolean;
  /** A door to the workbench's import: the workspace list's Import, the onboarding page's Migrate. */
  readonly importDoor: boolean;
}

/** Every offer made — what a control has where no answers are handed to it. */
export const EVERY_POPUP_OFFER: PopupOffers = {
  newRule: true,
  newRequest: true,
  newWorkflow: true,
  importDoor: true,
};

export function popupOffersOf(held: HeldActs): PopupOffers {
  if (!held.known) return EVERY_POPUP_OFFER;
  const offered = (press: Press): boolean => pressOffered(held, press);
  return {
    newRule: offered('rule.create'),
    newRequest: offered('request.create'),
    newWorkflow: offered('workflow.create'),
    importDoor: offered('import.workspace-file'),
  };
}
