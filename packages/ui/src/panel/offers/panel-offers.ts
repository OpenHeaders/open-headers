/**
 * What the DevTools panel may write at once or ask the workbench to
 * write, for the person looking at it — one answer a control, worked out
 * once from the acts they hold on the active workspace and handed to the
 * toolbar's two lists and to a rule's window.
 *
 * Each answer is one press of the table: nothing here names an act.
 *
 * The toolbar's two read as not offered until the page knows what the
 * person holds, as they do in the workbench: both sit inside a list a
 * person opens, so neither is on the page in the panel's first frames.
 * A rule's switch is the panel's own and is drawn as before until the
 * page knows the person may not move it, as the Saves beside it are: who
 * may write sees no frame change at any open.
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { pressOffered } from '@openheaders/ui/shared/permissions/press-acts';

export interface PanelOffers {
  /** The workspace list's Import: a door to the workbench's import. */
  readonly importDoor: boolean;
  /** The environment list's "Create new environment": a new environment's tab in the workbench. */
  readonly createEnvironment: boolean;
  /** The switch in a rule's window. Where not offered it stays and cannot be moved. */
  readonly switchRule: boolean;
}

/** Every write offered — what a control has where no answers are handed to it. */
export const EVERY_PANEL_OFFER: PanelOffers = { importDoor: true, createEnvironment: true, switchRule: true };

export function panelOffersOf(held: HeldActs): PanelOffers {
  return {
    importDoor: pressOffered(held, 'import.workspace-file'),
    createEnvironment: pressOffered(held, 'environment.create'),
    switchRule: !held.known || pressOffered(held, 'rule.switch'),
  };
}
