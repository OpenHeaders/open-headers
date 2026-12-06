/**
 * PanelOffersContext — hands the panel's one read of what the person may
 * write to the toolbar's workspace list and environment list, to a
 * rule's window and to a request's openers of a new rule, which take no
 * inputs from each other.
 *
 * Mounted by the panel's app. A control drawn under no provider has
 * every write.
 */

import type React from 'react';
import { createContext, useContext } from 'react';
import { EVERY_PANEL_OFFER, type PanelOffers } from './panel-offers';

const PanelOffersContext = createContext<PanelOffers>(EVERY_PANEL_OFFER);

export const PanelOffersProvider: React.FC<{
  offers: PanelOffers;
  children: React.ReactNode;
}> = ({ offers, children }) => <PanelOffersContext.Provider value={offers}>{children}</PanelOffersContext.Provider>;

export function usePanelOffers(): PanelOffers {
  return useContext(PanelOffersContext);
}
