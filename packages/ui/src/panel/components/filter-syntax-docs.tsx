/**
 * The host's way to its Filter Syntax page — the longer read behind the
 * filter box's `(i)` card.
 *
 * A host whose Docs window holds that page provides how to open it, and
 * every filter box under it offers "More information". A host with no
 * such page provides nothing, and the card shows no link.
 */

import { createContext, useContext } from 'react';

const FilterSyntaxDocsContext = createContext<(() => void) | null>(null);

export const FilterSyntaxDocsProvider = FilterSyntaxDocsContext.Provider;

/** Opens the host's Filter Syntax page; `null` where the host has none. */
export function useFilterSyntaxDocs(): (() => void) | null {
  return useContext(FilterSyntaxDocsContext);
}
