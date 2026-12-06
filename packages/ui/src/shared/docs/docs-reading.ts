/**
 * Where a reader was in the Docs window, so that coming back to a place
 * — by Back, or by clearing a word typed over it — shows it where it
 * was left, while a place opened afresh starts at its top or its part.
 */

/** How far down each place was read. Written by scrolling, so it is
 *  held outside React state: keeping a place draws nothing. */
export interface DocsReadTops {
  contents: number;
  /** By page id; a page never read is at its top. */
  readonly pages: Map<string, number>;
}

export function createDocsReadTops(): DocsReadTops {
  return { contents: 0, pages: new Map() };
}

/** How the window came to what it shows. Each arrival is a new object,
 *  so the same place arrived at again is landed on again. */
export interface DocsArrival {
  /** Come back to, and so shown where it was left; `false` when it was
   *  opened afresh — by a row, a link or an ask. */
  readonly returned: boolean;
}
