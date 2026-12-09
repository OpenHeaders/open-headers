/**
 * What "Save to Package Library" may write from a script's selection, by
 * the acts the person holds — `saveToPackageOffersOf` — and whether the
 * menu's entry is drawn — `offersSaveToPackage`.
 *
 * Pins:
 *   - a person who holds every act has both acts, and that is what a
 *     surface handed no answers gives its Scripts tabs;
 *   - a read-only member has neither;
 *   - act by act, exactly what a person loses without it: "New Package"
 *     with a package's create, a package's row with its update;
 *   - the entry is drawn where either act is held, and only there.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import {
  EVERY_SAVE_TO_PACKAGE_OFFER,
  offersSaveToPackage,
  saveToPackageOffersOf,
} from '@openheaders/ui/workbench/offers/save-to-package-offers';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'script:create': ['newPackage'],
  'script:update': ['append'],
};

describe('what "Save to Package Library" may write', () => {
  it('is both acts for a person who holds every act', () => {
    const offers = saveToPackageOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
  });

  it('is both acts on a surface handed no answers', () => {
    expect(EVERY_SAVE_TO_PACKAGE_OFFER).toEqual(saveToPackageOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));
  });

  it('is neither for a read-only member', () => {
    expect(offered(saveToPackageOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its writes', (act) => {
    expect(lostWithout(act, saveToPackageOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });
});

describe('the menu\'s "Save to Package Library"', () => {
  it('is drawn for who may make a package and may not add to one', () => {
    const offers = saveToPackageOffersOf(aPersonWhoHolds(['workspace:read', 'script:create']));

    expect(offered(offers)).toEqual(['newPackage']);
    expect(offersSaveToPackage(offers)).toBe(true);
  });

  it('is drawn for who may add to a package and may not make one', () => {
    const offers = saveToPackageOffersOf(aPersonWhoHolds(['workspace:read', 'script:update']));

    expect(offered(offers)).toEqual(['append']);
    expect(offersSaveToPackage(offers)).toBe(true);
  });

  it('is not drawn for a read-only member', () => {
    expect(offersSaveToPackage(saveToPackageOffersOf(A_PERSON_WHO_ONLY_READS))).toBe(false);
  });

  it('is not drawn for who may only delete a package', () => {
    const offers = saveToPackageOffersOf(aPersonWhoHolds(['workspace:read', 'script:delete']));

    expect(offersSaveToPackage(offers)).toBe(false);
  });
});
