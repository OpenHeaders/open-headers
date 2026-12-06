/**
 * Home of the Docs window on a host of several areas: a card an area —
 * its mark, its name, one line on what it is and how many pages it
 * holds; an area new to the window says so beside its name. A card
 * opens the area's own list, or the page itself when the area holds one
 * alone. The area read last carries the primary border, the card under
 * the keys is washed.
 */

import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import DocsScroll from './DocsScroll';
import { type DocsArrival, type DocsReadTops, docsListName } from './docs-reading';
import type { DocAreaCard } from './docs-search';

interface DocsHomeProps {
  cards: readonly DocAreaCard[];
  /** The card under the keys, by its area. */
  litId: string | null;
  /** The area of the page read last. */
  readAreaId: string | null;
  arrival: DocsArrival;
  tops: DocsReadTops;
  onOpen: (card: DocAreaCard) => void;
}

const DocsHome: React.FC<DocsHomeProps> = ({ cards, litId, readAreaId, arrival, tops, onOpen }) => {
  const t = useT();
  return (
    <DocsScroll keptAs={docsListName(null)} word="" litId={litId} arrival={arrival} tops={tops}>
      {cards.map((card) => {
        const classes = ['oh-docs-area'];
        if (card.areaId === litId) classes.push('oh-docs-area--lit');
        if (card.areaId === readAreaId) classes.push('oh-docs-area--read');
        return (
          <button
            key={card.areaId}
            type="button"
            className={classes.join(' ')}
            data-docs-area={card.areaId}
            onClick={() => onOpen(card)}
          >
            <span className="oh-docs-area-mark">{card.mark}</span>
            <span className="oh-docs-area-text">
              <span className="oh-docs-area-line">
                <span className="oh-docs-area-name">{card.name}</span>
                {card.isNew && <span className="oh-docs-area-new">{t('shared.docs.newArea')}</span>}
              </span>
              <span className="oh-docs-area-says">{card.summary}</span>
            </span>
            <span className="oh-docs-area-count">
              {t('shared.docs.pageCount', { count: card.pageCount })}
              <span aria-hidden="true">{' ›'}</span>
            </span>
          </button>
        );
      })}
    </DocsScroll>
  );
};

export default DocsHome;
