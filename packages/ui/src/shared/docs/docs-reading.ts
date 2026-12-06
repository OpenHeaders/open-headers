/**
 * Where a reader was in the Docs window, so that coming back to a place
 * — a list by Back, any place by clearing a word typed over it — shows
 * it where it was left, while a place opened afresh starts at its top
 * or its part.
 */

/** How far down each place was read. Written by scrolling, so it is
 *  held outside React state: keeping a place draws nothing. */
export interface DocsReadTops {
  /** By list name (`docsListName`); a list never read is at its top. */
  readonly lists: Map<string, number>;
  /** By page id; a page never read is at its top. */
  readonly pages: Map<string, number>;
}

/** The name a list's top is kept under: an area's own list, or home
 *  when `areaId` is `null`. */
export function docsListName(areaId: string | null): string {
  return areaId === null ? 'home' : `area:${areaId}`;
}

export function createDocsReadTops(): DocsReadTops {
  return { lists: new Map(), pages: new Map() };
}

/** How the window came to what it shows. Each arrival is a new object,
 *  so the same place arrived at again is landed on again. */
export interface DocsArrival {
  /** Come back to, and so shown where it was left; `false` when it was
   *  opened afresh — by a row, a link or an ask. */
  readonly returned: boolean;
  /** Come up to from one of its pages: that page — its row in a list,
   *  its area's card on home — is brought into view. */
  readonly fromPage?: boolean;
}
