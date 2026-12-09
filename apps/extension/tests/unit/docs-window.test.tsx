// @vitest-environment jsdom
/**
 * The Docs window, as a person meets it — one row (Back, a search box)
 * over home, a list or a page. Most of the suite stands on a host of
 * ONE area, whose pages are home; "a host of several areas" holds the
 * home of cards:
 *
 *   • on a host of several areas it opens on a card an area — mark,
 *     name, one line, how many pages, and "new" beside the name of an
 *     area new to the window; a card opens the area's own list
 *     under the area's head, or the page itself when the area holds one
 *     alone; Back returns to the cards, where the area read last is
 *     marked; the keys move through the cards as through a list;
 *   • on a host of one area it opens on that area's pages: each as its
 *     icon in a tile and a title over its summary, under its group, and
 *     no Back;
 *   • a row opens its page, which says what it is filed under — its
 *     area's mark, its area, then its group — with its own title, and
 *     ends in Previous and Next, each naming its page on hover;
 *   • a host of several areas files a word's answers under their
 *     areas; a host of one says no area;
 *   • Back goes up — from a page to its area's own list, from that
 *     list to home, and from a page straight to home where its area has
 *     no list of its own — however the page was come to, and never to
 *     another page; the page read last is marked where Back lands;
 *   • a word replaces what is shown with what it finds — pages, then the
 *     parts inside pages with the page they sit in — the word marked,
 *     and an empty answer said in a sentence; clearing the box, or Back,
 *     puts back what was under it;
 *   • opening an answer leaves nothing behind it: Back goes up from
 *     the answer's page;
 *   • a place come back to — a list by Back, any place by clearing a
 *     word typed over it — is shown where it was left, and a list come
 *     up to from a page brings that page's row into view; a place opened
 *     afresh, by a row, a turn of the page or an ask, starts at its top;
 *   • the keys: ↑ ↓ and Enter in a list, Escape only to clear the box
 *     and never to move a page, ← → to turn to the page before and the
 *     page after;
 *   • an ask from outside is answered with its page, a typed word or not;
 *   • the search reads the host's own pages and no others.
 */

import DocsPanel from '@openheaders/ui/shared/docs/DocsPanel';
import type { DocsNav } from '@openheaders/ui/shared/docs/docs-nav';
import type { DocArea } from '@openheaders/ui/shared/docs/registry';
import { Anchor } from '@openheaders/ui/shared/docs/shared';
import { DocsNavProvider, useDocsNav } from '@openheaders/ui/shared/docs/use-docs-nav';
import { docAnchorSummaryKey } from '@openheaders/ui/workbench/components/shared/doc-anchor-info';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

const ConditionsPage = () => (
  <Anchor id="url-regex">
    <p>the URL Regex card</p>
  </Anchor>
);
const ActionsPage = () => <p>the Actions page</p>;
const RedirectPage = () => (
  <Anchor id="redirect-regex">
    <p>the Regex redirect card</p>
  </Anchor>
);

const ShortcutsPage = () => <p>the Keyboard Shortcuts page</p>;

const INTERCEPTOR: DocArea = {
  id: 'http-rules',
  nameKey: 'workbench.sidebar.view.httpRules',
  summaryKey: 'workbench.docs.nav.area.httpRules.summary',
  mark: <i data-mark="http-rules" />,
  groups: [
    {
      labelKey: 'workbench.docs.nav.group.concepts',
      sections: [
        {
          id: 'conditions',
          titleKey: 'workbench.docs.nav.conditions.title',
          summaryKey: 'workbench.docs.nav.conditions.summary',
          icon: <i data-icon="conditions" />,
          Component: ConditionsPage,
          parts: [{ id: 'url-regex', titleKey: 'workbench.docs.body.conditions.urlRegexTitle' }],
        },
        {
          id: 'actions',
          titleKey: 'workbench.docs.nav.actions.title',
          summaryKey: 'workbench.docs.nav.actions.summary',
          icon: <i data-icon="actions" />,
          Component: ActionsPage,
        },
      ],
    },
    {
      labelKey: 'workbench.docs.nav.group.modifyRequests',
      sections: [
        {
          id: 'redirect',
          titleKey: 'workbench.docs.nav.redirect.title',
          summaryKey: 'workbench.docs.nav.redirect.summary',
          icon: <i data-icon="redirect" />,
          Component: RedirectPage,
          parts: [{ id: 'redirect-regex', titleKey: 'workbench.docs.body.redirect.regexTitle' }],
        },
      ],
    },
  ],
};

/** An area of one page: its group has no label, and its card opens the page. */
const WORKBENCH: DocArea = {
  id: 'workbench',
  nameKey: 'workbench.docs.nav.area.workbench',
  summaryKey: 'workbench.docs.nav.area.workbench.summary',
  mark: <i data-mark="workbench" />,
  groups: [
    {
      sections: [
        {
          id: 'keyboard-shortcuts',
          titleKey: 'workbench.docs.nav.keyboardShortcuts.title',
          summaryKey: 'workbench.docs.nav.keyboardShortcuts.summary',
          icon: <i data-icon="keyboard-shortcuts" />,
          Component: ShortcutsPage,
        },
      ],
    },
  ],
};

/** A host of one area — the interceptor's three pages under two labels. */
const AREAS: readonly DocArea[] = [INTERCEPTOR];
/** The interceptor with some of its groups alone. */
const interceptorWith = (from: number, to?: number): readonly DocArea[] => [
  { ...INTERCEPTOR, groups: INTERCEPTOR.groups.slice(from, to) },
];

let nav: DocsNav;

function NavProbe() {
  nav = useDocsNav();
  return null;
}

/** The window on a host: its pages, and whether it says a line about a part. */
function show(host: { areas?: readonly DocArea[]; saysOfParts?: boolean } = {}): void {
  render(
    <DocsNavProvider>
      <NavProbe />
      <DocsPanel
        areas={host.areas ?? AREAS}
        partSummaryKey={host.saysOfParts === false ? undefined : docAnchorSummaryKey}
        onClose={() => undefined}
      />
    </DocsNavProvider>,
  );
}

const root = (): HTMLElement => {
  const el = document.querySelector<HTMLElement>('.rules-right-panel--docs');
  if (el === null) throw new Error('the Docs window is not drawn');
  return el;
};
const box = (): HTMLElement => screen.getByRole('textbox', { name: 'Search docs' });
const backButton = (): HTMLElement | null => screen.queryByRole('button', { name: 'Back' });
const rows = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[data-docs-row]')];
const rowIds = (): string[] => rows().map((row) => row.getAttribute('data-docs-row') ?? '');
const row = (docId: string): HTMLElement => {
  const el = rows().find((candidate) => candidate.getAttribute('data-docs-row') === docId);
  if (el === undefined) throw new Error(`no row ${docId}`);
  return el;
};
const marked = (el: HTMLElement): string[] => [...el.querySelectorAll('mark')].map((mark) => mark.textContent ?? '');
const groupLabels = (): string[] => [...root().querySelectorAll('.oh-docs-group')].map((el) => el.textContent ?? '');
const tileIcon = (docId: string): string | null =>
  row(docId).querySelector('.oh-docs-row-tile > [data-icon]')?.getAttribute('data-icon') ?? null;
const kicker = (): string | null => root().querySelector('.oh-docs-kicker')?.textContent ?? null;
/** The area's mark a page draws before its head. */
const pageMark = (): string | null =>
  root()
    .querySelector('.oh-docs-page-head > .oh-docs-area-head-mark:first-child > [data-mark]')
    ?.getAttribute('data-mark') ?? null;
const cards = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[data-docs-area]')];
const cardIds = (): string[] => cards().map((el) => el.getAttribute('data-docs-area') ?? '');
const card = (areaId: string): HTMLElement => {
  const el = cards().find((candidate) => candidate.getAttribute('data-docs-area') === areaId);
  if (el === undefined) throw new Error(`no card ${areaId}`);
  return el;
};
const areaHead = (): string | null => root().querySelector('.oh-docs-area-head')?.textContent ?? null;
const litCards = (): string[] =>
  cards()
    .filter((el) => el.className.includes('oh-docs-area--lit'))
    .map((el) => el.getAttribute('data-docs-area') ?? '');
const readCards = (): string[] =>
  cards()
    .filter((el) => el.className.includes('oh-docs-area--read'))
    .map((el) => el.getAttribute('data-docs-area') ?? '');
const type = (word: string): void => {
  fireEvent.change(box(), { target: { value: word } });
};
const pageShown = (): string | null => root().getAttribute('data-active-section');

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Contents is home', () => {
  it('opens on every page of the host — its icon in a tile, a title over its summary, under its group — with no Back', () => {
    show();
    expect(pageShown()).toBeNull();
    expect(backButton()).toBeNull();
    expect(groupLabels()).toEqual(['Concepts', 'Modify Requests']);
    expect(rowIds()).toEqual(['conditions', 'actions', 'redirect']);
    expect(row('conditions').textContent).toBe(
      'ConditionsAND-matching filters that gate every rule — domains, URL patterns, methods, headers.',
    );
    expect(rowIds().map(tileIcon)).toEqual(['conditions', 'actions', 'redirect']);
    expect(root().querySelectorAll('.oh-docs-row--read, .oh-docs-row--lit')).toHaveLength(0);
  });

  it('opens a row’s page: its area’s mark before its area and its group and its own title, the page, and Back', () => {
    show();
    fireEvent.click(row('actions'));
    expect(pageShown()).toBe('actions');
    expect(pageMark()).toBe('http-rules');
    expect(root().querySelector('.oh-docs-page-head')?.textContent).toBe('Browser Interceptor · ConceptsActions');
    expect(kicker()).toBe('Browser Interceptor · Concepts');
    expect(root().querySelector('.oh-docs-kicker-area')?.textContent).toBe('Browser Interceptor');
    expect(screen.getByRole('heading', { level: 2, name: 'Actions' })).toBeTruthy();
    expect(screen.getByText('the Actions page')).toBeTruthy();
    expect(backButton()).not.toBeNull();
    expect(rows()).toHaveLength(0);
  });
});

describe('a host of several areas', () => {
  const several = { areas: [INTERCEPTOR, WORKBENCH] };
  const list = (): HTMLElement => {
    const el = root().querySelector<HTMLElement>('.oh-docs-scroll');
    if (el === null) throw new Error('no list is shown');
    return el;
  };

  it('opens on a card an area — its mark, its name, one line, how many pages — with no rows and no Back', () => {
    show(several);
    expect(pageShown()).toBeNull();
    expect(backButton()).toBeNull();
    expect(rows()).toHaveLength(0);
    expect(cardIds()).toEqual(['http-rules', 'workbench']);
    expect(card('http-rules').textContent).toBe(
      'Browser InterceptorRules that change the requests and responses of the pages you browse.3 pages ›',
    );
    expect(card('http-rules').querySelector('.oh-docs-area-mark > [data-mark]')?.getAttribute('data-mark')).toBe(
      'http-rules',
    );
    expect(card('workbench').querySelector('.oh-docs-area-count')?.textContent).toBe('1 page ›');
    expect(litCards()).toEqual([]);
    expect(readCards()).toEqual([]);
  });

  it('says an area is new beside its name, and nothing beside an area that is not', () => {
    show({ areas: [INTERCEPTOR, { ...WORKBENCH, isNew: true }] });
    expect(card('workbench').querySelector('.oh-docs-area-line')?.textContent).toBe('The workbenchnew');
    expect(card('workbench').querySelector('.oh-docs-area-name')?.textContent).toBe('The workbench');
    expect(card('workbench').querySelector('.oh-docs-area-new')?.textContent).toBe('new');
    expect(card('http-rules').querySelector('.oh-docs-area-new')).toBeNull();
    fireEvent.click(card('workbench'));
    expect(pageShown()).toBe('keyboard-shortcuts');
  });

  it('a card opens its area’s own list — the area said over its pages, under their labels — with the keys in the box', () => {
    show(several);
    fireEvent.click(card('http-rules'));
    expect(nav.getState().place).toEqual({ kind: 'area', areaId: 'http-rules' });
    expect(cards()).toHaveLength(0);
    expect(areaHead()).toBe('Browser InterceptorRules that change the requests and responses of the pages you browse.');
    expect(root().querySelector('.oh-docs-area-head-mark > [data-mark]')?.getAttribute('data-mark')).toBe('http-rules');
    expect(groupLabels()).toEqual(['Concepts', 'Modify Requests']);
    expect(rowIds()).toEqual(['conditions', 'actions', 'redirect']);
    expect(document.activeElement).toBe(box());
    fireEvent.click(backButton() as HTMLElement);
    expect(cardIds()).toEqual(['http-rules', 'workbench']);
    expect(backButton()).toBeNull();
    expect(nav.getState().place).toEqual({ kind: 'contents' });
  });

  it('a card of an area that holds one page opens the page itself under its own area’s mark, and Back goes up to the cards', () => {
    show(several);
    fireEvent.click(card('workbench'));
    expect(pageShown()).toBe('keyboard-shortcuts');
    expect(pageMark()).toBe('workbench');
    expect(kicker()).toBe('The workbench');
    fireEvent.click(backButton() as HTMLElement);
    expect(pageShown()).toBeNull();
    expect(cardIds()).toEqual(['http-rules', 'workbench']);
  });

  it('Back from a page goes up to its area’s list, the page read last marked there, then to home with its area marked', () => {
    show(several);
    fireEvent.click(card('http-rules'));
    fireEvent.click(row('redirect'));
    expect(kicker()).toBe('Browser Interceptor · Modify Requests');
    fireEvent.click(backButton() as HTMLElement);
    expect(nav.getState().place).toEqual({ kind: 'area', areaId: 'http-rules' });
    expect(areaHead()).toContain('Browser Interceptor');
    expect(row('redirect').className).toContain('oh-docs-row--read');
    expect(document.activeElement).toBe(box());
    fireEvent.click(backButton() as HTMLElement);
    expect(readCards()).toEqual(['http-rules']);
    expect(backButton()).toBeNull();
  });

  it('Back goes up from the page shown however it was come to — by Next, across areas, by an ask, by an answer — and never to another page', () => {
    show(several);
    fireEvent.click(card('http-rules'));
    fireEvent.click(row('conditions'));
    fireEvent.click(screen.getByRole('button', { name: 'Next: Actions' }));
    fireEvent.click(backButton() as HTMLElement);
    expect(pageShown()).toBeNull();
    expect(areaHead()).toContain('Browser Interceptor');
    expect(row('actions').className).toContain('oh-docs-row--read');
    // Read on into the next area: up from there is that area's — which
    // holds the page alone, so home.
    fireEvent.click(row('redirect'));
    fireEvent.click(screen.getByRole('button', { name: 'Next: Keyboard Shortcuts' }));
    fireEvent.click(backButton() as HTMLElement);
    expect(cardIds()).toEqual(['http-rules', 'workbench']);
    expect(readCards()).toEqual(['workbench']);
    expect(backButton()).toBeNull();
    // An ask from outside lands on a page with its area's list above it.
    act(() => nav.openDocs('redirect-regex'));
    expect(pageShown()).toBe('redirect');
    fireEvent.click(backButton() as HTMLElement);
    expect(areaHead()).toContain('Browser Interceptor');
    expect(row('redirect').className).toContain('oh-docs-row--read');
    fireEvent.click(backButton() as HTMLElement);
    expect(cardIds()).toEqual(['http-rules', 'workbench']);
    // An answer opened from home: up is its area's list, not home.
    type('actions');
    fireEvent.click(row('actions'));
    fireEvent.click(backButton() as HTMLElement);
    expect(pageShown()).toBeNull();
    expect(areaHead()).toContain('Browser Interceptor');
  });

  it('↓ and ↑ move through the cards and Enter opens the one under them', () => {
    show(several);
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(nav.getState().place).toEqual({ kind: 'contents' });
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    expect(litCards()).toEqual(['http-rules']);
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    expect(litCards()).toEqual(['workbench']);
    fireEvent.keyDown(box(), { key: 'ArrowUp' });
    expect(litCards()).toEqual(['http-rules']);
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(nav.getState().place).toEqual({ kind: 'area', areaId: 'http-rules' });
    // In the list the keys start afresh, and Enter opens a row.
    expect(root().querySelectorAll('.oh-docs-row--lit')).toHaveLength(0);
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(pageShown()).toBe('conditions');
  });

  it('the keys start on home from the area of the page read last, and Enter on a card of one page opens the page', () => {
    show(several);
    fireEvent.click(card('workbench'));
    fireEvent.click(backButton() as HTMLElement);
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    expect(litCards()).toEqual(['workbench']);
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(pageShown()).toBe('keyboard-shortcuts');
  });

  it('an area’s list come back to is shown where it was left; opened by its card it starts at its top; home keeps its own place', () => {
    show(several);
    fireEvent.scroll(list(), { target: { scrollTop: 30 } });
    fireEvent.click(card('http-rules'));
    expect(list().scrollTop).toBe(0);
    fireEvent.scroll(list(), { target: { scrollTop: 120 } });
    fireEvent.click(row('actions'));
    fireEvent.click(backButton() as HTMLElement);
    expect(list().scrollTop).toBe(120);
    fireEvent.click(backButton() as HTMLElement);
    expect(list().scrollTop).toBe(30);
    fireEvent.click(card('http-rules'));
    expect(list().scrollTop).toBe(0);
  });

  it('a list come up to from a page brings that page’s row into view, home its area’s card — a list opened by its card, come up to from a list or put back from under a word brings nothing', () => {
    const broughtIntoView = (): unknown[] => vi.mocked(Element.prototype.scrollIntoView).mock.contexts;
    show(several);
    fireEvent.click(card('http-rules'));
    fireEvent.click(row('redirect'));
    expect(broughtIntoView()).toHaveLength(0);
    fireEvent.click(backButton() as HTMLElement);
    expect(broughtIntoView()).toHaveLength(1);
    expect(broughtIntoView()[0]).toBe(row('redirect'));
    type('zebra');
    type('');
    fireEvent.click(backButton() as HTMLElement);
    fireEvent.click(card('http-rules'));
    expect(broughtIntoView()).toHaveLength(1);
    fireEvent.click(backButton() as HTMLElement);
    fireEvent.click(card('workbench'));
    fireEvent.click(backButton() as HTMLElement);
    expect(broughtIntoView()).toHaveLength(2);
    expect(broughtIntoView()[1]).toBe(card('workbench'));
  });

  it('says the area alone over a page whose group has no label', () => {
    show(several);
    act(() => nav.openDocs('keyboard-shortcuts'));
    expect(kicker()).toBe('The workbench');
  });

  it('files a word’s answers under their areas from anywhere, and reads on from one area into the next', () => {
    show(several);
    type('actions');
    expect(cards()).toHaveLength(0);
    expect(groupLabels()).toEqual(['Browser Interceptor', 'The workbench']);
    expect(rowIds()).toEqual(['actions', 'keyboard-shortcuts']);
    type('');
    expect(cardIds()).toEqual(['http-rules', 'workbench']);
    fireEvent.click(card('http-rules'));
    type('actions');
    expect(areaHead()).toBeNull();
    expect(rowIds()).toEqual(['actions', 'keyboard-shortcuts']);
    fireEvent.click(backButton() as HTMLElement);
    expect(areaHead()).toContain('Browser Interceptor');
    fireEvent.click(row('actions'));
    fireEvent.click(screen.getByRole('button', { name: 'Next: Redirect' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next: Keyboard Shortcuts' }));
    expect(pageShown()).toBe('keyboard-shortcuts');
  });

  it('an ask for an id nobody holds, or a move to an area nobody holds, lands on the cards, with nothing above them', () => {
    show(several);
    act(() => nav.openDocs('auth'));
    expect(cardIds()).toEqual(['http-rules', 'workbench']);
    expect(backButton()).toBeNull();
    act(() => nav.go({ kind: 'area', areaId: 'nowhere' }));
    expect(cardIds()).toEqual(['http-rules', 'workbench']);
    expect(backButton()).toBeNull();
  });
});

describe('a host of one area', () => {
  it('has no cards and no head: its pages are home, with no area over them or over its answers', () => {
    show({ areas: [WORKBENCH] });
    expect(cards()).toHaveLength(0);
    expect(areaHead()).toBeNull();
    expect(groupLabels()).toEqual([]);
    expect(rowIds()).toEqual(['keyboard-shortcuts']);
    type('shortcut');
    expect(groupLabels()).toEqual([]);
    expect(rowIds()).toEqual(['keyboard-shortcuts']);
    fireEvent.click(row('keyboard-shortcuts'));
    expect(kicker()).toBe('The workbench');
  });
});

describe('the foot of a page', () => {
  it('is Previous and Next with their arrow keys, each naming its page on hover and opening it', () => {
    show();
    fireEvent.click(row('actions'));
    const previous = screen.getByRole('button', { name: 'Previous: Conditions' });
    const next = screen.getByRole('button', { name: 'Next: Redirect' });
    expect(previous.textContent).toBe('←Previous');
    expect(previous.getAttribute('title')).toBe('Previous: Conditions');
    expect(previous.querySelector('.oh-docs-pager-key')?.textContent).toBe('←');
    expect(next.textContent).toBe('Next→');
    expect(next.getAttribute('title')).toBe('Next: Redirect');
    expect(next.className).toContain('ant-btn-primary');
    fireEvent.click(next);
    expect(pageShown()).toBe('redirect');
    expect(screen.queryByRole('button', { name: /^Next: / })).toBeNull();
    expect(screen.getByRole('button', { name: 'Previous: Actions' })).toBeTruthy();
  });

  it('is not drawn under a list, nor under the one page of a host that holds no other', () => {
    show({ areas: interceptorWith(1) });
    expect(root().querySelector('.oh-docs-pager')).toBeNull();
    fireEvent.click(row('redirect'));
    expect(pageShown()).toBe('redirect');
    expect(root().querySelector('.oh-docs-pager')).toBeNull();
  });
});

describe('Back', () => {
  it('goes up from a page to Contents on a host of one area — never to the page read before it — the page read last marked', () => {
    show();
    fireEvent.click(row('conditions'));
    fireEvent.click(screen.getByRole('button', { name: 'Next: Actions' }));
    fireEvent.click(backButton() as HTMLElement);
    expect(pageShown()).toBeNull();
    expect(nav.getState().place).toEqual({ kind: 'contents' });
    expect(backButton()).toBeNull();
    expect(row('actions').className).toContain('oh-docs-row--read');
    expect(root().querySelectorAll('.oh-docs-row--read')).toHaveLength(1);
    expect(document.activeElement).toBe(box());
  });
});

describe('a word in the box', () => {
  it('lists the pages that hold it, then the parts inside pages, the word marked where it stands', () => {
    show();
    type('regex');
    expect(groupLabels()).toEqual(['Inside a page']);
    expect(rowIds()).toEqual(['redirect', 'url-regex', 'redirect-regex']);
    expect(marked(row('redirect'))).toEqual(['regex']);
    expect(row('url-regex').querySelector('.oh-docs-row-title')?.textContent).toBe('URL Regex in Conditions');
    expect(row('url-regex').querySelector('.oh-docs-row-summary')?.textContent).toBe(
      'Matches the request URL against a regular expression; capture groups feed \\1, \\2 substitutions in redirect targets.',
    );
    expect(marked(row('url-regex'))).toEqual(['Regex']);
    expect(marked(row('redirect-regex'))).toEqual(['Regex', 'Regex']);
    expect(within(row('redirect-regex')).getByText('in Redirect')).toBeTruthy();
    // A part wears the icon of the page it sits in.
    expect(rowIds().map(tileIcon)).toEqual(['redirect', 'conditions', 'redirect']);
  });

  it('finds a page by its summary alone, and marks nothing on Contents', () => {
    show();
    expect(root().querySelectorAll('mark')).toHaveLength(0);
    type('pairs with');
    expect(rowIds()).toEqual(['actions']);
    expect(marked(row('actions'))).toEqual(['Pairs with']);
  });

  it('reads a word as written — a sign of a pattern is only a sign', () => {
    show();
    type('.*');
    expect(rowIds()).toEqual([]);
    type('(');
    expect(rowIds()).toEqual([]);
    type('\\1');
    expect(rowIds()).toEqual(['url-regex', 'redirect-regex']);
  });

  it('says an empty answer in a sentence', () => {
    show();
    type('zebra');
    expect(rows()).toHaveLength(0);
    expect(root().querySelector('.oh-docs-none')?.textContent).toBe('Nothing matches “zebra”.');
  });

  it('replaces a page while it is there; clearing the box puts the page back', () => {
    show();
    fireEvent.click(row('actions'));
    type('regex');
    expect(pageShown()).toBeNull();
    expect(screen.queryByText('the Actions page')).toBeNull();
    type('');
    expect(pageShown()).toBe('actions');
    expect(nav.getState().place).toEqual({ kind: 'page', docId: 'actions' });
  });

  it('Back over a page’s answers puts the page back and moves nothing', () => {
    show();
    fireEvent.click(row('actions'));
    const before = nav.getState();
    type('regex');
    fireEvent.click(backButton() as HTMLElement);
    expect(pageShown()).toBe('actions');
    expect(nav.getState()).toBe(before);
  });

  it('draws Back over an answer list, and Back clears the word and goes nowhere', () => {
    show();
    type('regex');
    expect(backButton()).not.toBeNull();
    fireEvent.click(backButton() as HTMLElement);
    expect((box() as HTMLInputElement).value).toBe('');
    expect(rowIds()).toEqual(['conditions', 'actions', 'redirect']);
    expect(nav.getState().place).toEqual({ kind: 'contents' });
    expect(backButton()).toBeNull();
  });

  it('opens an answer on its page and empties the box; Back goes up from that page, not to the page searched from', () => {
    show();
    fireEvent.click(row('actions'));
    type('regex');
    fireEvent.click(row('url-regex'));
    expect(pageShown()).toBe('conditions');
    expect((box() as HTMLInputElement).value).toBe('');
    expect(nav.getState().place).toEqual({ kind: 'page', docId: 'url-regex' });
    fireEvent.click(backButton() as HTMLElement);
    expect(pageShown()).toBeNull();
    expect(row('conditions').className).toContain('oh-docs-row--read');
  });

  it('draws a part with its heading alone on a host that says nothing about its parts', () => {
    show({ saysOfParts: false });
    type('regex');
    expect(rowIds()).toEqual(['redirect', 'url-regex', 'redirect-regex']);
    expect(row('url-regex').querySelector('.oh-docs-row-summary')).toBeNull();
  });

  it('reads the pages this host lists and no others', () => {
    show({ areas: interceptorWith(0, 1) });
    type('regex');
    expect(rowIds()).toEqual(['url-regex']);
    type('substituted');
    expect(rowIds()).toEqual([]);
  });
});

describe('the keys', () => {
  it('↓ and ↑ move through Contents from its first row, and Enter opens the row under them', () => {
    show();
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    expect(row('conditions').className).toContain('oh-docs-row--lit');
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    expect(row('redirect').className).toContain('oh-docs-row--lit');
    fireEvent.keyDown(box(), { key: 'ArrowUp' });
    expect(row('actions').className).toContain('oh-docs-row--lit');
    expect(root().querySelectorAll('.oh-docs-row--lit')).toHaveLength(1);
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(pageShown()).toBe('actions');
  });

  it('start from the page read last once one was read', () => {
    show();
    fireEvent.click(row('redirect'));
    fireEvent.click(backButton() as HTMLElement);
    fireEvent.keyDown(box(), { key: 'ArrowUp' });
    expect(row('redirect').className).toContain('oh-docs-row--lit');
    expect(root().querySelectorAll('.oh-docs-row--read')).toHaveLength(0);
  });

  it('Enter on Contents with no row under the keys opens nothing', () => {
    show();
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(pageShown()).toBeNull();
  });

  it('a word’s first answer is under the keys at once, and Enter opens it', () => {
    show();
    type('regex');
    expect(row('redirect').className).toContain('oh-docs-row--lit');
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(pageShown()).toBe('conditions');
    expect(nav.getState().place).toEqual({ kind: 'page', docId: 'url-regex' });
  });

  it('a pointer resting on a row does not take the keys’ place', () => {
    show();
    type('regex');
    fireEvent.mouseEnter(row('redirect-regex'));
    fireEvent.mouseOver(row('redirect-regex'));
    expect(row('redirect').className).toContain('oh-docs-row--lit');
    expect(root().querySelectorAll('.oh-docs-row--lit')).toHaveLength(1);
  });

  it('Escape in the box clears it, and a second Escape does nothing', () => {
    show();
    fireEvent.click(row('actions'));
    type('regex');
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect((box() as HTMLInputElement).value).toBe('');
    expect(pageShown()).toBe('actions');
    const before = nav.getState();
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect(nav.getState()).toBe(before);
    expect(pageShown()).toBe('actions');
  });

  it('Escape on a page moves nothing, and is left for whoever it was meant for', () => {
    show();
    fireEvent.click(row('actions'));
    const before = nav.getState();
    const passed = fireEvent.keyDown(root(), { key: 'Escape' });
    expect(passed).toBe(true);
    expect(nav.getState()).toBe(before);
    expect(pageShown()).toBe('actions');
  });

  it('→ and ← turn to the page after and the page before, and Back goes up from the page they end on', () => {
    show();
    fireEvent.click(row('actions'));
    expect(fireEvent.keyDown(root(), { key: 'ArrowRight' })).toBe(false);
    expect(pageShown()).toBe('redirect');
    // No page after the last: the key is left alone.
    expect(fireEvent.keyDown(root(), { key: 'ArrowRight' })).toBe(true);
    expect(pageShown()).toBe('redirect');
    fireEvent.keyDown(root(), { key: 'ArrowLeft' });
    fireEvent.keyDown(root(), { key: 'ArrowLeft' });
    expect(pageShown()).toBe('conditions');
    expect(fireEvent.keyDown(root(), { key: 'ArrowLeft' })).toBe(true);
    fireEvent.click(backButton() as HTMLElement);
    expect(pageShown()).toBeNull();
    expect(row('conditions').className).toContain('oh-docs-row--read');
  });

  it('← and → are left alone in the box, with a modifier, and on a list', () => {
    show();
    fireEvent.keyDown(root(), { key: 'ArrowRight' });
    expect(pageShown()).toBeNull();
    fireEvent.click(row('actions'));
    const before = nav.getState();
    fireEvent.keyDown(box(), { key: 'ArrowRight' });
    fireEvent.keyDown(root(), { key: 'ArrowRight', shiftKey: true });
    fireEvent.keyDown(root(), { key: 'ArrowLeft', altKey: true });
    fireEvent.keyDown(root(), { key: 'ArrowLeft', metaKey: true });
    expect(nav.getState()).toBe(before);
    expect(pageShown()).toBe('actions');
  });

  it('the scroll keys scroll a page, and a Shift with them is left alone', () => {
    show();
    fireEvent.click(row('actions'));
    const page = root().querySelector<HTMLElement>('.oh-docs-page');
    if (page === null) throw new Error('no page');
    const scrollBy = vi.fn();
    page.scrollBy = scrollBy;
    expect(fireEvent.keyDown(root(), { key: 'ArrowDown' })).toBe(false);
    expect(scrollBy).toHaveBeenCalledTimes(1);
    expect(fireEvent.keyDown(root(), { key: 'ArrowDown', shiftKey: true })).toBe(true);
    expect(scrollBy).toHaveBeenCalledTimes(1);
  });
});

describe('a place come back to', () => {
  const scroller = (selector: string): HTMLElement => {
    const el = root().querySelector<HTMLElement>(selector);
    if (el === null) throw new Error(`nothing scrolls at ${selector}`);
    return el;
  };
  const page = (): HTMLElement => scroller('.oh-docs-page');
  const list = (): HTMLElement => scroller('.oh-docs-scroll:not(.oh-docs-page)');
  const readTo = (el: HTMLElement, top: number): void => {
    fireEvent.scroll(el, { target: { scrollTop: top } });
  };

  it('a page turned to starts at its top — by Next, and by Previous though it was left further down', () => {
    show();
    fireEvent.click(row('conditions'));
    readTo(page(), 300);
    fireEvent.click(screen.getByRole('button', { name: 'Next: Actions' }));
    expect(page().scrollTop).toBe(0);
    readTo(page(), 120);
    fireEvent.click(screen.getByRole('button', { name: 'Previous: Conditions' }));
    expect(pageShown()).toBe('conditions');
    expect(page().scrollTop).toBe(0);
  });

  it('a page opened afresh by its row starts at its top, though it was left further down', () => {
    show();
    fireEvent.click(row('conditions'));
    readTo(page(), 300);
    fireEvent.click(backButton() as HTMLElement);
    fireEvent.click(row('conditions'));
    expect(page().scrollTop).toBe(0);
    // Its top is now where it was left.
    type('regex');
    type('');
    expect(page().scrollTop).toBe(0);
  });

  it('clearing a word shows the page under it where it was left — by the box, by Escape, by Back', () => {
    show();
    fireEvent.click(row('actions'));
    readTo(page(), 200);
    type('regex');
    type('');
    expect(page().scrollTop).toBe(200);
    type('regex');
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect(page().scrollTop).toBe(200);
    type('regex');
    fireEvent.click(backButton() as HTMLElement);
    expect(page().scrollTop).toBe(200);
  });

  it('an ask for the page being read starts it at its top again', () => {
    show();
    fireEvent.click(row('actions'));
    readTo(page(), 200);
    act(() => nav.openDocs('actions'));
    expect(page().scrollTop).toBe(0);
  });

  it('Contents is shown where it was left, after a page and after a word, and a word’s answers start at their top', () => {
    show();
    readTo(list(), 150);
    fireEvent.click(row('actions'));
    fireEvent.click(backButton() as HTMLElement);
    expect(list().scrollTop).toBe(150);
    type('regex');
    expect(list().scrollTop).toBe(0);
    readTo(list(), 40);
    type('');
    expect(list().scrollTop).toBe(150);
  });
});

describe('an ask from outside', () => {
  it('is answered with its page over a typed word, and Back goes up from it', () => {
    show();
    type('regex');
    act(() => nav.openDocs('redirect-regex'));
    expect((box() as HTMLInputElement).value).toBe('');
    expect(pageShown()).toBe('redirect');
    fireEvent.click(backButton() as HTMLElement);
    expect(pageShown()).toBeNull();
    expect(rowIds()).toEqual(['conditions', 'actions', 'redirect']);
  });

  it('for an id the host does not hold lands on Contents', () => {
    show();
    act(() => nav.openDocs('auth'));
    expect(pageShown()).toBeNull();
    expect(rowIds()).toEqual(['conditions', 'actions', 'redirect']);
  });
});
