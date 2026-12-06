/**
 * What scrolls under the row while a list is shown — home's cards, an
 * area's pages, a word's answers. A list with a name is shown where it
 * was left; a word's answers have none and start at their top with each
 * new word. A list come up to from a page shows that page's row — on
 * home its area's card — in view. Whatever is under the keys stays in
 * view.
 */

import type React from 'react';
import { useEffect, useRef } from 'react';
import type { DocsArrival, DocsReadTops } from './docs-reading';

interface DocsScrollProps {
  /** The name the list's top is kept under (`docsListName`); `null`
   *  over a word's answers. */
  keptAs: string | null;
  /** The word the answers are of. */
  word: string;
  /** The row or the card under the keys. */
  litId: string | null;
  /** How the window came to the list. */
  arrival: DocsArrival;
  tops: DocsReadTops;
  children: React.ReactNode;
}

const DocsScroll: React.FC<DocsScrollProps> = ({ keptAs, word, litId, arrival, tops, children }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: each word's answers are a new list, read from its top
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = keptAs === null ? 0 : (tops.lists.get(keptAs) ?? 0);
  }, [keptAs, word, tops]);

  // After the top is put back: the page come up from is marked as read.
  useEffect(() => {
    if (arrival.fromPage !== true) return;
    scrollRef.current?.querySelector('.oh-docs-row--read, .oh-docs-area--read')?.scrollIntoView({ block: 'nearest' });
  }, [arrival]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: what is lit is found in the DOM once `litId` has drawn it
  useEffect(() => {
    scrollRef.current?.querySelector('.oh-docs-row--lit, .oh-docs-area--lit')?.scrollIntoView({ block: 'nearest' });
  }, [litId]);

  return (
    <div
      ref={scrollRef}
      className="oh-docs-scroll"
      onScroll={(e) => {
        if (keptAs !== null) tops.lists.set(keptAs, e.currentTarget.scrollTop);
      }}
    >
      {children}
    </div>
  );
};

export default DocsScroll;
