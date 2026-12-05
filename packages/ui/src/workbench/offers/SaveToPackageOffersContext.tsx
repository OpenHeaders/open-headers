/**
 * SaveToPackageOffersContext — hands the shell's answers about "Save to
 * Package Library" to the Scripts tab, which six editors mount and none
 * of them writes for.
 *
 * Mounted by the workbench shell. A surface that mounts none gives its
 * Scripts tabs both acts.
 */

import type React from 'react';
import { createContext, useContext } from 'react';
import { EVERY_SAVE_TO_PACKAGE_OFFER, type SaveToPackageOffers } from './save-to-package-offers';

const SaveToPackageOffersContext = createContext<SaveToPackageOffers>(EVERY_SAVE_TO_PACKAGE_OFFER);

export const SaveToPackageOffersProvider: React.FC<{
  offers: SaveToPackageOffers;
  children: React.ReactNode;
}> = ({ offers, children }) => (
  <SaveToPackageOffersContext.Provider value={offers}>{children}</SaveToPackageOffersContext.Provider>
);

export function useSaveToPackageOffers(): SaveToPackageOffers {
  return useContext(SaveToPackageOffersContext);
}
