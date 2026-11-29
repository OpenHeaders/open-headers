/**
 * Searchable-document model — the unit the search engine scans.
 *
 * A surface projects whatever it searches to flat docs on the UI
 * thread — an id, the source it belongs to, plain-text sections — so
 * the worker knows nothing of the surface's own shapes and a doc is
 * strings all the way down: syncing one is a cheap structured clone,
 * and an unchanged doc never re-ships (see `SearchClient`'s
 * version-diffed sync).
 *
 * The engine is generic over the doc: whatever a surface adds to
 * {@link SearchDocCore} (what a match opens, a label, a time) rides to
 * the worker and comes back on the doc's result group.
 */

export interface SearchDocSection {
  name: string;
  text: string;
}

export interface SearchDocCore {
  /** Unique among every doc one client syncs. */
  docId: string;
  /** Which of its surface's sources the doc belongs to — a search names the sources it scans. */
  source: string;
  sections: ReadonlyArray<SearchDocSection>;
}

/**
 * One document the client keeps in sync with the worker's cache: the
 * projection (`build`) runs only when `version` differs from what the
 * worker already holds.
 *
 * A version is a token compared with `Object.is` — an unchanged object
 * reference, an equal string — or a LIST of such tokens compared one by
 * one. The list is for a surface whose entities are re-made on every
 * change, so that no reference survives: it passes the doc's own
 * section texts, and equal text means "same doc".
 */
export interface SearchDocInput<D extends SearchDocCore = SearchDocCore> {
  docId: string;
  source: D['source'];
  version: unknown;
  build: () => D;
}

export interface SearchMatch {
  lineNumber: number;
  /**
   * 1-based column within `lineNumber` where the match begins.
   */
  column: number;
  lineText: string;
  section: string;
  /**
   * 0-based index of this match within its section.
   */
  sectionIndex: number;
}

/** A doc's matches, under everything the doc carries but its text. */
export type SearchGroupOf<D extends SearchDocCore> = Omit<D, 'sections'> & {
  matches: SearchMatch[];
  /** True hit count for the document. Greater than `matches.length`
   *  when the per-doc or global streaming cap clipped the rows — the
   *  scan keeps counting past the caps so totals stay honest. */
  totalMatches: number;
};

/**
 * Where a doc FIRST says the query — what a list of the docs
 * themselves needs: that the doc matches, and one line that shows it.
 */
export interface SearchFirstHit {
  docId: string;
  section: string;
  /** The matched line, windowed around the match. */
  text: string;
  /** Where the match begins in `text`. */
  at: number;
  /** The match's length. */
  length: number;
  /** The line holds more before `text` begins. */
  cut: boolean;
}
