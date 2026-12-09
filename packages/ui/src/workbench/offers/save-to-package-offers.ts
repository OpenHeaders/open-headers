/**
 * What "Save to Package Library" may write from a script's selection,
 * for the person looking at it — one answer each of its two acts, worked
 * out once from the acts they hold and handed to every Scripts tab on
 * the page.
 *
 * Each answer is one press of the table: nothing here names an act.
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { pressOffered } from '@openheaders/ui/shared/permissions/press-acts';

export interface SaveToPackageOffers {
  /** "New Package": a package made of the selection. */
  readonly newPackage: boolean;
  /** A package's row: the selection added to the end of its source. */
  readonly append: boolean;
}

/** Both acts offered — what a Scripts tab has on a surface that hands it no answers. */
export const EVERY_SAVE_TO_PACKAGE_OFFER: SaveToPackageOffers = { newPackage: true, append: true };

export function saveToPackageOffersOf(held: HeldActs): SaveToPackageOffers {
  return {
    newPackage: pressOffered(held, 'script-package.create'),
    append: pressOffered(held, 'script-package.append'),
  };
}

/** Whether the menu's entry is drawn: it leads somewhere only where one of its acts is held. */
export function offersSaveToPackage(offers: SaveToPackageOffers): boolean {
  return offers.newPackage || offers.append;
}
