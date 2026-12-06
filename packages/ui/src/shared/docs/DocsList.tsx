/**
 * The Docs window's list — Contents, or what a word found. A row is its
 * page's icon in a tile, a title and one line under it; a part says
 * which page it sits in. The row under the keys is washed, the page
 * read last is filled with its tile lit, and a found word is marked
 * where it stands. Contents is shown where it was left; what a word
 * found starts at its top.
 */

import type React from 'react';
import { useEffect, useRef } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { DocsReadTops } from './docs-reading';
import type { DocListing, DocRow, WordFinder } from './docs-search';

interface DocsListProps {
  listing: DocListing;
  /** The word being looked for; `null` on Contents. */
  find: WordFinder | null;
  /** The word as typed, for the sentence an empty answer says. */
  word: string;
  /** The row under the keys. */
  litId: string | null;
  /** The page read last. */
  readId: string | null;
  tops: DocsReadTops;
  onOpen: (docId: string) => void;
}

const Marked: React.FC<{ text: string; find: WordFinder | null }> = ({ text, find }) => {
  const ranges = find?.(text) ?? [];
  if (ranges.length === 0) return text;
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (start > at) parts.push(text.slice(at, start));
    parts.push(
      <mark key={start} className="oh-docs-mark">
        {text.slice(start, end)}
      </mark>,
    );
    at = end;
  }
  if (at < text.length) parts.push(text.slice(at));
  return parts;
};

const DocsList: React.FC<DocsListProps> = ({ listing, find, word, litId, readId, tops, onOpen }) => {
  const t = useT();
  const scrollRef = useRef<HTMLDivElement>(null);
  const onContents = find === null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: each word's answers are a new list, read from its top
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = onContents ? tops.contents : 0;
  }, [word, onContents, tops]);

  // The row the keys moved to stays in view.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the lit row is found in the DOM once `litId` has drawn it
  useEffect(() => {
    scrollRef.current?.querySelector('.oh-docs-row--lit')?.scrollIntoView({ block: 'nearest' });
  }, [litId]);

  const row = (entry: DocRow): React.ReactNode => {
    const classes = ['oh-docs-row'];
    if (entry.docId === litId) classes.push('oh-docs-row--lit');
    else if (entry.docId === readId) classes.push('oh-docs-row--read');
    return (
      <button
        key={entry.docId}
        type="button"
        className={classes.join(' ')}
        data-docs-row={entry.docId}
        onClick={() => onOpen(entry.docId)}
      >
        <span className="oh-docs-row-tile">{entry.icon}</span>
        <span className="oh-docs-row-text">
          <span className="oh-docs-row-title">
            <Marked text={entry.title} find={find} />
            {entry.page !== null && ' '}
            {entry.page !== null && (
              <span className="oh-docs-row-in">{t('shared.docs.partIn', { page: entry.page })}</span>
            )}
          </span>
          {entry.summary !== null && (
            <span className="oh-docs-row-summary">
              <Marked text={entry.summary} find={find} />
            </span>
          )}
        </span>
      </button>
    );
  };

  const empty = listing.pages.length === 0 && listing.parts.length === 0;
  return (
    <div
      ref={scrollRef}
      className="oh-docs-scroll"
      onScroll={(e) => {
        if (onContents) tops.contents = e.currentTarget.scrollTop;
      }}
    >
      {empty && <div className="oh-docs-none">{t('shared.docs.noAnswers', { term: word })}</div>}
      {listing.pages.map((group) => (
        <div key={group.id}>
          {group.label !== null && <div className="oh-docs-group">{group.label}</div>}
          {group.rows.map(row)}
        </div>
      ))}
      {listing.parts.length > 0 && (
        <div>
          <div className="oh-docs-group">{t('shared.docs.insideAPage')}</div>
          {listing.parts.map(row)}
        </div>
      )}
    </div>
  );
};

export default DocsList;
