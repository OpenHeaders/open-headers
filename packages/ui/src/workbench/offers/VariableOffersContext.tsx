/**
 * VariableOffersContext — hands the shell's answers about variable
 * writes to the cards on a `{{reference}}`, which sit above the tab area
 * and take no inputs from a tab.
 *
 * Mounted by the workbench shell and by the DevTools panel's app. A
 * surface that mounts none gives its cards every write.
 */

import type React from 'react';
import { createContext, useContext } from 'react';
import { EVERY_VARIABLE_OFFER, type VariableOffers } from './variable-offers';

const VariableOffersContext = createContext<VariableOffers>(EVERY_VARIABLE_OFFER);

export const VariableOffersProvider: React.FC<{
  offers: VariableOffers;
  children: React.ReactNode;
}> = ({ offers, children }) => (
  <VariableOffersContext.Provider value={offers}>{children}</VariableOffersContext.Provider>
);

export function useVariableOffers(): VariableOffers {
  return useContext(VariableOffersContext);
}
