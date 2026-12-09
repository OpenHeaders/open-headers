// @vitest-environment jsdom
/**
 * "Send again" as the panel offers it for one listed request.
 *
 * Pins what the panel reads from its own record — a GET or a HEAD of the
 * page shown is offered, one of a page the tab has left says so, anything
 * else is not offered, and nothing is on a host that cannot send — then the
 * button itself (it leads the reload, waits while its request is in flight,
 * comes back with the reason after a refusal) and the row menu's item.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { Page } from '@openheaders/core/page-stream';
import type { SendAgainAnswer } from '@openheaders/core/request-lifecycle';
import { RequestAgainActions } from '@openheaders/ui/panel/components/detail/RequestAgainActions';
import { RequestContextMenu } from '@openheaders/ui/panel/components/traffic/RequestContextMenu';
import type { InspectorRowWithFires } from '@openheaders/ui/panel/data/inspector-row-projection';
import { supersessionAnchorFromPages } from '@openheaders/ui/panel/data/request-state';
import { readSendAgain, useSendAgainOffer } from '@openheaders/ui/panel/data/send-again';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makePage, makeRow, type RowOverrides } from '../__factories__/lifecycle';

const ADDRESS = 'https://api.openheaders.io/v2/user';
const PAGE_GONE = 'The page that made this request is gone, so it cannot be sent again.';
const PAGE_REFUSED = 'The page could not send this request.';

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
  const send = vi.fn(async (_requestId: string) => answer);
  registerCapability('sendRequestAgain', send);
  return send;
}

afterEach(() => {
  cleanup();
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

  it('offers nothing for a request that names no document', () => {
    expect(read(finished(), shown({ documentId: 'D1' }))).toBeNull();
    expect(read(finished(), [])).toBeNull();
  });

  it.each<[string, RowOverrides]>([
    ['a request that may change something', { method: 'POST' }],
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
    expect(send).toHaveBeenCalledWith('r1');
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
  function openMenu(row: InspectorRowWithFires, pages: readonly Page[]): void {
    render(
      <App>
        <RequestContextMenu
          state={{ x: 10, y: 10, requestId: row.lifecycle.requestId }}
          row={row}
          allRows={[row]}
          pages={pages}
          onClose={() => {}}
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

    expect(send).toHaveBeenCalledWith('r1');
    expect(await screen.findByText(PAGE_REFUSED)).toBeTruthy();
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
