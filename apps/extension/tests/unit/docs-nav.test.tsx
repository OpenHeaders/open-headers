// @vitest-environment jsdom
/**
 * The Docs window's navigation — the place shown and the places left
 * behind — and what it costs the tree to ask for a page:
 *
 *   • Docs starts on home; an ask shows a page and brings the host's
 *     window into view;
 *   • a move leaves the place behind it, Back returns there, and from a
 *     page or an area's list with nothing behind it Back ends on home;
 *   • an area's own list is a place like a page: two areas are two
 *     places, the same area twice is one;
 *   • asking for the place already shown moves nothing and still counts
 *     as an ask, so the window lands on the part again;
 *   • a component that only asks is not drawn again by an ask — the
 *     component that reads the place is.
 */

import { canGoBack, createDocsNav, DOCS_CONTENTS, type DocsPlace } from '@openheaders/ui/shared/docs/docs-nav';
import { DocsNavProvider, useDocsNav, useDocsNavState } from '@openheaders/ui/shared/docs/use-docs-nav';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const page = (docId: string): DocsPlace => ({ kind: 'page', docId });
const area = (areaId: string): DocsPlace => ({ kind: 'area', areaId });

afterEach(cleanup);

describe('the place shown', () => {
  it('starts on the list of pages, with nowhere to go back to', () => {
    const nav = createDocsNav();
    expect(nav.getState()).toEqual({ place: DOCS_CONTENTS, trail: [], asks: 0 });
    expect(canGoBack(nav.getState())).toBe(false);
  });

  it('shows the page asked for and brings the host’s window into view', () => {
    const nav = createDocsNav();
    const reveal = vi.fn();
    nav.setReveal(reveal);
    nav.openDocs('url-regex');
    expect(nav.getState()).toEqual({ place: page('url-regex'), trail: [DOCS_CONTENTS], asks: 1 });
    expect(reveal).toHaveBeenCalledTimes(1);
  });

  it('asks nothing of a host that has left', () => {
    const nav = createDocsNav();
    const reveal = vi.fn();
    nav.setReveal(reveal);
    nav.setReveal(null);
    nav.openDocs('conditions');
    expect(reveal).not.toHaveBeenCalled();
    expect(nav.getState().place).toEqual(page('conditions'));
  });

  it('counts an ask for the place already shown and moves nothing', () => {
    const nav = createDocsNav();
    nav.openDocs('url-regex');
    const before = nav.getState();
    nav.openDocs('url-regex');
    expect(nav.getState().asks).toBe(2);
    expect(nav.getState().place).toBe(before.place);
    expect(nav.getState().trail).toBe(before.trail);
  });

  it('tells no one of a move to the place already shown', () => {
    const nav = createDocsNav();
    nav.go(page('conditions'));
    const listener = vi.fn();
    nav.subscribe(listener);
    nav.go(page('conditions'));
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('Back', () => {
  it('returns through the places left behind, newest first', () => {
    const nav = createDocsNav();
    nav.openDocs('conditions');
    nav.go(page('resource-types'));
    nav.go(DOCS_CONTENTS);
    expect(nav.getState().trail).toEqual([DOCS_CONTENTS, page('conditions'), page('resource-types')]);
    nav.back();
    expect(nav.getState().place).toEqual(page('resource-types'));
    nav.back();
    expect(nav.getState().place).toEqual(page('conditions'));
    nav.back();
    expect(nav.getState()).toMatchObject({ place: DOCS_CONTENTS, trail: [] });
    expect(canGoBack(nav.getState())).toBe(false);
  });

  it('ends on the list of pages from a page with nothing behind it — the trail’s oldest places let go', () => {
    const nav = createDocsNav();
    for (let n = 0; n < 60; n++) nav.go(page(`p${n}`));
    for (let n = 0; n < 50; n++) nav.back();
    expect(nav.getState()).toMatchObject({ place: page('p9'), trail: [] });
    expect(canGoBack(nav.getState())).toBe(true);
    nav.back();
    expect(nav.getState()).toMatchObject({ place: DOCS_CONTENTS, trail: [] });
    expect(canGoBack(nav.getState())).toBe(false);
  });

  it('returns from an area’s list to home, through it from a page, and tells no one of a move to the area shown', () => {
    const nav = createDocsNav();
    nav.go(area('http-rules'));
    expect(nav.getState()).toMatchObject({ place: area('http-rules'), trail: [DOCS_CONTENTS] });
    expect(canGoBack(nav.getState())).toBe(true);
    const listener = vi.fn();
    nav.subscribe(listener);
    nav.go(area('http-rules'));
    expect(listener).not.toHaveBeenCalled();
    nav.go(area('variables'));
    nav.go(page('variables'));
    expect(nav.getState().trail).toEqual([DOCS_CONTENTS, area('http-rules'), area('variables')]);
    nav.back();
    expect(nav.getState().place).toEqual(area('variables'));
    nav.back();
    nav.back();
    expect(nav.getState()).toMatchObject({ place: DOCS_CONTENTS, trail: [] });
  });

  it('ends on home from an area’s list with nothing behind it', () => {
    const nav = createDocsNav();
    for (let n = 0; n < 51; n++) nav.go(area(`a${n}`));
    for (let n = 0; n < 50; n++) nav.back();
    expect(nav.getState()).toMatchObject({ place: area('a0'), trail: [] });
    expect(canGoBack(nav.getState())).toBe(true);
    nav.back();
    expect(nav.getState()).toMatchObject({ place: DOCS_CONTENTS, trail: [] });
  });

  it('does nothing on the list with nothing behind it, and tells no one', () => {
    const nav = createDocsNav();
    const listener = vi.fn();
    nav.subscribe(listener);
    nav.back();
    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps the newest fifty places and lets the oldest go', () => {
    const nav = createDocsNav();
    for (let n = 0; n < 60; n++) nav.go(page(`p${n}`));
    expect(nav.getState().trail).toHaveLength(50);
    expect(nav.getState().trail.at(-1)).toEqual(page('p58'));
    expect(nav.getState().trail[0]).toEqual(page('p9'));
  });

  it('stops telling a listener that has left', () => {
    const nav = createDocsNav();
    const listener = vi.fn();
    const leave = nav.subscribe(listener);
    nav.go(page('a'));
    leave();
    nav.go(page('b'));
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('under a host’s tree', () => {
  let asker = 0;
  let reader = 0;

  function Asker() {
    asker++;
    const { openDocs } = useDocsNav();
    return (
      <button type="button" onClick={() => openDocs('url-regex')}>
        ask
      </button>
    );
  }

  function Reader() {
    reader++;
    const { place } = useDocsNavState();
    return <output data-testid="place">{place.kind === 'page' ? place.docId : 'contents'}</output>;
  }

  it('draws the reader of the place again on an ask, and not the component that asked', () => {
    asker = 0;
    reader = 0;
    render(
      <DocsNavProvider>
        <Asker />
        <Reader />
      </DocsNavProvider>,
    );
    expect(screen.getByTestId('place').textContent).toBe('contents');
    const [askerBefore, readerBefore] = [asker, reader];
    act(() => screen.getByRole('button', { name: 'ask' }).click());
    expect(screen.getByTestId('place').textContent).toBe('url-regex');
    expect(asker).toBe(askerBefore);
    expect(reader).toBeGreaterThan(readerBefore);
  });

  it('refuses a component with no host above it', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Asker />)).toThrow('useDocsNav must be used within DocsNavProvider');
    quiet.mockRestore();
  });
});
