/**
 * The host's way to the Filter Syntax page on a filter box's toggles —
 * the longer read behind the box's `(i)` card.
 *
 * A host whose Docs window holds that page provides how to open it, and
 * every filter box under it offers "More information". A host with no
 * such page provides nothing, and the card shows no link.
 */

import { createContext, useContext } from 'react';

const FilterSyntaxDocsContext = createContext<(() => void) | null>(null);

export const FilterSyntaxDocsProvider = FilterSyntaxDocsContext.Provider;

/** Opens the host's page on the box's toggles; `null` where the host has none. */
export function useFilterSyntaxDocs(): (() => void) | null {
  return useContext(FilterSyntaxDocsContext);
}
