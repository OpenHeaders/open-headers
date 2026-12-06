/**
 * What the popup and the side panel may write, for the person looking
 * at them — one answer a control, worked out once from the acts they
 * hold on the active workspace and handed to the three tables, the
 * workspace pill and the tour.
 *
 * Each answer is one press of the table: nothing here names an act.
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
  readonly rule: {
    /** "Add rule": a new rule's tab in the workbench, whose Save writes. */
    readonly add: boolean;
    /** A rule's switch. Where not offered it stays and cannot be moved. */
    readonly switchOnOff: boolean;
    /** The bin on a rule's row. */
    readonly remove: boolean;
  };
  /** A collection's or a folder's switch, which pauses every rule inside. It stays and cannot be moved. */
  readonly pauseRuleTree: boolean;
  /** A door to the workbench's import: the workspace list's Import, the tour's migrate. */
  readonly importDoor: boolean;
}

/** Every write offered — what a control has where no answers are handed to it. */
export const EVERY_POPUP_OFFER: PopupOffers = {
  rule: { add: true, switchOnOff: true, remove: true },
  pauseRuleTree: true,
  importDoor: true,
};

export function popupOffersOf(held: HeldActs): PopupOffers {
  if (!held.known) return EVERY_POPUP_OFFER;
  const offered = (press: Press): boolean => pressOffered(held, press);
  return {
    rule: {
      add: offered('rule.create'),
      switchOnOff: offered('rule.switch'),
      remove: offered('rule.delete'),
    },
    pauseRuleTree: offered('rule-tree.pause'),
    importDoor: offered('import.workspace-file'),
  };
}
