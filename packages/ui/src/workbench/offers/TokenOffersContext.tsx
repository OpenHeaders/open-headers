/**
 * TokenOffersContext — hands the shell's answers about an access token
 * to the OAuth editor, which a request's Authorization tab, a
 * collection's and a folder's mount and none of them writes for.
 *
 * Mounted by the workbench shell. A surface that mounts none gives its
 * OAuth editors every press.
 */

import type React from 'react';
import { createContext, useContext } from 'react';
import { EVERY_TOKEN_OFFER, type TokenOffers } from './token-offers';

const TokenOffersContext = createContext<TokenOffers>(EVERY_TOKEN_OFFER);

export const TokenOffersProvider: React.FC<{
  offers: TokenOffers;
  children: React.ReactNode;
}> = ({ offers, children }) => <TokenOffersContext.Provider value={offers}>{children}</TokenOffersContext.Provider>;

export function useTokenOffers(): TokenOffers {
  return useContext(TokenOffersContext);
}
