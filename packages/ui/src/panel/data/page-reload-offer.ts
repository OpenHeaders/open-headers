/**
 * The host's way to load the inspected page again, drawn where a line's way
 * forward is the page making its requests anew — a rule saved from a listed
 * request applies from the next one.
 *
 * The detail panes are shared by every host and hold no tab, so the surface
 * that mounts them provides the offer. A surface that cannot reload the
 * page provides nothing, and the line stands alone.
 */

import { createContext, useContext } from 'react';

export interface PageReloadOffer {
  readonly onReload: () => void;
  /** The reload chord as this platform writes it; empty where none is bound. */
  readonly shortcut: string;
}

export const PageReloadOfferContext = createContext<PageReloadOffer | null>(null);

export function usePageReloadOffer(): PageReloadOffer | null {
  return useContext(PageReloadOfferContext);
}
