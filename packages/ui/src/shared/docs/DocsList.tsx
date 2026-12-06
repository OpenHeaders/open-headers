/**
 * A list of the Docs window's pages — an area's own, under the area's
 * head, or what a word found. A row is its page's icon in a tile, a
 * title and one line under it; a part says which page it sits in. The
 * row under the keys is washed, the page read last is filled with its
 * tile lit, and a found word is marked where it stands.
 */

import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import DocsScroll from './DocsScroll';
import type { DocsArrival, DocsReadTops } from './docs-reading';
import type { DocAreaCard, DocListing, DocRow, WordFinder } from './docs-search';

interface DocsListProps {
  listing: DocListing;
  /** The area the pages are of, said over them; `null` over a word's
   *  answers and on a host of one area. */
  head: DocAreaCard | null;
  /** The name the list's top is kept under; `null` over a word's answers. */
  keptAs: string | null;
  /** The word being looked for; `null` on an area's list. */
  find: WordFinder | null;
  /** The word as typed, for the sentence an empty answer says. */
  word: string;
  /** The row under the keys. */
  litId: string | null;
  /** The page read last. */
  readId: string | null;
  arrival: DocsArrival;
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

const DocsList: React.FC<DocsListProps> = ({
  listing,
  head,
  keptAs,
  find,
  word,
  litId,
  readId,
  arrival,
  tops,
  onOpen,
}) => {
  const t = useT();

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
    <DocsScroll keptAs={keptAs} word={word} litId={litId} arrival={arrival} tops={tops}>
      {head !== null && (
        <div className="oh-docs-area-head" data-docs-area-head={head.areaId}>
          <span className="oh-docs-area-head-mark">{head.mark}</span>
          <div>
            <div className="oh-docs-area-head-name">{head.name}</div>
            <div className="oh-docs-area-head-says">{head.summary}</div>
          </div>
        </div>
      )}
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
    </DocsScroll>
  );
};

export default DocsList;
