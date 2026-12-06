/**
 * The Docs window — a host's pages behind one row.
 *
 *   • The row holds Back and a search box. Back returns through the
 *     places left behind and ends on Contents, which is home; it is
 *     drawn only while there is somewhere to go.
 *   • A word in the box replaces what is shown with what it finds:
 *     pages, then the parts inside pages. Clearing the box — or Back —
 *     puts back what was under it.
 *   • A place come back to is shown where it was left; a place opened
 *     afresh — by a row, a link, an ask — starts at its top or its part.
 *   • A page says what it is filed under — its area, its group — over
 *     its own title, and ends in Previous and Next.
 *
 * Keys: ↑ ↓ move through a list and Enter opens the row under them;
 * Escape in the box clears it and does nothing else; on a page ← →
 * turn to the page before and the page after, and the scroll keys
 * scroll it.
 *
 * Each host (workbench, DevTools panel) hands in its own areas; where
 * the window is — the place shown, the trail back — is the host's
 * navigation (`docs-nav`).
 */

import type { MessageKey } from '@openheaders/i18n';
import type { InputRef } from 'antd';
import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { createPanelHeaderWiring, PanelHeader } from '@openheaders/ui/shared/dock-layout';
import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import DocsBar from './DocsBar';
import DocsList from './DocsList';
import DocsPage from './DocsPage';
import DocsPager from './DocsPager';
import { canGoBack } from './docs-nav';
import { createDocsReadTops, type DocsArrival } from './docs-reading';
import { type DocTexts, findWord, listDocs, rowsOf, searchDocs } from './docs-search';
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
  // A page these areas hold is read; anything else — Contents, or an
  // id nobody holds — is the list.
  const shown = place.kind === 'page' ? index.find(place.docId) : null;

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
  const listing = useMemo(
    () => (find === null ? listDocs(areas, texts) : searchDocs(areas, texts, find)),
    [areas, texts, find],
  );
  const page = find === null ? shown : null;
  const at = page === null ? -1 : index.sections.indexOf(page.section);
  const previous = index.sections[at - 1] ?? null;
  const next = page === null ? null : (index.sections[at + 1] ?? null);
  const rows = page === null ? rowsOf(listing) : [];
  // A word's first answer is under the keys from the start; Contents
  // waits for a key.
  const litId = rows.some((row) => row.docId === cursor) ? cursor : find !== null ? (rows[0]?.docId ?? null) : null;

  // An ask from outside pulls the keys into the window, so the scroll
  // keys work without a click.
  useEffect(() => {
    if (asks > 0) requestAnimationFrame(() => rootRef.current?.focus());
  }, [asks]);

  /** The keys follow what is shown: the box on Contents, the window on a page. */
  const settleFocus = (): void => {
    if (nav.getState().place.kind === 'contents') boxRef.current?.focus();
    else rootRef.current?.focus();
  };

  const open = (docId: string): void => {
    nav.go({ kind: 'page', docId });
    setTerm('');
    setCursor(null);
    setArrival({ returned: false });
    rootRef.current?.focus();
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
    } else {
      nav.back();
      setCursor(null);
      setArrival({ returned: true });
    }
    settleFocus();
  };

  const moveCursor = (step: 1 | -1): void => {
    if (rows.length === 0) return;
    const at = rows.findIndex((row) => row.docId === litId);
    if (at !== -1) {
      setCursor(rows[Math.min(rows.length - 1, Math.max(0, at + step))].docId);
      return;
    }
    // Nothing under the keys yet: they start from the page read last.
    setCursor((rows.find((row) => row.docId === readId) ?? rows[0]).docId);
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
        open(litId);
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
        canGoBack={word !== '' || canGoBack(navState)}
        onBack={back}
        boxRef={boxRef}
      />
      {page === null ? (
        <DocsList
          listing={listing}
          find={find}
          word={word}
          litId={litId}
          readId={readId}
          tops={tops}
          onOpen={open}
        />
      ) : (
        <>
          <DocsPage target={page} arrival={arrival} tops={tops} scrollRef={pageScrollRef} />
          <DocsPager previous={previous} next={next} onOpen={open} />
        </>
      )}
    </div>
  );
};

export default DocsPanel;
