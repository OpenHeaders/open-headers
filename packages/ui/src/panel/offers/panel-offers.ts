/**
 * What the DevTools panel's toolbar may ask the workbench to write, for
 * the person looking at it — one answer a control, worked out once from
 * the acts they hold on the active workspace and handed to the two lists
 * that draw them.
 *
 * Each answer is one press of the table: nothing here names an act. A
 * press reads as not offered until the page knows what the person holds,
 * as it does in the workbench: both controls sit inside a list a person
 * opens, so neither is on the page in the panel's first frames.
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { pressOffered } from '@openheaders/ui/shared/permissions/press-acts';

export interface PanelOffers {
  /** The workspace list's Import: a door to the workbench's import. */
  readonly importDoor: boolean;
  /** The environment list's "Create new environment": a new environment's tab in the workbench. */
  readonly createEnvironment: boolean;
}

/** Every write offered — what a control has where no answers are handed to it. */
export const EVERY_PANEL_OFFER: PanelOffers = { importDoor: true, createEnvironment: true };

export function panelOffersOf(held: HeldActs): PanelOffers {
  return {
    importDoor: pressOffered(held, 'import.workspace-file'),
    createEnvironment: pressOffered(held, 'environment.create'),
  };
}
