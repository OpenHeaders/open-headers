// @vitest-environment jsdom
/**
 * The two ways "Send again" opens, in its two places.
 *
 * Where the host hands a request over for an edit, a row's menu and the
 * button at the end of a request's row of sections both offer "Edit and Send
 * again", which opens the request's copy, and "Send only", which is "Send
 * again" as it was: at once for a GET, after the question for a request that
 * may change something, with a refusal said in a short message that ends
 * with how the request a failed send made says it failed. The menu
 * opens them on hover, as its other submenus open; the button on a press. A
 * request that cannot be sent again keeps the menu's grey row, and keeps the
 * button grey: a press opens the card that says why. A host that sends a
 * request again only as it was keeps the menu's one item and draws no
 * button. The button stands left of "Create API request", on every section,
 * and both are drawn as their marks alone where the sections' names leave
 * their labels no room.
 */

import '@openheaders/ui/workbench/settings/schema';
import '../helpers/resize-observer';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { Page } from '@openheaders/core/page-stream';
import type { SendAgainAnswer } from '@openheaders/core/request-lifecycle';
import { RequestActions } from '@openheaders/ui/panel/components/detail/RequestActions';
import { SendAgainMenu } from '@openheaders/ui/panel/components/detail/SendAgainMenu';
import { RequestContextMenu } from '@openheaders/ui/panel/components/traffic/RequestContextMenu';
import type { RowSendAgainAskState } from '@openheaders/ui/panel/components/traffic/row-send-again';
import type { InspectorRowWithFires } from '@openheaders/ui/panel/data/inspector-row-projection';
import type { SendAgainOffer } from '@openheaders/ui/panel/data/send-again';
import { type ListedRequests, ListedRequestsContext } from '@openheaders/ui/panel/data/sent-request';
import {
  type TabDebugStanding,
  TabDebugStandingContext,
  type TabKeeping,
} from '@openheaders/ui/panel/data/tab-debug-standing';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from 'antd';
import { type ReactNode, useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makePage, makeRow, type RowOverrides } from '../__factories__/lifecycle';

const ADDRESS = 'https://api.openheaders.io/v2/user';
const BODY = '{"name":"John Doe"}';
const QUESTION = 'Send this request again?';
const PAGE_REFUSED = 'The page could not send this request.';
const PAGE_REFUSED_BY_CORS = 'The page could not send this request: CORS error.';
const PAGE_GONE = 'The page that made this request is gone, so it cannot be sent again.';
const NEEDS_DEBUG_MODE = 'Sending a request with a body again needs Debug mode.';

// No variable is asked about here: every text resolves to itself.
vi.mock('@openheaders/ui/shared/hooks/variables/useVariableResolver', () => ({
  useVariableResolver: () => ({ resolveTemplate: (text: string) => ({ result: text, errors: [] }) }),
}));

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

/** A finished request the document shown made. */
function finished(over: RowOverrides = {}): InspectorRowWithFires {
  const row = makeRow({ url: ADDRESS, requestId: 'r1', completedAtMs: 1_005, statusCode: 200, ...over });
  return { ...row, lifecycle: { ...row.lifecycle, documentId: 'D1' } };
}
const PAGES: Page[] = [{ ...makePage({ startedAtMs: 900 }), documentId: 'D1' }];

/** How Debug mode stands on the tab, with a control a case can find. */
function standing(keeping: TabKeeping): TabDebugStanding {
  return { keeping, control: <button type="button">way: {keeping}</button> };
}
const under = (keeping: TabKeeping, children: ReactNode) => (
  <TabDebugStandingContext.Provider value={standing(keeping)}>{children}</TabDebugStandingContext.Provider>
);

function hostAnswers(answer: SendAgainAnswer) {
  const send = vi.fn(async (_requestId: string, _confirmed: boolean) => answer);
  registerCapability('sendRequestAgain', send);
  return send;
}

/** The list as the parts that send read it: the rows given, which do not change. */
const listing = (rows: readonly InspectorRowWithFires[]): ListedRequests => ({
  rows: () => rows,
  subscribe: () => () => {},
});
const listedAs = (list: ListedRequests | undefined, children: ReactNode) =>
  list ? <ListedRequestsContext.Provider value={list}>{children}</ListedRequestsContext.Provider> : children;

/** The request a failed send of `finished()` made: refused by the browser's cross-origin check, after the press. */
function refusedAfterThePress(): InspectorRowWithFires {
  const row = makeRow({ url: ADDRESS, requestId: 'r2', startedAtMs: Date.now() + 1_000 });
  const error = { code: 'net::ERR_FAILED', reason: '', corsError: 'PreflightMissingAllowOriginHeader' };
  return { ...row, lifecycle: { ...row.lifecycle, phase: 'failed', error } };
}

/** The question's own confirming button: it says "Send again", as the button that asks does. */
const yes = (): HTMLButtonElement => document.querySelector('.dt-send-again-ask .ant-btn-primary') as HTMLButtonElement;
const texts = (nodes: Iterable<Element>): string[] => [...nodes].map((each) => each.textContent ?? '');

afterEach(() => {
  cleanup();
  unregisterCapability('sendRequestAgain');
});

describe('a row’s menu, where the host hands a request over for an edit', () => {
  const onAskSendAgain = vi.fn<(ask: RowSendAgainAskState) => void>();
  const onEditAndSend = vi.fn<(requestId: string) => void>();
  const onClose = vi.fn();
  afterEach(() => {
    onAskSendAgain.mockClear();
    onEditAndSend.mockClear();
    onClose.mockClear();
  });

  function openMenu(row: InspectorRowWithFires, edits = true, list?: ListedRequests): void {
    render(
      <App>
        {listedAs(
          list,
          <RequestContextMenu
            state={{ x: 10, y: 10, requestId: row.lifecycle.requestId }}
            row={row}
            allRows={[row]}
            pages={PAGES}
            onClose={onClose}
            onAskSendAgain={onAskSendAgain}
            onEditAndSend={edits ? onEditAndSend : undefined}
            onCopyAsHar={() => {}}
            onSaveAsHar={() => {}}
            onSaveAllAsHar={() => {}}
            onCopyAllAsHar={() => {}}
          />,
        )}
      </App>,
    );
  }
  const ways = (): HTMLElement => screen.getByTestId('send-again-ways');
  const way = (name: string): HTMLButtonElement =>
    [...ways().querySelectorAll('button')].find((each) => each.textContent === name) as HTMLButtonElement;

  it('stands first as "Send again ▸" and opens its two options while the pointer is on it', () => {
    hostAnswers({ ok: true, status: 200 });
    openMenu(finished());

    expect(document.querySelector('.dt-ctx-menu')?.firstElementChild).toBe(ways());
    expect(ways().textContent).toBe('Send again ▸');
    expect(ways().querySelector('button')).toBeNull();

    fireEvent.mouseEnter(ways());
    expect(texts(ways().querySelectorAll('button'))).toEqual(['Edit and Send again', 'Send only']);

    fireEvent.mouseLeave(ways());
    expect(ways().querySelector('button')).toBeNull();
  });

  it('"Edit and Send again" hands the row to the opener and closes the menu, with nothing sent', async () => {
    const send = hostAnswers({ ok: true, status: 200 });
    openMenu(finished({ method: 'POST', harOverrides: { postDataText: BODY } }));

    fireEvent.mouseEnter(ways());
    fireEvent.click(way('Edit and Send again'));

    expect(onEditAndSend.mock.calls).toEqual([['r1']]);
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(send).not.toHaveBeenCalled();
    expect(onAskSendAgain).not.toHaveBeenCalled();
  });

  it('"Send only" sends a GET at once, and says so where the host sent nothing', async () => {
    const send = hostAnswers({ ok: false, reason: 'page-refused' });
    openMenu(finished());

    fireEvent.mouseEnter(ways());
    fireEvent.click(way('Send only'));

    expect(send.mock.calls).toEqual([['r1', false]]);
    expect(onEditAndSend).not.toHaveBeenCalled();
    expect(await screen.findByText(PAGE_REFUSED)).toBeTruthy();
  });

  it('"Send only" ends that message with how the request the failed send made says it failed', async () => {
    hostAnswers({ ok: false, reason: 'page-refused' });
    const row = finished();
    openMenu(row, true, listing([row, refusedAfterThePress()]));

    fireEvent.mouseEnter(ways());
    fireEvent.click(way('Send only'));

    expect(await screen.findByText(PAGE_REFUSED_BY_CORS)).toBeTruthy();
    expect(screen.queryByText(PAGE_REFUSED)).toBeNull();
  });

  it('"Send only" says it with no reason, once the wait is over, where the failed send made no request', async () => {
    hostAnswers({ ok: false, reason: 'page-refused' });
    const row = finished();
    openMenu(row, true, listing([row]));

    fireEvent.mouseEnter(ways());
    fireEvent.click(way('Send only'));

    await act(async () => {});
    expect(screen.queryByText(PAGE_REFUSED)).toBeNull();
    expect(await screen.findByText(PAGE_REFUSED, {}, { timeout: 3_000 })).toBeTruthy();
  });

  it('"Send only" hands a request that may change something to its question, where the menu stood', () => {
    const send = hostAnswers({ ok: true, status: 200 });
    openMenu(finished({ method: 'POST', harOverrides: { postDataText: BODY } }));

    fireEvent.mouseEnter(ways());
    fireEvent.click(way('Send only'));

    expect(onAskSendAgain).toHaveBeenCalledWith({ x: 10, y: 10, requestId: 'r1', question: { method: 'POST' } });
    expect(send).not.toHaveBeenCalled();
  });

  it('keeps the grey row, with no options, for a request that cannot be sent again', () => {
    hostAnswers({ ok: true, status: 200 });
    openMenu(finished({ resourceType: 'image' }));

    expect(screen.queryByTestId('send-again-ways')).toBeNull();
    expect(screen.getByTestId('send-again-why-item').textContent).toBe('Send again ▸');
  });

  it('is the one item it was on a host that sends a request again only as it was', () => {
    const send = hostAnswers({ ok: true, status: 200 });
    openMenu(finished(), false);

    expect(screen.queryByTestId('send-again-ways')).toBeNull();
    const first = document.querySelector('.dt-ctx-menu > button') as HTMLButtonElement;
    expect(first.textContent).toBe('Send again');
    fireEvent.click(first);
    expect(send.mock.calls).toEqual([['r1', false]]);
  });
});

describe('"Send again ▾" at the end of the row of sections', () => {
  const onEditAndSend = vi.fn<(requestId: string) => void>();
  afterEach(() => {
    onEditAndSend.mockClear();
  });

  function draw(offer: SendAgainOffer, keeping?: TabKeeping, list?: ListedRequests): void {
    const menu = listedAs(list, <SendAgainMenu offer={offer} onEditAndSend={onEditAndSend} />);
    render(<App>{keeping ? under(keeping, menu) : menu}</App>);
  }
  const button = (): HTMLButtonElement => screen.getByTestId('send-again-menu') as HTMLButtonElement;
  const options = (): string[] => texts(document.querySelectorAll('.dt-send-again-menu [role="menuitem"]'));

  it('opens its two options on a press, and closes them on the next', () => {
    hostAnswers({ ok: true, status: 200 });
    draw({ requestId: 'r1' });

    expect(button().textContent).toBe('Send again ▾');
    expect(button().className).not.toContain('dt-send-again-cannot');
    expect(options()).toEqual([]);

    fireEvent.click(button());
    expect(options()).toEqual(['Edit and Send again', 'Send only']);

    fireEvent.click(button());
    expect(options()).toEqual([]);
  });

  it('"Edit and Send again" hands the request to the opener and closes the options, with nothing sent', () => {
    const send = hostAnswers({ ok: true, status: 200 });
    draw({ requestId: 'r1', ask: { method: 'POST' } });

    fireEvent.click(button());
    fireEvent.click(screen.getByTestId('send-again-menu-edit'));

    expect(onEditAndSend.mock.calls).toEqual([['r1']]);
    expect(options()).toEqual([]);
    expect(send).not.toHaveBeenCalled();
    expect(screen.queryByText(QUESTION)).toBeNull();
  });

  it('"Send only" sends a GET at once, and says so where the host sent nothing', async () => {
    const send = hostAnswers({ ok: false, reason: 'page-refused' });
    draw({ requestId: 'r1' });

    fireEvent.click(button());
    fireEvent.click(screen.getByTestId('send-again-menu-only'));

    expect(send.mock.calls).toEqual([['r1', false]]);
    expect(options()).toEqual([]);
    expect(onEditAndSend).not.toHaveBeenCalled();
    expect(await screen.findByText(PAGE_REFUSED)).toBeTruthy();
  });

  it('"Send only" ends that message with how the request the failed send made says it failed', async () => {
    hostAnswers({ ok: false, reason: 'page-refused' });
    draw({ requestId: 'r1' }, undefined, listing([finished(), refusedAfterThePress()]));

    fireEvent.click(button());
    fireEvent.click(screen.getByTestId('send-again-menu-only'));

    expect(await screen.findByText(PAGE_REFUSED_BY_CORS)).toBeTruthy();
    expect(screen.queryByText(PAGE_REFUSED)).toBeNull();
  });

  it('"Send only" asks first for a request that may change something: Cancel sends nothing, the yes sends it once', async () => {
    const send = hostAnswers({ ok: true, status: 200 });
    draw({ requestId: 'r1', ask: { method: 'POST' } });

    // The question is not the button's own press: that opens the options.
    fireEvent.click(button());
    expect(screen.queryByText(QUESTION)).toBeNull();
    fireEvent.click(screen.getByTestId('send-again-menu-only'));
    expect(await screen.findByText(QUESTION)).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Cancel'));
    expect(send).not.toHaveBeenCalled();

    fireEvent.click(button());
    fireEvent.click(screen.getByTestId('send-again-menu-only'));
    await vi.waitFor(() => expect(yes()).toBeTruthy());
    fireEvent.click(yes());
    expect(send.mock.calls).toEqual([['r1', true]]);
  });

  it('says "Send again" on the question’s yes, and takes the question away once Cancel closed it', async () => {
    hostAnswers({ ok: true, status: 200 });
    draw({ requestId: 'r1', ask: { method: 'POST' } });

    fireEvent.click(button());
    fireEvent.click(screen.getByTestId('send-again-menu-only'));
    await vi.waitFor(() => expect(yes()).toBeTruthy());
    expect(yes().textContent).toBe('Send again');
    // The button that asked says its question is open, and no longer once it closed.
    expect(button().className).toContain('ant-popover-open');

    fireEvent.click(screen.getByText('Cancel'));
    await vi.waitFor(() => expect(button().className).not.toContain('ant-popover-open'));
  });

  it('stays, grey, for a request that cannot be sent again: a press opens the card that says why', () => {
    const send = hostAnswers({ ok: true, status: 200 });
    draw({ requestId: 'r1', cannot: 'page-gone' });

    expect(button().textContent).toBe('Send again ▾');
    expect(button().className).toContain('dt-send-again-cannot');
    expect(button().disabled).toBe(false);
    expect(screen.queryByTestId('send-again-menu-why')).toBeNull();

    fireEvent.click(button());
    const card = screen.getByTestId('send-again-menu-why');
    expect(card.textContent).toBe(PAGE_GONE);
    expect(card.querySelector('button')).toBeNull();
    expect(options()).toEqual([]);

    fireEvent.click(button());
    expect(screen.queryByTestId('send-again-menu-why')).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it('carries the way to Debug mode in that card where Debug mode is the way', () => {
    hostAnswers({ ok: true, status: 200 });
    draw({ requestId: 'r1', cannot: 'body-never-held' }, 'nothing');

    fireEvent.click(button());
    const card = screen.getByTestId('send-again-menu-why');
    expect(card.textContent).toBe(`${NEEDS_DEBUG_MODE}way: nothing`);
    expect(card.querySelector('.dt-ctx-why-way button')?.textContent).toBe('way: nothing');
  });

  describe('at the end of the row of sections', () => {
    const onCreateApiRequest = vi.fn();
    afterEach(() => {
      onCreateApiRequest.mockClear();
      vi.restoreAllMocks();
    });

    function Row({ offer, edits }: { offer: SendAgainOffer | null | undefined; edits: boolean }) {
      const namesRef = useRef<HTMLDivElement>(null);
      return (
        <div className="dt-detail-sections">
          <div ref={namesRef} data-testid="names">
            <button type="button">Headers</button>
            <button type="button">Response</button>
          </div>
          <RequestActions
            sendAgain={offer}
            onEditAndSend={edits ? onEditAndSend : undefined}
            onCreateApiRequest={onCreateApiRequest}
            namesRef={namesRef}
            names={'Headers\nResponse'}
          />
        </div>
      );
    }
    const open = (offer: SendAgainOffer | null | undefined, edits: boolean) =>
      render(
        <App>
          <Row offer={offer} edits={edits} />
        </App>,
      );
    const actions = (): HTMLElement => screen.getByTestId('request-actions');
    const create = (): HTMLButtonElement => actions().querySelector('.dt-create-api') as HTMLButtonElement;

    /**
     * The row as a browser lays it out: the names' room, the names' own
     * width, and the width of a label, which is read as one drawn at none.
     */
    function laidOut(room: number, names: number, label: number): void {
      vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function (this: Element) {
        return this.getAttribute('data-testid') === 'names' ? room : 0;
      });
      vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (this: Element) {
        return this.classList.contains('dt-detail-action-label') ? label : 0;
      });
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        const lastName =
          this.parentElement?.getAttribute('data-testid') === 'names' && this.nextElementSibling === null;
        return new DOMRect(0, 0, lastName ? names : 0, 0);
      });
    }

    it('draws "Send again ▾" left of a "Create API request" that leads with the "api" badge, never the rule buttons’ "Bi"', () => {
      hostAnswers({ ok: true, status: 200 });
      open({ requestId: 'r1' }, true);

      expect(actions().children[0]?.contains(button())).toBe(true);
      expect(actions().children[1]).toBe(create());
      expect(create().textContent).toBe('Create API request');
      expect(create().classList.contains('dt-btn--api')).toBe(true);
      expect(create().classList.contains('dt-btn--oh')).toBe(false);
    });

    it('hands the request to the API client on a press of "Create API request"', () => {
      open(null, true);

      fireEvent.click(create());

      expect(onCreateApiRequest).toHaveBeenCalledTimes(1);
    });

    it('draws no "Send again ▾" on a host that sends nothing again, nor on one that hands no request over for an edit, and keeps "Create API request"', () => {
      open(null, true);
      expect(screen.queryByTestId('send-again-menu')).toBeNull();
      expect(create()).toBeTruthy();
      cleanup();

      open({ requestId: 'r1' }, false);
      expect(screen.queryByTestId('send-again-menu')).toBeNull();
      expect(create()).toBeTruthy();
    });

    it('draws the labels where the names and the two labels fit side by side, with no name on hover', () => {
      hostAnswers({ ok: true, status: 200 });
      laidOut(500, 300, 100);
      open({ requestId: 'r1' }, true);

      expect(actions().className).toBe('dt-detail-actions');
      expect(button().title).toBe('');
    });

    it('draws the marks alone where they do not fit, the labels kept for their width, and "Send again" said on hover', () => {
      hostAnswers({ ok: true, status: 200 });
      laidOut(498, 300, 100);
      open({ requestId: 'r1' }, true);

      expect(actions().className).toBe('dt-detail-actions dt-detail-actions--marks');
      expect(button().title).toBe('Send again');
      expect(button().textContent).toBe('Send again ▾');
      expect(create().textContent).toBe('Create API request');
    });

    it('counts one label alone where "Send again ▾" is not drawn', () => {
      laidOut(400, 300, 100);
      open(null, true);

      expect(actions().className).toBe('dt-detail-actions');
    });
  });
});
