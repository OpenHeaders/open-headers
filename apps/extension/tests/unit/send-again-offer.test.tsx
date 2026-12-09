// @vitest-environment jsdom
/**
 * "Send again" as the panel offers it for one listed request.
 *
 * Pins what the panel reads from its own record — a GET or a HEAD of the
 * page shown is offered, any other method with its question, one of a page
 * the tab has left or whose body was not kept says so, anything else is not
 * offered, and nothing is on a host that cannot send — then the button
 * itself (it leads the reload, waits while its request is in flight, comes
 * back with the reason after a refusal, asks first where the request may
 * change something), the row menu's item, and the question the menu leaves
 * in its place.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { Page } from '@openheaders/core/page-stream';
import type { SendAgainAnswer } from '@openheaders/core/request-lifecycle';
import { RequestAgainActions } from '@openheaders/ui/panel/components/detail/RequestAgainActions';
import { RequestContextMenu } from '@openheaders/ui/panel/components/traffic/RequestContextMenu';
import { RowSendAgainAsk, type RowSendAgainAskState } from '@openheaders/ui/panel/components/traffic/row-send-again';
import type { InspectorRowWithFires } from '@openheaders/ui/panel/data/inspector-row-projection';
import { supersessionAnchorFromPages } from '@openheaders/ui/panel/data/request-state';
import { readSendAgain, useSendAgainOffer } from '@openheaders/ui/panel/data/send-again';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makePage, makeRow, type RowOverrides } from '../__factories__/lifecycle';

const ADDRESS = 'https://api.openheaders.io/v2/user';
const PAGE_GONE = 'The page that made this request is gone, so it cannot be sent again.';
const PAGE_REFUSED = 'The page could not send this request.';
const BODY_NOT_KEPT = 'The body of this request was not kept, so it cannot be sent again.';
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
const read = (row: InspectorRowWithFires, pages: readonly Page[]) =>
  readSendAgain(row, supersessionAnchorFromPages(pages));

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

  it('says the page is gone, not the question, for a request of a page the tab has left', () => {
    const pages = [...shown({ documentId: 'D1' }), ...shown({ documentId: 'D2' })];
    const row = finished({ method: 'POST', documentId: 'D1', harOverrides: { postDataText: BODY } });
    expect(read(row, pages)).toEqual({ requestId: 'r1', cannot: 'page-gone' });
  });

  it('offers nothing for a request that names no document', () => {
    expect(read(finished(), shown({ documentId: 'D1' }))).toBeNull();
    expect(read(finished(), [])).toBeNull();
  });

  it.each<[string, RowOverrides]>([
    ['a request still in flight', { completedAtMs: undefined, phase: 'pending' }],
    ['an image', { resourceType: 'image' }],
    ['a worker’s request', { issuedByWorker: 'service-worker' }],
  ])('offers nothing for %s', (_what, over) => {
    expect(read(finished({ documentId: 'D1', ...over }), shown({ documentId: 'D1' }))).toBeNull();
  });

  it('offers nothing on a host that cannot have a request made again', () => {
    const row = finished({ documentId: 'D1' });
    const pages = shown({ documentId: 'D1' });
    expect(renderHook(() => useSendAgainOffer(row, pages)).result.current).toBeNull();

    hostAnswers({ ok: true, status: 200 });
    expect(renderHook(() => useSendAgainOffer(row, pages)).result.current).toEqual({ requestId: 'r1' });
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

  it('says why in the button’s place once the host answers that the request’s page is gone', async () => {
    hostAnswers({ ok: false, reason: 'page-gone' });
    render(<RequestAgainActions sendAgain={{ requestId: 'r1' }} reload={reload} />);

    fireEvent.click(screen.getByTestId('send-again'));

    await waitFor(() => expect(screen.getByTestId('send-again-cannot').textContent).toBe(PAGE_GONE));
    expect(names()).toEqual(['Reload page']);
    expect(screen.getByTestId('reload-page-offer').className).toContain('dt-btn-primary');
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
    expect(names()).toEqual(['Reload page']);
  });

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

  function openMenu(row: InspectorRowWithFires, pages: readonly Page[]): void {
    render(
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
      </App>,
    );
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

  it('is greyed for a request that cannot be sent again', () => {
    const send = hostAnswers({ ok: true, status: 200 });
    openMenu(finished({ documentId: 'D1', method: 'POST' }), shown({ documentId: 'D1' }));

    expect(first().textContent).toBe('Send again');
    expect(first().disabled).toBe(true);
    fireEvent.click(first());
    expect(send).not.toHaveBeenCalled();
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
});
