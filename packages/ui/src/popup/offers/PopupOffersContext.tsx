/**
 * PopupOffersContext — hands the app's one read of what the person may
 * make to the home's cards, the workspace pill and the tour, which sit
 * apart in the popup's tree and take no inputs from each other.
 *
 * Mounted by the popup's app, which the side panel mounts too. A
 * control drawn under no provider has every offer.
 */

import type React from 'react';
import { createContext, useContext } from 'react';
import { EVERY_POPUP_OFFER, type PopupOffers } from './popup-offers';

const PopupOffersContext = createContext<PopupOffers>(EVERY_POPUP_OFFER);

export const PopupOffersProvider: React.FC<{
  offers: PopupOffers;
  children: React.ReactNode;
}> = ({ offers, children }) => <PopupOffersContext.Provider value={offers}>{children}</PopupOffersContext.Provider>;

export function usePopupOffers(): PopupOffers {
  return useContext(PopupOffersContext);
}
