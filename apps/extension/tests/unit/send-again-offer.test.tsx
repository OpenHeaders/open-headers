// @vitest-environment jsdom
/**
 * "Send again" as the panel offers it for one listed request.
 *
 * Pins what the panel reads from its own record — a GET or a HEAD of the
 * page shown is offered, any other method with its question, every other
 * request says why it cannot be sent, and nothing is on a host that cannot
 * send — then the sentence for each reason by how Debug mode stands on the
 * tab, the button itself (it leads the reload, waits while its request is
 * in flight, comes back with the reason after a refusal — what the page
 * refused on a line of its own under the buttons — and asks first where
 * the request may change something), the row menu's item with the card
 * that says why it is grey, and the question the menu leaves in its place.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { Page } from '@openheaders/core/page-stream';
import type { SendAgainAnswer } from '@openheaders/core/request-lifecycle';
import { RequestAgainActions } from '@openheaders/ui/panel/components/detail/RequestAgainActions';
import { RequestContextMenu } from '@openheaders/ui/panel/components/traffic/RequestContextMenu';
import {
  RowSendAgainAsk,
  type RowSendAgainAskState,
  RowSendAgainWhy,
} from '@openheaders/ui/panel/components/traffic/row-send-again';
import type { InspectorRowWithFires } from '@openheaders/ui/panel/data/inspector-row-projection';
import { supersessionAnchorFromPages } from '@openheaders/ui/panel/data/request-state';
import { readSendAgain, sendAgainWhy, useSendAgainOffer } from '@openheaders/ui/panel/data/send-again';
import { type ListedRequests, ListedRequestsContext } from '@openheaders/ui/panel/data/sent-request';
import {
  type TabDebugStanding,
  TabDebugStandingContext,
  type TabKeeping,
} from '@openheaders/ui/panel/data/tab-debug-standing';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { App, Popover } from 'antd';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makePage, makeRow, type RowOverrides } from '../__factories__/lifecycle';

const ADDRESS = 'https://api.openheaders.io/v2/user';
const PAGE_GONE = 'The page that made this request is gone, so it cannot be sent again.';
const WORKER_GONE = 'The worker that made this request has ended, so it cannot be sent again.';
const PAGE_REFUSED = 'The page could not send this request.';
const BODY_NOT_KEPT = 'The body of this request was not kept, so it cannot be sent again.';
const NEEDS_DEBUG_MODE = 'Sending a request with a body again needs Debug mode.';
const BEFORE_DEBUG_MODE = 'This request was made before Debug mode was on, so its body was not kept.';
const BEFORE_DEVTOOLS = 'This request was made before DevTools was open, so its body was not kept.';
const UNDER_DEBUG_MODE = 'This request was made with Debug mode on: turn it on to send it again.';
const PAUSED = 'Debug mode is paused on this tab.';
const IN_FLIGHT = 'This request has not ended yet.';
const NOT_PAGE_CODE = 'Only a fetch or an XHR made by the code of the page is sent again.';
const NOT_THE_PAGE = 'This request was made by a frame inside the page or by a worker, not by the page itself.';
const NOT_SENT = 'This request could not be sent again.';
const QUESTION = 'Send this request again?';
const WHAT_A_POST_DOES = 'The page makes this POST request again. What it did the first time happens a second time.';
const BODY = '{"name":"John Doe"}';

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

/** The question measures through one; jsdom has none. */
class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

/** A finished request, made by the document or under the loader given. */
function finished(over: RowOverrides & { documentId?: string } = {}): InspectorRowWithFires {
  const { documentId, ...rest } = over;
  const row = makeRow({ url: ADDRESS, requestId: 'r1', completedAtMs: 1_005, statusCode: 200, ...rest });
  return documentId ? { ...row, lifecycle: { ...row.lifecycle, documentId } } : row;
}

const shown = (page: Partial<Page>): Page[] => [{ ...makePage({ startedAtMs: 900 }), ...page }];
const read = (
  row: InspectorRowWithFires,
  pages: readonly Page[],
  keeping: TabKeeping | null = null,
  debuggerSinceMs?: number,
) => readSendAgain(row, supersessionAnchorFromPages(pages), keeping, debuggerSinceMs);

/** The row's first entry as the capture with no feed builds it: no request body, ever. */
function withNoFeed(row: InspectorRowWithFires): InspectorRowWithFires {
  const [first, ...rest] = row.lifecycle.har;
  if (!first) throw new Error('the row holds no entry');
  return {
    ...row,
    lifecycle: { ...row.lifecycle, har: [{ ...first, _ohEntrySource: 'webrequest-partial' }, ...rest] },
  };
}

const translate = (key: string): string => key;

/** How Debug mode stands on the tab, with a control a case can find. */
function standing(keeping: TabKeeping): TabDebugStanding {
  return keeping === 'debug-mode' ? { keeping } : { keeping, control: <button type="button">way: {keeping}</button> };
}

const under = (keeping: TabKeeping, children: ReactNode) => (
  <TabDebugStandingContext.Provider value={standing(keeping)}>{children}</TabDebugStandingContext.Provider>
);

function hostAnswers(answer: SendAgainAnswer | Promise<SendAgainAnswer>) {
  const send = vi.fn(async (_requestId: string, _confirmed: boolean) => answer);
  registerCapability('sendRequestAgain', send);
  return send;
}

/** The question's own confirming button: it says "Send again", as the button that asks does. */
const yes = (): HTMLButtonElement => document.querySelector('.dt-send-again-ask .ant-btn-primary') as HTMLButtonElement;

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  unregisterCapability('sendRequestAgain');
});

describe('what the panel reads for a row', () => {
  it.each(['GET', 'HEAD'])('offers a %s the document shown made', (method) => {
    expect(read(finished({ method, documentId: 'D1' }), shown({ documentId: 'D1' }))).toEqual({ requestId: 'r1' });
  });

  it('offers a request made under the loader of the page shown', () => {
    expect(read(finished({ loaderId: 'L1' }), shown({ loaderId: 'L1' }))).toEqual({ requestId: 'r1' });
  });

  it('says the page is gone for a request of a page the tab has left', () => {
    const pages = [...shown({ documentId: 'D1' }), ...shown({ documentId: 'D2' })];
    expect(read(finished({ documentId: 'D1' }), pages)).toEqual({ requestId: 'r1', cannot: 'page-gone' });
    const loaders = [...shown({ loaderId: 'L1' }), ...shown({ loaderId: 'L2' })];
    expect(read(finished({ loaderId: 'L1' }), loaders)).toEqual({ requestId: 'r1', cannot: 'page-gone' });
  });

  it('offers a request the pages cannot place where it names its document, for the host to settle', () => {
    // No page is listed for the document shown: the tab loaded with nothing listing its pages.
    expect(read(finished({ documentId: 'D1' }), [])).toEqual({ requestId: 'r1' });
    expect(read(finished({ loaderId: 'L2' }), shown({ loaderId: 'L1' }))).toEqual({ requestId: 'r1' });
    // The page was listed by the other capture.
    expect(read(finished({ loaderId: 'L1' }), shown({ documentId: 'D1' }))).toEqual({ requestId: 'r1' });
    expect(read(finished({ documentId: 'D1' }), shown({ loaderId: 'L1' }))).toEqual({ requestId: 'r1' });
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('offers a %s whose body was kept, with its question', (method) => {
    const row = finished({ method, documentId: 'D1', harOverrides: { postDataText: BODY } });
    expect(read(row, shown({ documentId: 'D1' }))).toEqual({ requestId: 'r1', ask: { method } });
    expect(read(row, [])).toEqual({ requestId: 'r1', ask: { method } });
  });

  it('says the body was not kept for a request whose record does not hold it', () => {
    const row = finished({ method: 'POST', documentId: 'D1' });
    expect(read(row, shown({ documentId: 'D1' }))).toEqual({ requestId: 'r1', cannot: 'body-not-kept' });
  });

  it('says the body was never held for a request the capture with no feed listed', () => {
    const row = withNoFeed(finished({ method: 'POST', documentId: 'D1' }));
    expect(read(row, shown({ documentId: 'D1' }))).toEqual({ requestId: 'r1', cannot: 'body-never-held' });
    expect(read(withNoFeed(finished({ documentId: 'D1' })), shown({ documentId: 'D1' }))).toEqual({ requestId: 'r1' });
  });

  describe('a request that names its document by the debugger’s loader', () => {
    const pages = shown({ loaderId: 'L1' });

    it.each<TabKeeping>(['nothing', 'paused', 'devtools'])(
      'says the debugger is off while %s keeps the tab',
      (keeping) => {
        expect(read(finished({ loaderId: 'L1' }), pages, keeping)).toEqual({ requestId: 'r1', cannot: 'debugger-off' });
        // The pages cannot place it: the debugger is still what would tie it to the page.
        expect(read(finished({ loaderId: 'L2' }), pages, keeping)).toEqual({ requestId: 'r1', cannot: 'debugger-off' });
      },
    );

    it('is offered with the debugger on the tab, and on a surface that cannot say', () => {
      expect(read(finished({ loaderId: 'L1' }), pages, 'debug-mode')).toEqual({ requestId: 'r1' });
      expect(read(finished({ loaderId: 'L1' }), pages, null)).toEqual({ requestId: 'r1' });
    });

    it('says the page is gone first: Debug mode would not bring it back', () => {
      const left = [...shown({ loaderId: 'L1' }), ...shown({ loaderId: 'L2' })];
      expect(read(finished({ loaderId: 'L1' }), left, 'nothing')).toEqual({ requestId: 'r1', cannot: 'page-gone' });
    });

    it('is offered under a loader no page lists: a frame inside the page, or a page loaded before the debugger came on', () => {
      // A frame's loader is its own document's, never a listed page's: the host reaches the frame by it.
      expect(read(finished({ loaderId: 'L2' }), pages, 'debug-mode')).toEqual({ requestId: 'r1' });
      expect(read(finished({ loaderId: 'L2' }), [], 'debug-mode')).toEqual({ requestId: 'r1' });
      expect(read(finished({ loaderId: 'L2' }), pages, null)).toEqual({ requestId: 'r1' });
    });

    it.each<TabKeeping | null>(['debug-mode', 'nothing', null])(
      'says the page is gone for a request no page lists that started before the latest page (%s)',
      (keeping) => {
        const gone = { requestId: 'r1', cannot: 'page-gone' };
        const before = finished({ loaderId: 'L0', startedAtMs: 800, completedAtMs: 805 });
        expect(read(before, pages, keeping)).toEqual(gone);
        // The page that came after was listed by the other capture.
        expect(read(before, shown({ documentId: 'D1' }), keeping)).toEqual(gone);
      },
    );

    it('is offered under the loader of the page shown whenever it started: the loader places it', () => {
      const early = finished({ loaderId: 'L1', startedAtMs: 800, completedAtMs: 805 });
      expect(read(early, pages, 'debug-mode')).toEqual({ requestId: 'r1' });
    });

    it('keeps the offer for a request no page lists while no page is listed at all', () => {
      const row = finished({ loaderId: 'L0', startedAtMs: 800, completedAtMs: 805 });
      expect(read(row, [], 'debug-mode')).toEqual({ requestId: 'r1' });
    });
  });

  describe('a request a dedicated worker made, captured by the debugger', () => {
    const pages = shown({ loaderId: 'L1' });
    const byWorker = (over: RowOverrides = {}) => finished({ workerTargetId: 'W1', ...over });

    it('is offered with the debugger on the tab, and on a surface that cannot say: the worker makes it again', () => {
      expect(read(byWorker(), pages, 'debug-mode')).toEqual({ requestId: 'r1' });
      expect(read(byWorker(), pages, null)).toEqual({ requestId: 'r1' });
      expect(read(byWorker(), [], 'debug-mode')).toEqual({ requestId: 'r1' });
    });

    it.each<TabKeeping>(['nothing', 'paused', 'devtools'])(
      'says the debugger is off while %s keeps the tab: it is what reaches the worker',
      (keeping) => {
        expect(read(byWorker(), pages, keeping)).toEqual({ requestId: 'r1', cannot: 'debugger-off' });
      },
    );

    it('says the page is gone where it started before the latest page listed: a worker ends with its page', () => {
      const before = byWorker({ startedAtMs: 800, completedAtMs: 805 });
      expect(read(before, pages, 'debug-mode')).toEqual({ requestId: 'r1', cannot: 'page-gone' });
    });

    it('asks first for a request that may change something, as for the page’s own', () => {
      const post = byWorker({ method: 'POST', harOverrides: { postDataText: BODY } });
      expect(read(post, pages, 'debug-mode')).toEqual({ requestId: 'r1', ask: { method: 'POST' } });
    });
  });

  describe('a request whose body the record left with the debugger', () => {
    const pages = shown({ loaderId: 'L1' });
    const SINCE = 900;
    /** A POST the debugger captured, its body announced and left out of its event. */
    function upload(over: RowOverrides = {}): InspectorRowWithFires {
      const row = finished({ method: 'POST', loaderId: 'L1', ...over });
      const [first, ...rest] = row.lifecycle.har;
      if (!first?.request) throw new Error('the row holds no request');
      const headers = [...first.request.headers, { name: 'Content-Length', value: '304' }];
      const entry = { ...first, request: { ...first.request, headers }, _ohRequestHasBody: true as const };
      return { ...row, lifecycle: { ...row.lifecycle, har: [entry, ...rest] } };
    }
    const asked = { requestId: 'r1', ask: { method: 'POST' } };
    const notKept = { requestId: 'r1', cannot: 'body-not-kept' };

    it('is offered, with its question, while the debugger that watched it is on the tab', () => {
      expect(read(upload(), pages, 'debug-mode', SINCE)).toEqual(asked);
      // Started in the very millisecond the debugger was asked for: watched by it all the same.
      expect(read(upload({ startedAtMs: SINCE, completedAtMs: SINCE + 5 }), pages, 'debug-mode', SINCE)).toEqual(asked);
    });

    it('says the body was not kept once a later debugger is on the tab: it holds nothing of the request', () => {
      expect(read(upload(), pages, 'debug-mode', 1_001)).toEqual(notKept);
    });

    it('says so while the debugger is on its way, and since when is not known yet', () => {
      expect(read(upload(), pages, 'debug-mode')).toEqual(notKept);
    });

    it.each<TabKeeping>(['nothing', 'paused', 'devtools'])(
      'says so with no debugger on the tab (%s), not that Debug mode is the way: it would not bring the body back',
      (keeping) => {
        expect(read(upload(), pages, keeping)).toEqual(notKept);
      },
    );

    it('is offered on a surface that cannot say what keeps the tab, for the host to settle', () => {
      expect(read(upload(), pages, null)).toEqual(asked);
    });

    it('is read by the hook with since when the debugger on the tab now has been there', () => {
      hostAnswers({ ok: true, status: 200 });
      const row = upload();
      const wrapper = ({ children }: { children: ReactNode }) => (
        <TabDebugStandingContext.Provider value={{ keeping: 'debug-mode', debuggerSinceMs: SINCE }}>
          {children}
        </TabDebugStandingContext.Provider>
      );
      expect(renderHook(() => useSendAgainOffer(row, pages), { wrapper }).result.current).toEqual(asked);
    });

    it('says its page is gone before anything of its body', () => {
      const left = [...shown({ loaderId: 'L1' }), ...shown({ loaderId: 'L2' })];
      expect(read(upload(), left, 'nothing')).toEqual({ requestId: 'r1', cannot: 'page-gone' });
    });

    it('leaves a row whose body the record holds as it was: sent under any later debugger', () => {
      const kept = finished({ method: 'POST', loaderId: 'L1', harOverrides: { postDataText: BODY } });
      expect(read(kept, pages, 'debug-mode', 1_001)).toEqual(asked);
      expect(read(kept, pages, 'nothing')).toEqual({ requestId: 'r1', cannot: 'debugger-off' });
    });
  });

  it.each<TabKeeping>(['nothing', 'paused', 'devtools', 'debug-mode'])(
    'offers a request that names its own document whatever keeps the tab (%s)',
    (keeping) => {
      expect(read(finished({ documentId: 'D1' }), shown({ documentId: 'D1' }), keeping)).toEqual({ requestId: 'r1' });
    },
  );

  it('says the page is gone, not the question, for a request of a page the tab has left', () => {
    const pages = [...shown({ documentId: 'D1' }), ...shown({ documentId: 'D2' })];
    const row = finished({ method: 'POST', documentId: 'D1', harOverrides: { postDataText: BODY } });
    expect(read(row, pages)).toEqual({ requestId: 'r1', cannot: 'page-gone' });
  });

  it('says the page itself did not make a request that names no document', () => {
    expect(read(finished(), shown({ documentId: 'D1' }))).toEqual({ requestId: 'r1', cannot: 'not-the-page' });
    expect(read(finished(), [])).toEqual({ requestId: 'r1', cannot: 'not-the-page' });
  });

  describe('a request a frame inside the page made, captured with no debugger', () => {
    /** It names the frame's own document, and no page's. */
    function byFrame(over: RowOverrides = {}): InspectorRowWithFires {
      const row = finished(over);
      return { ...row, lifecycle: { ...row.lifecycle, frameDocumentId: 'F1' } };
    }

    it.each<TabKeeping | null>(['nothing', 'paused', 'devtools', 'debug-mode', null])(
      'is offered whatever keeps the tab (%s): the frame makes it again',
      (keeping) => {
        expect(read(byFrame(), shown({ documentId: 'D1' }), keeping)).toEqual({ requestId: 'r1' });
        expect(read(byFrame(), shown({ loaderId: 'L1' }), keeping)).toEqual({ requestId: 'r1' });
      },
    );

    it('is offered while no page is listed at all, for the host to settle', () => {
      expect(read(byFrame(), [])).toEqual({ requestId: 'r1' });
    });

    it('says the page is gone where it started before the latest page listed', () => {
      const before = byFrame({ startedAtMs: 800, completedAtMs: 805 });
      expect(read(before, shown({ documentId: 'D1' }))).toEqual({ requestId: 'r1', cannot: 'page-gone' });
      expect(read(before, [])).toEqual({ requestId: 'r1' });
    });

    it('is offered where it started in the very millisecond the latest page listed did', () => {
      const withIt = byFrame({ startedAtMs: 900, completedAtMs: 905 });
      expect(read(withIt, shown({ documentId: 'D1' }))).toEqual({ requestId: 'r1' });
    });

    it('says a body was never held for any other method, as for the page’s own', () => {
      expect(read(withNoFeed(byFrame({ method: 'POST' })), shown({ documentId: 'D1' }))).toEqual({
        requestId: 'r1',
        cannot: 'body-never-held',
      });
    });
  });

  it('says a request with no answer yet has not ended: its record holds no request', () => {
    const row = finished({ documentId: 'D1', completedAtMs: undefined, phase: 'pending' });
    const unanswered = { ...row, lifecycle: { ...row.lifecycle, har: [] } };
    expect(read(unanswered, shown({ documentId: 'D1' }))).toEqual({ requestId: 'r1', cannot: 'in-flight' });
  });

  it('offers a request whose answer has begun and not ended as it offers an ended one', () => {
    const begun = { completedAtMs: undefined, phase: 'headers-received' } as const;
    expect(read(finished({ documentId: 'D1', ...begun }), shown({ documentId: 'D1' }))).toEqual({ requestId: 'r1' });
    const post = finished({ method: 'POST', documentId: 'D1', harOverrides: { postDataText: BODY }, ...begun });
    expect(read(post, shown({ documentId: 'D1' }))).toEqual({ requestId: 'r1', ask: { method: 'POST' } });
  });

  it.each<[string, RowOverrides, string]>([
    ['an image', { resourceType: 'image' }, 'not-page-code'],
    ['a worker’s request', { issuedByWorker: 'service-worker' }, 'not-page-code'],
  ])('says why for %s', (_what, over, cannot) => {
    expect(read(finished({ documentId: 'D1', ...over }), shown({ documentId: 'D1' }))).toEqual({
      requestId: 'r1',
      cannot,
    });
  });

  it('reads the offer against the pages it is given: a request of a page the tab has left says so', () => {
    hostAnswers({ ok: true, status: 200 });
    const row = finished({ documentId: 'D1' });
    const left = [...shown({ documentId: 'D1' }), ...shown({ documentId: 'D2' })];
    expect(renderHook(() => useSendAgainOffer(row, left)).result.current).toEqual({
      requestId: 'r1',
      cannot: 'page-gone',
    });
  });

  it('offers nothing on a host that cannot have a request made again', () => {
    const row = finished({ documentId: 'D1' });
    const pages = shown({ documentId: 'D1' });
    expect(renderHook(() => useSendAgainOffer(row, pages)).result.current).toBeNull();

    hostAnswers({ ok: true, status: 200 });
    expect(renderHook(() => useSendAgainOffer(row, pages)).result.current).toEqual({ requestId: 'r1' });
  });
});

describe('the sentence that says why', () => {
  const said = (...args: Parameters<typeof sendAgainWhy>) => sendAgainWhy(...args);
  const key = (reason: Parameters<typeof sendAgainWhy>[1], keeping: TabKeeping | null) =>
    said(translate as Parameters<typeof sendAgainWhy>[0], reason, keeping ? standing(keeping) : null);

  it('a body never held: by what keeps bodies now, with the way to Debug mode only where it is not on', () => {
    expect(key('body-never-held', 'nothing')).toMatchObject({
      sentence: 'panel.inspector.sendAgain.needsDebugMode',
      control: expect.anything(),
    });
    expect(key('body-never-held', 'paused')).toMatchObject({
      sentence: 'shared.chrome.debug.pausedOnTab',
      control: expect.anything(),
    });
    expect(key('body-never-held', 'debug-mode')).toEqual({
      sentence: 'panel.inspector.sendAgain.madeBeforeDebugMode',
      control: undefined,
    });
    // DevTools keeps bodies already: its switch would change nothing for the next request.
    expect(key('body-never-held', 'devtools')).toEqual({
      sentence: 'panel.inspector.sendAgain.madeBeforeDevtools',
      control: undefined,
    });
    expect(key('body-never-held', null)).toEqual({ sentence: 'panel.inspector.sendAgain.bodyNotKept' });
  });

  it('a row made under a debugger that is gone: Debug mode is the way, or the pause’s Resume', () => {
    for (const keeping of ['nothing', 'devtools'] as const) {
      expect(key('debugger-off', keeping)).toMatchObject({
        sentence: 'panel.inspector.sendAgain.madeUnderDebugMode',
        control: expect.anything(),
      });
    }
    expect(key('debugger-off', 'paused')).toMatchObject({
      sentence: 'shared.chrome.debug.pausedOnTab',
      control: expect.anything(),
    });
    expect(key('debugger-off', null)).toEqual({
      sentence: 'panel.inspector.sendAgain.madeUnderDebugMode',
      control: undefined,
    });
  });

  it.each([
    ['in-flight', 'panel.inspector.sendAgain.inFlight'],
    ['not-page-code', 'panel.inspector.sendAgain.notPageCode'],
    ['not-the-page', 'panel.inspector.sendAgain.notThePage'],
    ['page-gone', 'panel.inspector.sendAgain.pageGone'],
    ['worker-gone', 'panel.inspector.sendAgain.workerGone'],
    ['page-refused', 'panel.inspector.sendAgain.pageRefused'],
    ['body-not-kept', 'panel.inspector.sendAgain.bodyNotKept'],
    ['not-kept', 'panel.inspector.sendAgain.notSent'],
    ['unknown-request', 'panel.inspector.sendAgain.notSent'],
    ['unavailable', 'panel.inspector.sendAgain.notSent'],
  ] as const)('%s says its own sentence whatever keeps the tab, and carries no control', (reason, sentence) => {
    for (const keeping of ['nothing', 'paused', 'debug-mode', 'devtools', null] as const) {
      expect(key(reason, keeping)).toEqual({ sentence });
    }
  });
});

describe('the ways to have a request made again', () => {
  const reload = { onReload: vi.fn(), shortcut: '' };
  const names = (): (string | null)[] => screen.queryAllByRole('button').map((each) => each.textContent);

  it('leads with "Send again", the reload plain beside it, and waits while its request is in flight', async () => {
    let settle: (answer: SendAgainAnswer) => void = () => {};
    const send = hostAnswers(new Promise<SendAgainAnswer>((resolve) => (settle = resolve)));
    render(<RequestAgainActions sendAgain={{ requestId: 'r1' }} reload={reload} />);

    expect(names()).toEqual(['Send again', 'Reload page']);
    const button = screen.getByTestId('send-again') as HTMLButtonElement;
    expect(button.className).toContain('dt-btn-primary');
    expect(screen.getByTestId('reload-page-offer').className).not.toContain('dt-btn-primary');

    fireEvent.click(button);
    expect(send).toHaveBeenCalledWith('r1', false);
    expect(button.disabled).toBe(true);

    await act(async () => settle({ ok: true, status: 200 }));
    expect(button.disabled).toBe(false);
    expect(screen.queryByTestId('send-again-cannot')).toBeNull();
  });

  it('puts the button back with the reason after a press that sent nothing', async () => {
    hostAnswers({ ok: false, reason: 'page-refused' });
    render(<RequestAgainActions sendAgain={{ requestId: 'r1' }} reload={reload} />);

    fireEvent.click(screen.getByTestId('send-again'));

    await waitFor(() => expect(screen.getByTestId('send-again-cannot').textContent).toBe(PAGE_REFUSED));
    expect((screen.getByTestId('send-again') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says what the page refused on a line of its own under the buttons, after a failed request’s mark', async () => {
    hostAnswers({ ok: false, reason: 'page-refused' });
    const view = render(<RequestAgainActions sendAgain={{ requestId: 'r1' }} reload={reload} />);

    fireEvent.click(screen.getByTestId('send-again'));

    const line = await screen.findByTestId('send-again-refused');
    expect(line.textContent).toBe(PAGE_REFUSED);
    expect(line.firstElementChild?.getAttribute('class')).toContain('dt-resource-icon--failed');
    expect(view.container.querySelector('.dt-again-actions')?.nextElementSibling).toBe(line);
    expect(view.container.querySelector('.dt-again-actions [data-testid="send-again-cannot"]')).toBeNull();
    expect(names()).toEqual(['Send again', 'Reload page']);
  });

  it('ends that line with how the request the failed send made says it failed', async () => {
    hostAnswers({ ok: false, reason: 'page-refused' });
    const first = finished();
    const made = makeRow({ url: ADDRESS, requestId: 'r2', startedAtMs: Date.now() + 1_000 });
    const refused = { ...made.lifecycle, phase: 'failed' as const, error: { code: 'net::ERR_FAILED', reason: '' } };
    const list: ListedRequests = { rows: () => [first, { ...made, lifecycle: refused }], subscribe: () => () => {} };
    render(
      <ListedRequestsContext.Provider value={list}>
        <RequestAgainActions sendAgain={{ requestId: 'r1' }} reload={reload} />
      </ListedRequestsContext.Provider>,
    );

    fireEvent.click(screen.getByTestId('send-again'));

    const line = await screen.findByTestId('send-again-refused');
    expect(line.textContent).toBe('The page could not send this request: (blocked:other).');
  });

  it('keeps a reason that is not the page’s beside the buttons, with no mark', async () => {
    hostAnswers({ ok: false, reason: 'page-gone' });
    const view = render(<RequestAgainActions sendAgain={{ requestId: 'r1' }} reload={reload} />);

    fireEvent.click(screen.getByTestId('send-again'));

    await waitFor(() => expect(screen.getByTestId('send-again-cannot').textContent).toBe(PAGE_GONE));
    expect(screen.getByTestId('send-again-cannot').parentElement?.className).toBe('dt-again-actions');
    expect(screen.queryByTestId('send-again-refused')).toBeNull();
    expect(view.container.querySelector('.dt-resource-icon')).toBeNull();
  });

  it('says why in the button’s place once the host answers that the request’s page is gone', async () => {
    hostAnswers({ ok: false, reason: 'page-gone' });
    render(<RequestAgainActions sendAgain={{ requestId: 'r1' }} reload={reload} />);

    fireEvent.click(screen.getByTestId('send-again'));

    await waitFor(() => expect(screen.getByTestId('send-again-cannot').textContent).toBe(PAGE_GONE));
    expect(names()).toEqual(['Reload page']);
    expect(screen.getByTestId('reload-page-offer').className).toContain('dt-btn-primary');
  });

  it('puts the button back with the general sentence where the host fails at the press', async () => {
    const fails = vi.fn((): Promise<SendAgainAnswer> => Promise.reject(new Error('the background is gone')));
    registerCapability('sendRequestAgain', fails);
    render(<RequestAgainActions sendAgain={{ requestId: 'r1' }} reload={reload} />);

    fireEvent.click(screen.getByTestId('send-again'));

    await waitFor(() => expect(screen.getByTestId('send-again-cannot').textContent).toBe(NOT_SENT));
    expect((screen.getByTestId('send-again') as HTMLButtonElement).disabled).toBe(false);
  });

  it('starts over for another request: what a press on the last one came to is not said of it', async () => {
    hostAnswers({ ok: false, reason: 'page-gone' });
    const view = render(<RequestAgainActions sendAgain={{ requestId: 'r1' }} reload={reload} />);
    fireEvent.click(screen.getByTestId('send-again'));
    await waitFor(() => expect(screen.getByTestId('send-again-cannot').textContent).toBe(PAGE_GONE));
    expect(screen.queryByTestId('send-again')).toBeNull();

    view.rerender(<RequestAgainActions sendAgain={{ requestId: 'r2' }} reload={reload} />);
    expect(screen.queryByTestId('send-again-cannot')).toBeNull();
    expect((screen.getByTestId('send-again') as HTMLButtonElement).disabled).toBe(false);
  });

  it('takes the reason of a press that sent nothing away at the next press', async () => {
    let settle: (answer: SendAgainAnswer) => void = () => {};
    const send = vi
      .fn<(requestId: string, confirmed: boolean) => Promise<SendAgainAnswer>>()
      .mockResolvedValueOnce({ ok: false, reason: 'page-refused' })
      .mockReturnValueOnce(new Promise<SendAgainAnswer>((resolve) => (settle = resolve)));
    registerCapability('sendRequestAgain', send);
    render(<RequestAgainActions sendAgain={{ requestId: 'r1' }} reload={reload} />);

    fireEvent.click(screen.getByTestId('send-again'));
    await waitFor(() => expect(screen.getByTestId('send-again-cannot').textContent).toBe(PAGE_REFUSED));

    fireEvent.click(screen.getByTestId('send-again'));
    expect(screen.queryByTestId('send-again-cannot')).toBeNull();
    await act(async () => settle({ ok: true, status: 200 }));
  });

  it.each([
    ['worker-gone', WORKER_GONE],
    ['not-the-page', NOT_THE_PAGE],
    ['unknown-request', NOT_SENT],
  ] as const)('takes the button away once the host answers %s: no later press sends it', async (reason, sentence) => {
    hostAnswers({ ok: false, reason });
    render(<RequestAgainActions sendAgain={{ requestId: 'r1' }} reload={reload} />);

    fireEvent.click(screen.getByTestId('send-again'));

    await waitFor(() => expect(screen.getByTestId('send-again-cannot').textContent).toBe(sentence));
    expect(names()).toEqual(['Reload page']);
  });

  it('says why in the button’s place where the request cannot be sent again, the reload its way', () => {
    render(<RequestAgainActions sendAgain={{ requestId: 'r1', cannot: 'page-gone' }} reload={reload} />);

    expect(screen.getByTestId('send-again-cannot').textContent).toBe(PAGE_GONE);
    expect(names()).toEqual(['Reload page']);
    expect(screen.getByTestId('reload-page-offer').className).toContain('dt-btn-primary');
  });

  it('says the body was not kept in the button’s place', () => {
    render(<RequestAgainActions sendAgain={{ requestId: 'r1', cannot: 'body-not-kept' }} reload={reload} />);

    expect(screen.getByTestId('send-again-cannot').textContent).toBe(BODY_NOT_KEPT);
    expect(screen.queryByTestId('send-again-way')).toBeNull();
    expect(names()).toEqual(['Reload page']);
  });

  it.each<[TabKeeping, string, string[]]>([
    ['nothing', NEEDS_DEBUG_MODE, ['way: nothing', 'Reload page']],
    ['paused', PAUSED, ['way: paused', 'Reload page']],
    ['debug-mode', BEFORE_DEBUG_MODE, ['Reload page']],
    ['devtools', BEFORE_DEVTOOLS, ['Reload page']],
  ])(
    'a body never held, while %s keeps the tab: its sentence, and the way to Debug mode before the reload',
    (keeping, sentence, buttons) => {
      const offer = { requestId: 'r1', cannot: 'body-never-held' } as const;
      render(under(keeping, <RequestAgainActions sendAgain={offer} reload={reload} />));

      expect(screen.getByTestId('send-again-cannot').textContent).toBe(sentence);
      expect(names()).toEqual(buttons);
    },
  );

  it('a row made under a debugger that is gone carries the way to Debug mode', () => {
    const offer = { requestId: 'r1', cannot: 'debugger-off' } as const;
    render(under('nothing', <RequestAgainActions sendAgain={offer} reload={reload} />));

    expect(screen.getByTestId('send-again-cannot').textContent).toBe(UNDER_DEBUG_MODE);
    expect(screen.getByTestId('send-again-way').textContent).toBe('way: nothing');
  });

  it.each([
    ['in-flight', IN_FLIGHT],
    ['not-the-page', NOT_THE_PAGE],
    ['worker-gone', WORKER_GONE],
  ] as const)('says a request’s own reason in the button’s place: %s', (cannot, sentence) => {
    render(under('nothing', <RequestAgainActions sendAgain={{ requestId: 'r1', cannot }} reload={reload} />));

    expect(screen.getByTestId('send-again-cannot').textContent).toBe(sentence);
    expect(screen.queryByTestId('send-again-way')).toBeNull();
    expect(names()).toEqual(['Reload page']);
  });

  it.each(['not-page-code', 'not-kept'] as const)(
    'says nothing of "Send again" where it was never the request’s way: %s',
    (cannot) => {
      render(under('nothing', <RequestAgainActions sendAgain={{ requestId: 'r1', cannot }} reload={reload} />));

      expect(screen.queryByTestId('send-again-cannot')).toBeNull();
      expect(names()).toEqual(['Reload page']);
      expect(screen.getByTestId('reload-page-offer').className).toContain('dt-btn-primary');
    },
  );

  describe('for a request that may change something', () => {
    const asked = { requestId: 'r1', ask: { method: 'POST' } };

    it('asks from the button, and sends nothing on the press alone or on Cancel', async () => {
      const send = hostAnswers({ ok: true, status: 200 });
      render(<RequestAgainActions sendAgain={asked} reload={reload} />);
      expect(names()).toEqual(['Send again', 'Reload page']);

      fireEvent.click(screen.getByTestId('send-again'));
      expect(await screen.findByText(QUESTION)).toBeTruthy();
      expect(screen.getByText(WHAT_A_POST_DOES)).toBeTruthy();
      expect(send).not.toHaveBeenCalled();

      fireEvent.click(screen.getByText('Cancel'));
      expect(send).not.toHaveBeenCalled();
    });

    it('sends it once with the yes, and asks again at the next press', async () => {
      const send = hostAnswers({ ok: true, status: 200 });
      render(<RequestAgainActions sendAgain={asked} reload={reload} />);

      fireEvent.click(screen.getByTestId('send-again'));
      await screen.findByText(QUESTION);
      fireEvent.click(yes());
      expect(send).toHaveBeenCalledTimes(1);
      expect(send).toHaveBeenCalledWith('r1', true);

      await waitFor(() => expect((screen.getByTestId('send-again') as HTMLButtonElement).disabled).toBe(false));
      fireEvent.click(screen.getByTestId('send-again'));
      expect(send).toHaveBeenCalledTimes(1);
    });
  });

  it('draws the reload alone where "Send again" is not offered, and nothing with neither', () => {
    const view = render(<RequestAgainActions reload={reload} />);
    expect(names()).toEqual(['Reload page']);
    expect(screen.getByTestId('reload-page-offer').className).toContain('dt-btn-primary');
    fireEvent.click(screen.getByTestId('reload-page-offer'));
    expect(reload.onReload).toHaveBeenCalledTimes(1);

    view.rerender(<RequestAgainActions reload={null} />);
    expect(view.container.firstChild).toBeNull();
  });
});

describe('the row menu’s "Send again"', () => {
  const onAskSendAgain = vi.fn<(ask: RowSendAgainAskState) => void>();
  afterEach(() => {
    onAskSendAgain.mockClear();
  });

  function openMenu(row: InspectorRowWithFires, pages: readonly Page[], keeping?: TabKeeping): void {
    const menu = (
      <App>
        <RequestContextMenu
          state={{ x: 10, y: 10, requestId: row.lifecycle.requestId }}
          row={row}
          allRows={[row]}
          pages={pages}
          onClose={() => {}}
          onAskSendAgain={onAskSendAgain}
          onCopyAsHar={() => {}}
          onSaveAsHar={() => {}}
          onSaveAllAsHar={() => {}}
          onCopyAllAsHar={() => {}}
        />
      </App>
    );
    render(keeping ? under(keeping, menu) : menu);
  }
  const first = (): HTMLButtonElement => document.querySelector('.dt-ctx-menu > button') as HTMLButtonElement;

  it('stands first and sends the row’s request, saying so where the host sent nothing', async () => {
    const send = hostAnswers({ ok: false, reason: 'page-refused' });
    openMenu(finished({ documentId: 'D1' }), shown({ documentId: 'D1' }));

    expect(first().textContent).toBe('Send again');
    expect(first().disabled).toBe(false);
    fireEvent.click(first());

    expect(send).toHaveBeenCalledWith('r1', false);
    expect(onAskSendAgain).not.toHaveBeenCalled();
    expect(await screen.findByText(PAGE_REFUSED)).toBeTruthy();
  });

  it('hands a request that may change something to its question, where the menu stood, and sends nothing', () => {
    const send = hostAnswers({ ok: true, status: 200 });
    const row = finished({ documentId: 'D1', method: 'POST', harOverrides: { postDataText: BODY } });
    openMenu(row, shown({ documentId: 'D1' }));

    expect(first().disabled).toBe(false);
    fireEvent.click(first());

    expect(onAskSendAgain).toHaveBeenCalledWith({ x: 10, y: 10, requestId: 'r1', question: { method: 'POST' } });
    expect(send).not.toHaveBeenCalled();
  });

  const greyItem = (): HTMLElement => screen.getByTestId('send-again-why-item');

  it('is greyed for a request that cannot be sent again, first in the menu, and a press sends nothing', () => {
    const send = hostAnswers({ ok: true, status: 200 });
    openMenu(finished({ documentId: 'D1', method: 'POST' }), shown({ documentId: 'D1' }));

    expect(document.querySelector('.dt-ctx-menu')?.firstElementChild).toBe(greyItem());
    expect(greyItem().textContent).toBe('Send again ▸');
    expect(greyItem().className).toContain('disabled');
    // The label alone is disabled, so a control in the card beside it is not.
    expect(greyItem().getAttribute('aria-disabled')).toBeNull();
    expect(greyItem().firstElementChild?.getAttribute('aria-disabled')).toBe('true');
    expect(screen.queryByTestId('send-again-why')).toBeNull();
    fireEvent.click(greyItem());
    expect(send).not.toHaveBeenCalled();
    expect(first().textContent).toBe('Open in new tab');
  });

  it('says why in a card beside the grey item while the pointer is on it', () => {
    hostAnswers({ ok: true, status: 200 });
    openMenu(finished({ documentId: 'D1', resourceType: 'image' }), shown({ documentId: 'D1' }), 'nothing');

    fireEvent.mouseEnter(greyItem());
    expect(screen.getByTestId('send-again-why').textContent).toBe(NOT_PAGE_CODE);
    expect(screen.getByTestId('send-again-why').querySelector('button')).toBeNull();

    fireEvent.mouseLeave(greyItem());
    expect(screen.queryByTestId('send-again-why')).toBeNull();
  });

  it('carries the way to Debug mode in that card where Debug mode is the way', () => {
    hostAnswers({ ok: true, status: 200 });
    const row = withNoFeed(finished({ documentId: 'D1', method: 'POST' }));
    openMenu(row, shown({ documentId: 'D1' }), 'nothing');

    fireEvent.mouseEnter(greyItem());
    const card = screen.getByTestId('send-again-why');
    expect(card.textContent).toBe(`${NEEDS_DEBUG_MODE}way: nothing`);
    expect(card.querySelector('.dt-ctx-why-way button')?.textContent).toBe('way: nothing');
  });

  it('greys a row made under a debugger that is gone, and offers it again once the debugger is back', () => {
    hostAnswers({ ok: true, status: 200 });
    const row = finished({ loaderId: 'L1' });
    openMenu(row, shown({ loaderId: 'L1' }), 'nothing');
    fireEvent.mouseEnter(greyItem());
    expect(screen.getByTestId('send-again-why').textContent).toBe(`${UNDER_DEBUG_MODE}way: nothing`);
    cleanup();

    openMenu(row, shown({ loaderId: 'L1' }), 'debug-mode');
    expect(screen.queryByTestId('send-again-why-item')).toBeNull();
    expect(first().textContent).toBe('Send again');
    expect(first().disabled).toBe(false);
  });

  it('says a refusal the host answers after a press in the same words', async () => {
    hostAnswers({ ok: false, reason: 'not-the-page' });
    openMenu(finished({ documentId: 'D1' }), shown({ documentId: 'D1' }));

    fireEvent.click(first());
    expect(await screen.findByText(NOT_THE_PAGE)).toBeTruthy();
  });

  it('the card alone says the general sentence for a reason with none of its own', () => {
    render(<RowSendAgainWhy reason="unknown-request" />);
    fireEvent.mouseEnter(greyItem());
    expect(screen.getByTestId('send-again-why').textContent).toBe(NOT_SENT);
  });

  it('says nothing after a send that went', async () => {
    const send = hostAnswers({ ok: true, status: 200 });
    openMenu(finished({ documentId: 'D1' }), shown({ documentId: 'D1' }));

    fireEvent.click(first());
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    // Long enough for a message to be drawn, as a refusal's is.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    expect(screen.queryByText(NOT_SENT)).toBeNull();
    expect(document.querySelector('.ant-message-notice')).toBeNull();
  });

  it('keeps the card as the pointer leaves while something in it holds the focus, and not after', () => {
    hostAnswers({ ok: true, status: 200 });
    const row = withNoFeed(finished({ documentId: 'D1', method: 'POST' }));
    openMenu(row, shown({ documentId: 'D1' }), 'nothing');

    fireEvent.mouseEnter(greyItem());
    const way = screen.getByRole('button', { name: 'way: nothing' });
    way.focus();
    fireEvent.mouseLeave(greyItem());
    expect(screen.getByTestId('send-again-why')).toBeTruthy();

    way.blur();
    fireEvent.mouseLeave(greyItem());
    expect(screen.queryByTestId('send-again-why')).toBeNull();
  });

  it('opens a popup of the card’s own control inside the card, so a press on it is a press in the menu', async () => {
    const control = (
      <Popover content="Turn Debug mode on for this tab?" trigger="click">
        <button type="button">way</button>
      </Popover>
    );
    render(
      <TabDebugStandingContext.Provider value={{ keeping: 'nothing', control }}>
        <RowSendAgainWhy reason="debugger-off" />
      </TabDebugStandingContext.Provider>,
    );

    fireEvent.mouseEnter(greyItem());
    fireEvent.click(screen.getByRole('button', { name: 'way' }));
    const popup = await screen.findByText('Turn Debug mode on for this tab?');
    expect(screen.getByTestId('send-again-why').contains(popup)).toBe(true);
  });

  it('is not listed on a host that cannot have a request made again', () => {
    openMenu(finished({ documentId: 'D1' }), shown({ documentId: 'D1' }));

    expect(first().textContent).toBe('Open in new tab');
  });
});

describe('the question a row’s menu leaves in its place', () => {
  const state: RowSendAgainAskState = { x: 10, y: 10, requestId: 'r1', question: { method: 'POST' } };

  function ask(onClose: () => void): void {
    render(
      <App>
        <RowSendAgainAsk state={state} onClose={onClose} />
      </App>,
    );
  }

  it('is open at once, and Cancel closes it with nothing sent', async () => {
    const send = hostAnswers({ ok: true, status: 200 });
    const onClose = vi.fn();
    ask(onClose);

    expect(await screen.findByText(QUESTION)).toBeTruthy();
    expect(screen.getByText(WHAT_A_POST_DOES)).toBeTruthy();
    fireEvent.click(screen.getByText('Cancel'));

    expect(send).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('sends the request once with the yes, closes, and says so where the host sent nothing', async () => {
    const send = hostAnswers({ ok: false, reason: 'page-gone' });
    const onClose = vi.fn();
    ask(onClose);

    await screen.findByText(QUESTION);
    fireEvent.click(yes());

    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('r1', true);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(PAGE_GONE)).toBeTruthy();
  });

  it('stands where the menu stood', async () => {
    hostAnswers({ ok: true, status: 200 });
    render(
      <App>
        <RowSendAgainAsk state={{ ...state, x: 120, y: 80 }} onClose={() => {}} />
      </App>,
    );

    await screen.findByText(QUESTION);
    const anchor = document.querySelector('.dt-point-anchor') as HTMLElement;
    expect(anchor.style.left).toBe('120px');
    expect(anchor.style.top).toBe('80px');
  });
});

describe('what the panel reads for a request with no answer yet', () => {
  const SINCE = 900;
  type Sent = { name: string; value: string }[];
  /** A row with no entry: what the record holds of a request before its answer begins. */
  function unanswered(
    over: RowOverrides,
    held: { documentId?: string; headers?: Sent; provisional?: boolean },
  ): InspectorRowWithFires {
    const row = makeRow({ url: ADDRESS, requestId: 'r1', phase: 'pending', ...over });
    return {
      ...row,
      lifecycle: {
        ...row.lifecycle,
        har: [],
        ...(held.documentId ? { documentId: held.documentId } : {}),
        ...(held.headers ? { requestHeaders: held.headers, requestHeadersProvisional: held.provisional ?? false } : {}),
      },
    };
  }
  const WITH_BODY: Sent = [{ name: 'Content-Length', value: '19' }];
  const debugged = (over: RowOverrides = {}, headers: Sent = []) =>
    unanswered({ loaderId: 'L1', ...over }, { headers });
  const plain = (over: RowOverrides = {}) => unanswered(over, { documentId: 'D1', headers: [], provisional: true });

  it('offers a GET the page shown made, under either capture', () => {
    expect(read(plain(), shown({ documentId: 'D1' }))).toEqual({ requestId: 'r1' });
    expect(read(debugged(), shown({ loaderId: 'L1' }), 'debug-mode', SINCE)).toEqual({ requestId: 'r1' });
  });

  it('says a body needs Debug mode for a request captured with none', () => {
    expect(read(plain({ method: 'POST' }), shown({ documentId: 'D1' }), 'nothing')).toEqual({
      requestId: 'r1',
      cannot: 'body-never-held',
    });
  });

  it('offers a request with a body, with its question, while the debugger that watched it is on the tab', () => {
    const post = debugged({ method: 'POST' }, WITH_BODY);
    const pages = shown({ loaderId: 'L1' });
    expect(read(post, pages, 'debug-mode', SINCE)).toEqual({ requestId: 'r1', ask: { method: 'POST' } });
    expect(read(post, pages, 'debug-mode', 1_001)).toEqual({ requestId: 'r1', cannot: 'body-not-kept' });
    expect(read(post, pages, 'nothing')).toEqual({ requestId: 'r1', cannot: 'body-not-kept' });
  });

  it('reads a dedicated worker’s request as the debugger’s: its body with the debugger that watched it', () => {
    const byWorker = (over: RowOverrides = {}, headers: Sent = []) =>
      unanswered({ workerTargetId: 'W1', ...over }, { headers });
    const pages = shown({ loaderId: 'L1' });
    expect(read(byWorker(), pages, 'debug-mode', SINCE)).toEqual({ requestId: 'r1' });
    const post = byWorker({ method: 'POST' }, WITH_BODY);
    expect(read(post, pages, 'debug-mode', SINCE)).toEqual({ requestId: 'r1', ask: { method: 'POST' } });
    expect(read(post, pages, 'debug-mode', 1_001)).toEqual({ requestId: 'r1', cannot: 'body-not-kept' });
    expect(read(post, pages, 'nothing')).toEqual({ requestId: 'r1', cannot: 'body-not-kept' });
    const cooked = unanswered({ workerTargetId: 'W1' }, { headers: [], provisional: true });
    expect(read(cooked, pages, 'debug-mode', SINCE)).toEqual({ requestId: 'r1', cannot: 'in-flight' });
  });

  it('says a request with a body has not ended while the browser’s DevTools keep the tab', () => {
    const pages = shown({ documentId: 'D1' });
    const notEnded = { requestId: 'r1', cannot: 'in-flight' };
    expect(read(plain({ method: 'POST' }), pages, 'devtools')).toEqual(notEnded);
    const begun = finished({ method: 'POST', documentId: 'D1', completedAtMs: undefined, phase: 'headers-received' });
    expect(read(withNoFeed(begun), pages, 'devtools')).toEqual(notEnded);
    // Ended with the plain capture's record still: it was made before DevTools was open.
    expect(read(withNoFeed(finished({ method: 'POST', documentId: 'D1' })), pages, 'devtools')).toEqual({
      requestId: 'r1',
      cannot: 'body-never-held',
    });
  });

  it('says an image’s own reason while the browser’s DevTools keep the tab, though it has not ended', () => {
    const begun = { completedAtMs: undefined, phase: 'headers-received' } as const;
    const image = finished({ documentId: 'D1', resourceType: 'image', ...begun });
    expect(read(image, shown({ documentId: 'D1' }), 'devtools')).toEqual({ requestId: 'r1', cannot: 'not-page-code' });
  });

  it('says Debug mode is the way for the debugger’s GET once the debugger has left the tab', () => {
    expect(read(debugged(), shown({ loaderId: 'L1' }), 'nothing')).toEqual({ requestId: 'r1', cannot: 'debugger-off' });
  });

  it('says it has not ended while its row does not hold the headers it went out with', () => {
    const cooked = unanswered({ loaderId: 'L1' }, { headers: [], provisional: true });
    expect(read(cooked, shown({ loaderId: 'L1' }), 'debug-mode', SINCE)).toEqual({
      requestId: 'r1',
      cannot: 'in-flight',
    });
    expect(read(unanswered({}, { documentId: 'D1' }), shown({ documentId: 'D1' }))).toEqual({
      requestId: 'r1',
      cannot: 'in-flight',
    });
  });
});
