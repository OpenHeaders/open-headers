/**
 * The Docs window — a host's pages behind one row.
 *
 *   • Home is a card an area; a card opens that area's own list of
 *     pages, or the page itself when the area holds one alone. A host
 *     of one area has no areas to choose among: its pages are home.
 *   • The row holds Back and a search box. Back goes up: from a page
 *     to its area's own list, from that list to home — and from a page
 *     straight to home where its area has no list of its own. However
 *     a page was come to, Back never turns to another page; that is
 *     Previous and Next. It is drawn only while there is somewhere up.
 *   • A word in the box replaces what is shown with what it finds:
 *     pages, then the parts inside pages. Clearing the box — or Back —
 *     puts back what was under it.
 *   • A place come back to is shown where it was left, and a list come
 *     up to from a page with that page's row in view; a place opened
 *     afresh — by a card, a row, a link, an ask — starts at its top or
 *     its part.
 *   • A page says what it is filed under — its area's mark, its area,
 *     its group — with its own title, and ends in Previous and Next.
 *
 * Keys: ↑ ↓ move through the cards or a list and Enter opens what is
 * under them; Escape in the box clears it and does nothing else; on a
 * page ← → turn to the page before and the page after, and the scroll
 * keys scroll it.
 *
 * Each host (workbench, DevTools panel) hands in its own areas; where
 * the window is — the place shown — is the host's navigation
 * (`docs-nav`).
 */

import type { MessageKey } from '@openheaders/i18n';
import type { InputRef } from 'antd';
import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { createPanelHeaderWiring, PanelHeader } from '@openheaders/ui/shared/dock-layout';
import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import DocsBar from './DocsBar';
import DocsHome from './DocsHome';
import DocsList from './DocsList';
import DocsPage from './DocsPage';
import DocsPager from './DocsPager';
import { DOCS_CONTENTS, type DocsPlace } from './docs-nav';
import { createDocsReadTops, type DocsArrival, docsListName } from './docs-reading';
import { type DocTexts, findWord, listArea, listAreas, rowsOf, searchDocs } from './docs-search';
import { buildDocIndex, type DocArea } from './registry';
import { useDocsNav, useDocsNavState } from './use-docs-nav';
import './docs-window.css';

interface DocsPanelProps {
  /** The pages this host's window holds, under the areas they are about. */
  areas: readonly DocArea[];
  /** The line the host says about a part of a page, where it has one —
   *  drawn under the part when a word finds it. */
  partSummaryKey?: (partId: string) => MessageKey | undefined;
  /** Optional title-bar `(i)` popover copy. Supplied by the workbench
   *  shell; the DevTools surface omits it. */
  info?: InfoPopoverContent;
  onClose: () => void;
}

function isTextEntry(target: EventTarget): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  );
}

/** A button or a link of the page: Space is its own press. */
function isControl(target: EventTarget): boolean {
  return target instanceof HTMLElement && target.closest('button, a') !== null;
}

const DocsPanel: React.FC<DocsPanelProps> = ({ areas, partSummaryKey, info, onClose }) => {
  const t = useT();
  const wiring = useMemo(() => createPanelHeaderWiring({ onHide: onClose }), [onClose]);
  const nav = useDocsNav();
  const navState = useDocsNavState();
  const { place, asks } = navState;

  const index = useMemo(() => buildDocIndex(areas), [areas]);
  // A page these areas hold is read, an area of theirs lists its own
  // pages; anything else — an id nobody holds among it — is home.
  const shown = place.kind === 'page' ? index.find(place.docId) : null;
  const onlyArea = areas.length === 1 ? areas[0] : null;
  const listed =
    onlyArea ?? (place.kind === 'area' ? (areas.find((area) => area.id === place.areaId) ?? null) : null);

  const [term, setTerm] = useState('');
  const [cursor, setCursor] = useState<string | null>(null);
  const [arrival, setArrival] = useState<DocsArrival>({ returned: false });
  const [tops] = useState(createDocsReadTops);
  const [readId, setReadId] = useState<string | null>(null);
  if (shown && shown.section.id !== readId) setReadId(shown.section.id);
  // An ask from outside is answered with the page asked for, not with
  // the answers to a word typed before it.
  const [answeredAsks, setAnsweredAsks] = useState(asks);
  if (answeredAsks !== asks) {
    setAnsweredAsks(asks);
    setTerm('');
    setCursor(null);
    setArrival({ returned: false });
  }

  const rootRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<InputRef>(null);
  const pageScrollRef = useRef<HTMLDivElement>(null);

  const word = term.trim();
  const find = useMemo(() => (word === '' ? null : findWord(word)), [word]);
  const texts = useMemo<DocTexts>(
    () => ({
      text: (key) => t(key),
      partSummary: (partId) => {
        const key = partSummaryKey?.(partId);
        return key === undefined ? null : t(key);
      },
    }),
    [t, partSummaryKey],
  );
  const cards = useMemo(() => listAreas(areas, texts), [areas, texts]);
  // A word's answers, else the pages of the area listed; `null` on home.
  const listing = useMemo(() => {
    if (find !== null) return searchDocs(areas, texts, find);
    return listed === null ? null : listArea(listed, texts);
  }, [areas, texts, find, listed]);
  const page = find === null ? shown : null;
  const at = page === null ? -1 : index.sections.indexOf(page.section);
  const previous = index.sections[at - 1] ?? null;
  const next = page === null ? null : (index.sections[at + 1] ?? null);
  const onHome = page === null && listing === null;
  // What the keys move through: home's cards by their areas, a list's
  // rows by what they open, nothing on a page.
  const keyIds = useMemo(() => {
    if (page !== null) return [];
    return listing === null ? cards.map((card) => card.areaId) : rowsOf(listing).map((row) => row.docId);
  }, [page, listing, cards]);
  // A word's first answer is under the keys from the start; home and an
  // area's list wait for a key.
  const litId = cursor !== null && keyIds.includes(cursor) ? cursor : find !== null ? (keyIds[0] ?? null) : null;
  const readAreaId = readId === null ? null : (index.find(readId)?.area.id ?? null);
  // An area's own list says the area over its pages and keeps its own
  // place; a host of one area has no area to say, and its list is home.
  const ownList = find === null && onlyArea === null ? listed : null;
  const listHead = ownList === null ? null : (cards.find((card) => card.areaId === ownList.id) ?? null);
  const listKeptAs = find !== null ? null : docsListName(ownList?.id ?? null);
  // What stands above the place shown, under a word or not: a page's
  // area's own list, and home above a list — or above a page whose area
  // has no list of its own, holding the page alone or being the host's
  // one area. Nothing stands above home.
  const shownAreaOpens = shown === null ? null : (cards.find((card) => card.areaId === shown.area.id)?.opens ?? null);
  const above: DocsPlace | null =
    shown !== null
      ? onlyArea === null && shownAreaOpens?.kind === 'area'
        ? shownAreaOpens
        : DOCS_CONTENTS
      : onlyArea === null && listed !== null
        ? DOCS_CONTENTS
        : null;

  // An ask from outside pulls the keys into the window, so the scroll
  // keys work without a click.
  useEffect(() => {
    if (asks > 0) requestAnimationFrame(() => rootRef.current?.focus());
  }, [asks]);

  /** The keys follow what is shown: the window on a page, the box over cards or a list. */
  const settleFocus = (): void => {
    if (nav.getState().place.kind === 'page') rootRef.current?.focus();
    else boxRef.current?.focus();
  };

  const goTo = (to: DocsPlace): void => {
    // An area's list opened by its card is read from its top.
    if (to.kind === 'area') tops.lists.delete(docsListName(to.areaId));
    nav.go(to);
    setTerm('');
    setCursor(null);
    setArrival({ returned: false });
    settleFocus();
  };

  const open = (docId: string): void => goTo({ kind: 'page', docId });

  const openLit = (): void => {
    if (litId === null) return;
    const card = onHome ? cards.find((candidate) => candidate.areaId === litId) : undefined;
    if (card !== undefined) goTo(card.opens);
    else if (!onHome) open(litId);
  };

  /** What the box holds changes; emptied, what was under the answers is come back to. */
  const changeTerm = (next: string): void => {
    setTerm(next);
    setCursor(null);
    if (word !== '' && next.trim() === '') setArrival({ returned: true });
  };

  const back = (): void => {
    if (word !== '') {
      changeTerm('');
    } else if (above !== null) {
      nav.go(above);
      setCursor(null);
      setArrival({ returned: true, fromPage: shown !== null });
    }
    settleFocus();
  };

  const moveCursor = (step: 1 | -1): void => {
    if (keyIds.length === 0) return;
    const at = litId === null ? -1 : keyIds.indexOf(litId);
    if (at !== -1) {
      setCursor(keyIds[Math.min(keyIds.length - 1, Math.max(0, at + step))]);
      return;
    }
    // Nothing under the keys yet: they start from the page read last,
    // or on home from its area.
    const start = onHome ? readAreaId : readId;
    setCursor(start !== null && keyIds.includes(start) ? start : keyIds[0]);
  };

  const scrollPage = (key: string): boolean => {
    const container = pageScrollRef.current;
    if (!container) return false;
    // A step scales with the window so it feels the same narrow and
    // wide; rapid presses add up rather than queue animations.
    const step = Math.max(160, Math.round(container.clientHeight * 0.3));
    const screen = container.clientHeight - 24;
    if (key === 'ArrowDown') container.scrollBy({ top: step, behavior: 'auto' });
    else if (key === 'ArrowUp') container.scrollBy({ top: -step, behavior: 'auto' });
    else if (key === 'PageDown' || key === ' ') container.scrollBy({ top: screen, behavior: 'auto' });
    else if (key === 'PageUp') container.scrollBy({ top: -screen, behavior: 'auto' });
    else if (key === 'Home') container.scrollTo({ top: 0, behavior: 'smooth' });
    else if (key === 'End') container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    else return false;
    return true;
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    const inBox = e.target === boxRef.current?.input;
    if (e.key === 'Escape') {
      // Only the box's own Escape, and only to clear it: an Escape
      // meant for a card over the window never moves the window.
      if (inBox && term !== '') {
        e.preventDefault();
        e.stopPropagation();
        changeTerm('');
      }
      return;
    }
    // A modifier belongs to someone else — Shift with an arrow extends
    // a selection of the page's own text.
    if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (page === null) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        moveCursor(e.key === 'ArrowDown' ? 1 : -1);
      } else if (e.key === 'Enter' && inBox && litId !== null) {
        e.preventDefault();
        openLit();
      }
      return;
    }
    if (isTextEntry(e.target) || (e.key === ' ' && isControl(e.target))) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const beside = e.key === 'ArrowLeft' ? previous : next;
      if (beside) {
        e.preventDefault();
        open(beside.id);
      }
      return;
    }
    if (scrollPage(e.key)) e.preventDefault();
  };
  return (
    <div
      ref={rootRef}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the window takes the keys an ask hands it, for its scroll keys
      tabIndex={-1}
      className="rules-right-panel rules-right-panel--docs oh-docs-window"
      data-active-section={page?.section.id}
      onKeyDown={onKeyDown}
    >
      <PanelHeader wiring={wiring} title={<strong>{t('shared.docs.title')}</strong>} info={info} />
      <DocsBar
        term={term}
        onTerm={changeTerm}
        canGoBack={word !== '' || above !== null}
        onBack={back}
        boxRef={boxRef}
      />
      {page !== null ? (
        <>
          <DocsPage target={page} arrival={arrival} tops={tops} scrollRef={pageScrollRef} />
          <DocsPager previous={previous} next={next} onOpen={open} />
        </>
      ) : listing !== null ? (
        <DocsList
          listing={listing}
          head={listHead}
          keptAs={listKeptAs}
          find={find}
          word={word}
          litId={litId}
          readId={readId}
          arrival={arrival}
          tops={tops}
          onOpen={open}
        />
      ) : (
        <DocsHome
          cards={cards}
          litId={litId}
          readAreaId={readAreaId}
          arrival={arrival}
          tops={tops}
          onOpen={(card) => goTo(card.opens)}
        />
      )}
    </div>
  );
};

export default DocsPanel;
