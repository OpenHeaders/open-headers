/**
 * What a spec tab's Visual face shows: the tab's own text read as a
 * page, and the part its caret is in.
 *
 * Both come from what the tab says of itself — its live outline with
 * the text it was read from (`spec-live-outline`) and the chain of keys
 * down to its caret's part (`spec-live-caret`) — so the page is of the
 * text as it stands, saved or not, and the caret is the one focus the
 * page, the sidebar and the Spec Preview window share. A tab that shows
 * its text reads neither store and derives nothing.
 */

import { useMemo, useSyncExternalStore } from 'react';
import type { SpecCardSource } from '../spec-card';
import { getSpecLiveCarets, subscribeSpecLiveCarets } from '../spec-live-caret';
import { getSpecLiveOutlines, subscribeSpecLiveOutlines } from '../spec-live-outline';
import { specLiveSource } from '../spec-live-source';
import { specAcceptsInserts } from '../spec-outline-insert';
import { buildSpecPage, type SpecPage, specPageWrites } from '../spec-page';

export interface SpecVisual {
  /** What the page and an open row's card are read from. */
  source: SpecCardSource;
  /** Null for a text no page reads. */
  page: SpecPage | null;
  /** The outline keys down to the caret's part; empty in the document's head. */
  chain: readonly string[];
  /** The tab's text no longer parses: the page is of the last text that did. */
  behind: boolean;
  /**
   * The text takes a new part, a field more and a part taken out: it
   * has a page, parses as it stands, and is written in a syntax the
   * parts come in.
   */
  takesParts: boolean;
  /** The text takes a value written in place too: it takes parts, and is one its page writes values into. */
  takesValues: boolean;
}

const NO_CHAIN: readonly string[] = [];

/** Null while the face does not show, and until the tab's text has been read once. */
export function useSpecVisual(specUid: string, shown: boolean): SpecVisual | null {
  const outline = useSyncExternalStore(subscribeSpecLiveOutlines, () =>
    shown ? getSpecLiveOutlines().get(specUid) : undefined,
  );
  const chain = useSyncExternalStore(subscribeSpecLiveCarets, () =>
    shown ? getSpecLiveCarets().get(specUid) : undefined,
  );
  const source = useMemo(() => (outline === undefined ? null : specLiveSource(outline)), [outline]);
  const page = useMemo(() => (source === null ? null : buildSpecPage(source)), [source]);
  const behind = outline?.behind === true;
  const takesParts =
    outline !== undefined &&
    source !== null &&
    source.document !== null &&
    !behind &&
    specAcceptsInserts(outline.format, outline.syntax);
  const takesValues = takesParts && source !== null && specPageWrites(source);
  return useMemo(
    () => (source === null ? null : { source, page, chain: chain ?? NO_CHAIN, behind, takesParts, takesValues }),
    [source, page, chain, behind, takesParts, takesValues],
  );
}
