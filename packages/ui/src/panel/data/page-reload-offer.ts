/**
 * The host's way to load the inspected page again, drawn where a line's way
 * forward is the page making its requests anew — a rule saved from a listed
 * request applies from the next one.
 *
 * The detail panes are shared by every host and hold no tab, so the surface
 * that mounts them provides the offer. A surface that cannot reload the
 * page provides nothing, and the line stands alone.
 */

import { createContext, type ReactNode, useContext } from 'react';

export const PageReloadOfferContext = createContext<ReactNode>(null);

export function usePageReloadOffer(): ReactNode {
  return useContext(PageReloadOfferContext);
}
