// @vitest-environment jsdom
/**
 * "Edit and Send again" — a listed request's copy in a tab of its own.
 *
 * The tab reads the request its row would be sent again as and opens it in
 * the request editor's own request half: the URL bar, Params, Headers and
 * Body, and Send. Send hands the copy to the host as it is written; one that
 * may change something asks first. Under the copy stand the details of the
 * request its last send made — and, where the page's own fetch failed, of
 * the request that send made, under one line that says how it failed. A
 * request that cannot be sent again is not handed over, and the tab says why.
 */

import '../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/schema';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type {
  EditedRequest,
  RequestToEditAnswer,
  SendAgainAnswer,
  SendAgainRequest,
  SendEditedAnswer,
} from '@openheaders/core/request-lifecycle';
import type { DrawRequestDetails } from '@openheaders/ui/panel/components/request-edit/RequestEditAnswer';
import { RequestEditTab } from '@openheaders/ui/panel/components/request-edit/RequestEditTab';
import { hostEditsAndSends } from '@openheaders/ui/panel/data/edit-and-send';
import type { InspectorRowWithFires } from '@openheaders/ui/panel/data/inspector-row-projection';
import type { RequestEditInspectorTab } from '@openheaders/ui/panel/data/inspector-tab';
import { type ListedRequests, ListedRequestsContext, type SentRequest } from '@openheaders/ui/panel/data/sent-request';
import {
  type TabDebugStanding,
  TabDebugStandingContext,
  type TabKeeping,
} from '@openheaders/ui/panel/data/tab-debug-standing';
import type { UseInspectorEditorGroupsApi } from '@openheaders/ui/panel/data/use-inspector-editor-groups';
import { type TabSaveRefMap, useTabCloseGuard } from '@openheaders/ui/panel/data/use-tab-close-guard';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  set,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from 'antd';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveDevPanelIdentity } from '@/host/surface-identity-resolvers';
import { makeRow } from '../__factories__/lifecycle';

vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value, onChange }: { value?: string; onChange?: (next: string) => void }) => (
    <textarea data-testid="code-editor" value={value} onChange={(e) => onChange?.(e.target.value)} />
  ),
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

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

const ADDRESS = 'https://api.openheaders.io/v2/orders?state=open';
const identity = resolveDevPanelIdentity();

const TAB: RequestEditInspectorTab = {
  kind: 'request-edit',
  id: 'requestedit:r1',
  label: '#1 api.openheaders.io/v2/orders',
  requestId: 'r1',
  method: 'GET',
  url: ADDRESS,
  timestamp: 1000,
};

function asRead(over: Partial<SendAgainRequest> = {}): SendAgainRequest {
  return {
    url: ADDRESS,
    method: 'GET',
    headers: [['x-client', 'web']],
    body: null,
    credentials: 'same-origin',
    ...over,
  };
}

function hostHands(answer: RequestToEditAnswer, sent: SendEditedAnswer = { ok: true, status: 200, url: ADDRESS }) {
  const read = vi.fn(async (_requestId: string) => answer);
  const send = vi.fn(async (_requestId: string, _request: EditedRequest, _confirmed: boolean) => sent);
  registerCapability('readRequestToEdit', read);
  registerCapability('sendEditedRequest', send);
  return { read, send };
}

/** The panel's own view of a request, stood in for: it says whose details it draws and at which section. */
const drawRequestDetails: DrawRequestDetails = (requestId, section, onSectionChange) => (
  <div>
    {`details of ${requestId} at ${section}`}
    <button type="button" onClick={() => onSectionChange('response')}>
      Response
    </button>
  </div>
);

/** How Debug mode stands on the tab, with its way drawn as a button that says what keeps the requests. */
function standing(keeping: TabKeeping): TabDebugStanding {
  return { keeping, control: <button type="button">way: {keeping}</button> };
}

function renderTab(
  over: {
    findSentRequest?: (sent: SentRequest) => string | null;
    keeping?: TabKeeping;
    /** The list's requests, as the copy reads them for the request a failed send made. */
    listed?: readonly InspectorRowWithFires[];
  } = {},
) {
  const onDirtyChange = vi.fn();
  const list: ListedRequests | null = over.listed ? { rows: () => over.listed ?? [], subscribe: () => () => {} } : null;
  const drawn = (keeping: TabKeeping | null) => (
    <App>
      <AwarenessIdentityProvider value={identity}>
        <TabDebugStandingContext.Provider value={keeping === null ? null : standing(keeping)}>
          <ListedRequestsContext.Provider value={list}>
            <RequestEditTab
              tab={TAB}
              onDirtyChange={onDirtyChange}
              findSentRequest={over.findSentRequest ?? (() => null)}
              drawRequestDetails={drawRequestDetails}
            />
          </ListedRequestsContext.Provider>
        </TabDebugStandingContext.Provider>
      </AwarenessIdentityProvider>
    </App>
  );
  const view = render(drawn(over.keeping ?? null));
  /** What keeps the tab's requests changes. */
  const keptBy = (keeping: TabKeeping): void => view.rerender(drawn(keeping));
  return { onDirtyChange, keptBy };
}

const sendButton = (): Promise<HTMLElement> => screen.findByTestId('oh-request-edit-send', {}, { timeout: 5000 });
/** The question's own confirming button. */
const yes = (): HTMLButtonElement => document.querySelector('.dt-send-again-ask .ant-btn-primary') as HTMLButtonElement;
/** What the question says. */
const asked = (): string => document.querySelector('.dt-send-again-ask')?.textContent ?? '';
const copyRoot = (): HTMLElement => screen.getByTestId('oh-request-edit');
/** ⌘ or Ctrl with Enter, pressed on a part of the copy; `false` once the copy took the key for itself. */
const chord = (on: Element, held: 'metaKey' | 'ctrlKey' = 'metaKey'): boolean =>
  fireEvent.keyDown(on, { key: 'Enter', [held]: true });
const sendWaits = (): boolean => screen.getByTestId('oh-request-edit-send').classList.contains('ant-btn-loading');
const settled = (): Promise<void> => act(async () => {});

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
  unregisterCapability('readRequestToEdit');
  unregisterCapability('sendEditedRequest');
  unregisterCapability('sendRequestAgain');
  __resetStoreForTests();
});

describe('a request that can be sent again', () => {
  it('opens as the request editor: the address in its bar, and Params, Headers and Body alone', async () => {
    const { read } = hostHands({ ok: true, request: asRead() });
    renderTab();
    await sendButton();
    expect(read).toHaveBeenCalledWith('r1');
    expect(screen.getByTestId('oh-request-edit').textContent).toContain(ADDRESS);
    const tabs = [...document.querySelectorAll('.ant-tabs-tab')].map((tab) => (tab.textContent ?? '').trim());
    expect(tabs.map((label) => label.replace(/\d+$/, '').trim())).toEqual(['Params', 'Headers', 'Body']);
  });

  it('sends a GET as it was read at the press, with no question', async () => {
    const { send } = hostHands({ ok: true, request: asRead() });
    const { onDirtyChange } = renderTab();
    fireEvent.click(await sendButton());
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send).toHaveBeenCalledWith(
      'r1',
      { url: ADDRESS, method: 'GET', headers: [['x-client', 'web']], body: null },
      false,
    );
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
  });

  it('says under the copy, before a send, where the answer will show', async () => {
    hostHands({ ok: true, request: asRead() });
    renderTab({ findSentRequest: () => 'r2' });
    await sendButton();
    expect(screen.getByTestId('oh-request-edit-answer-empty').textContent).toBe(
      'The response shows here once the request is sent.',
    );
    expect(screen.queryByTestId('oh-request-edit-answer')).toBeNull();
  });

  it('draws under the copy the details of the request its send made, once the list holds it', async () => {
    hostHands({ ok: true, request: asRead() }, { ok: true, status: 204, url: ADDRESS });
    renderTab({ findSentRequest: () => 'r2' });
    fireEvent.click(await sendButton());
    const answer = await screen.findByTestId('oh-request-edit-answer');
    expect(answer.textContent).toContain('details of r2 at headers');
    expect(screen.queryByTestId('oh-request-edit-answer-empty')).toBeNull();
  });

  it('draws no request’s details while the list holds none for the send, and says nothing in their place', async () => {
    const { send } = hostHands({ ok: true, request: asRead() });
    renderTab();
    fireEvent.click(await sendButton());
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByTestId('oh-request-edit-answer-empty')).toBeNull());
    expect(screen.queryByTestId('oh-request-edit-answer')).toBeNull();
    expect(screen.queryByTestId('oh-request-edit-cannot')).toBeNull();
  });

  it('keeps the section the person chose from one send to the next', async () => {
    const { send } = hostHands({ ok: true, request: asRead() });
    renderTab({ findSentRequest: () => 'r2' });
    fireEvent.click(await sendButton());
    const first = await screen.findByTestId('oh-request-edit-answer');
    fireEvent.click(screen.getByRole('button', { name: 'Response' }));
    expect(first.textContent).toContain('details of r2 at response');
    fireEvent.click(screen.getByTestId('oh-request-edit-send'));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    const second = await screen.findByTestId('oh-request-edit-answer');
    expect(second.textContent).toContain('details of r2 at response');
  });

  it('asks before one that may change something, and sends it on the yes', async () => {
    const request = asRead({
      method: 'POST',
      headers: [['content-type', 'application/json']],
      body: { content: '{"total":129.5}', encoding: '' },
    });
    const { send } = hostHands({ ok: true, request });
    renderTab();
    fireEvent.click(await sendButton());
    await waitFor(() => expect(yes()).toBeTruthy());
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(yes());
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send).toHaveBeenCalledWith(
      'r1',
      { url: ADDRESS, method: 'POST', headers: [['content-type', 'application/json']], body: request.body },
      true,
    );
  });

  it('says why the host sent nothing', async () => {
    hostHands({ ok: true, request: asRead() }, { ok: false, reason: 'edit-not-sendable' });
    renderTab();
    fireEvent.click(await sendButton());
    const line = await screen.findByTestId('oh-request-edit-cannot');
    expect(line.textContent).toContain('The page cannot send this request as it is written');
    expect(screen.queryByTestId('oh-request-edit-answer')).toBeNull();
  });

  it('draws the details of the request a failed send made, under one line that says how it failed', async () => {
    hostHands({ ok: true, request: asRead() }, { ok: false, reason: 'page-refused', url: ADDRESS });
    const made = makeRow({
      url: ADDRESS,
      requestId: 'r2',
      startedAtMs: Date.now() + 1_000,
      error: { code: 'net::ERR_INTERNET_DISCONNECTED', reason: '' },
    });
    renderTab({ listed: [made] });
    fireEvent.click(await sendButton());

    const half = await screen.findByTestId('oh-request-edit-refused');
    const line = within(half).getByTestId('send-again-refused');
    expect(line.textContent).toBe('The page could not send this request: net::ERR_INTERNET_DISCONNECTED.');
    expect(line.firstElementChild?.getAttribute('class')).toContain('dt-resource-icon--failed');
    expect(line.parentElement?.className).toBe('dt-pending-override');
    expect(half.textContent).toContain('details of r2 at headers');
    expect(screen.queryByTestId('oh-request-edit-cannot')).toBeNull();
    expect(screen.queryByTestId('oh-request-edit-answer')).toBeNull();
  });

  it('says what the page refused in the half’s place, once the wait is over, where the send made no request', async () => {
    hostHands({ ok: true, request: asRead() }, { ok: false, reason: 'page-refused', url: ADDRESS });
    renderTab({ listed: [] });
    fireEvent.click(await sendButton());

    await settled();
    expect(sendWaits()).toBe(true);
    expect(screen.queryByTestId('oh-request-edit-cannot')).toBeNull();

    const said = await screen.findByTestId('oh-request-edit-cannot', {}, { timeout: 3_000 });
    expect(said.textContent).toBe('The page could not send this request.');
    // The button lets go of its wait an effect after the line is drawn.
    await waitFor(() => expect(sendWaits()).toBe(false));
    expect(screen.queryByTestId('oh-request-edit-refused')).toBeNull();
  });

  it('says the general sentence where the host fails at the send', async () => {
    const { send } = hostHands({ ok: true, request: asRead() });
    send.mockRejectedValueOnce(new Error('the background is gone'));
    renderTab();
    fireEvent.click(await sendButton());
    const line = await screen.findByTestId('oh-request-edit-cannot');
    expect(line.textContent).toBe('This request could not be sent again.');
  });

  it('looks for the row under the address the request went to, its references filled in', async () => {
    const went = 'https://api.openheaders.io/v2/orders?state=closed';
    hostHands({ ok: true, request: asRead() }, { ok: true, status: 200, url: went });
    const findSentRequest = vi.fn((_sent: SentRequest): string | null => null);
    renderTab({ findSentRequest });
    fireEvent.click(await sendButton());
    await waitFor(() =>
      expect(findSentRequest).toHaveBeenLastCalledWith(expect.objectContaining({ method: 'GET', url: went })),
    );
  });

  it('says in the Send’s own line, under the copy, why its references kept it from being sent', async () => {
    const message = 'Request has unresolved variables. {{vault.opToken}}: Authorize the secret manager.';
    hostHands({ ok: true, request: asRead() }, { ok: false, reason: 'references-refused', message });
    renderTab();
    fireEvent.click(await sendButton());
    const line = await screen.findByTestId('oh-request-edit-cannot');
    expect(line.textContent).toBe(message);
    expect(screen.queryByTestId('oh-request-edit-answer')).toBeNull();
  });

  it('marks the tab that holds a reference nothing answers, and no tab of a copy that holds none', async () => {
    hostHands({ ok: true, request: asRead({ headers: [['x-client', '{{nope}}']] }) });
    renderTab();
    await sendButton();
    const marked = screen.getByTestId('oh-section-unresolved').closest('.ant-tabs-tab');
    expect(marked?.textContent).toContain('Headers');
    cleanup();

    hostHands({ ok: true, request: asRead() });
    renderTab();
    await sendButton();
    expect(screen.queryByTestId('oh-section-unresolved')).toBeNull();
  });

  it('lists no header a sender adds by itself, and offers no form-data', async () => {
    const request = asRead({ method: 'POST', body: { content: 'a', encoding: '' } });
    hostHands({ ok: true, request });
    renderTab();
    await sendButton();
    fireEvent.click(screen.getByRole('tab', { name: /Headers/ }));
    expect(screen.queryByText(/hidden/)).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: /Body/ }));
    const modes = [...document.querySelectorAll<HTMLInputElement>('.ant-radio-input')].map((mode) => mode.value);
    expect(modes).toEqual(['none', 'form-urlencoded', 'raw', 'graphql']);
  });

  it('sends a body typed over: the copy is marked until what was typed is sent', async () => {
    const request = asRead({
      method: 'PUT',
      headers: [['content-type', 'text/plain']],
      body: { content: 'John Doe', encoding: '' },
    });
    const { send } = hostHands({ ok: true, request });
    const { onDirtyChange } = renderTab();
    await sendButton();
    fireEvent.click(screen.getByRole('tab', { name: /Body/ }));
    fireEvent.change(screen.getByTestId('code-editor'), { target: { value: 'Jane Doe' } });
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true));
    fireEvent.click(screen.getByTestId('oh-request-edit-send'));
    await waitFor(() => expect(yes()).toBeTruthy());
    fireEvent.click(yes());
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0]?.[1].body).toEqual({ content: 'Jane Doe', encoding: '' });
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));
  });

  it('shows none of a body that is not text, says so, and sends it as it was read', async () => {
    const body = { content: 'AAEC/w==', encoding: 'base64' } as const;
    const { send } = hostHands({ ok: true, request: asRead({ method: 'POST', body }) });
    renderTab();
    await sendButton();
    fireEvent.click(screen.getByRole('tab', { name: /Body/ }));
    expect(screen.getByTestId('oh-request-edit-body-bytes').textContent).toBe(
      'The body of this request is not text, so it is sent as it was.',
    );
    expect(document.querySelector('.ant-radio-wrapper')).toBeNull();
    fireEvent.click(screen.getByTestId('oh-request-edit-send'));
    await waitFor(() => expect(yes()).toBeTruthy());
    fireEvent.click(yes());
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0]?.[1].body).toEqual(body);
  });
});

describe('the copy’s Send', () => {
  const posted = (): SendAgainRequest =>
    asRead({ method: 'POST', headers: [['content-type', 'application/json']], body: { content: '{}', encoding: '' } });

  it('sends a HEAD at the press, with no question', async () => {
    const { send } = hostHands({ ok: true, request: asRead({ method: 'HEAD' }) });
    renderTab();
    fireEvent.click(await sendButton());
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0]?.[2]).toBe(false);
    expect(yes()).toBeNull();
  });

  it('reads a method written small as the method it is: the question names it, and the row is looked for under it, from the press on', async () => {
    const before = Date.now();
    hostHands({ ok: true, request: { ...posted(), method: 'patch' } });
    const findSentRequest = vi.fn((_sent: SentRequest): string | null => null);
    renderTab({ findSentRequest });
    fireEvent.click(await sendButton());
    await waitFor(() => expect(yes()).toBeTruthy());
    expect(asked()).toContain('The page makes this PATCH request again.');
    fireEvent.click(yes());
    await waitFor(() => expect(findSentRequest).toHaveBeenCalled());
    const sent = findSentRequest.mock.lastCall?.[0];
    expect(sent?.method).toBe('PATCH');
    expect(sent?.sinceMs).toBeGreaterThanOrEqual(before);
    expect(sent?.sinceMs).toBeLessThanOrEqual(Date.now());
  });

  it('with the asking stopped by its tick, sends one that may change something at the press, on the standing yes', async () => {
    // The tick is kept on a host that sends again, as the one that hands a request over for an edit is.
    registerCapability('sendRequestAgain', async (): Promise<SendAgainAnswer> => ({ ok: true, status: 200 }));
    set('devpanelNetwork.askBeforeSendAgain', false);
    const { send } = hostHands({ ok: true, request: posted() });
    renderTab();
    fireEvent.click(await sendButton());
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0]?.[2]).toBe(true);
    expect(yes()).toBeNull();
  });

  it('sends on ⌘ or Ctrl with Enter from any part of the copy, and that part never hears the key', async () => {
    const { send } = hostHands({ ok: true, request: asRead() });
    renderTab();
    await sendButton();
    const part = screen.getByRole('tab', { name: /Headers/ });
    const heard = vi.fn();
    part.addEventListener('keydown', heard);

    expect(chord(part)).toBe(false);
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(sendWaits()).toBe(false));
    expect(chord(part, 'ctrlKey')).toBe(false);
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(heard).not.toHaveBeenCalled();
  });

  it('sends nothing on Enter alone, nor on ⌘ or Ctrl with another key', async () => {
    const { send } = hostHands({ ok: true, request: asRead() });
    renderTab();
    await sendButton();
    const part = screen.getByRole('tab', { name: /Headers/ });
    fireEvent.keyDown(part, { key: 'Enter' });
    fireEvent.keyDown(part, { key: 'k', metaKey: true });
    fireEvent.keyDown(part, { key: 'k', ctrlKey: true });
    await settled();
    expect(send).not.toHaveBeenCalled();
  });

  it('asks on the chord before one that may change something, and sends it on the yes', async () => {
    const { send } = hostHands({ ok: true, request: posted() });
    renderTab();
    await sendButton();
    chord(copyRoot());
    await waitFor(() => expect(yes()).toBeTruthy());
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(yes());
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0]?.[2]).toBe(true);
  });

  it('sends on Enter in the address field', async () => {
    const { send } = hostHands({ ok: true, request: asRead() });
    renderTab();
    await sendButton();
    const address = copyRoot().querySelector<HTMLElement>('[role="combobox"][contenteditable="true"]');
    if (address === null) throw new Error('the copy draws no address field');
    fireEvent.keyDown(address, { key: 'Enter' });
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  });

  it('while a send is on its way the Send waits, another press sends nothing more, and nothing stands where the answer shows', async () => {
    const { send } = hostHands({ ok: true, request: asRead() });
    let answer: (sent: SendEditedAnswer) => void = () => {};
    send.mockImplementationOnce(
      () =>
        new Promise<SendEditedAnswer>((resolve) => {
          answer = resolve;
        }),
    );
    renderTab({ findSentRequest: () => 'r2' });
    fireEvent.click(await sendButton());
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(sendWaits()).toBe(true);
    expect(screen.queryByTestId('oh-request-edit-answer-empty')).toBeNull();
    expect(screen.queryByTestId('oh-request-edit-answer')).toBeNull();

    chord(copyRoot());
    fireEvent.click(screen.getByTestId('oh-request-edit-send'));
    await settled();
    expect(send).toHaveBeenCalledTimes(1);

    await act(async () => answer({ ok: true, status: 200, url: ADDRESS }));
    expect((await screen.findByTestId('oh-request-edit-answer')).textContent).toContain('details of r2');
    await waitFor(() => expect(sendWaits()).toBe(false));
  });
});

describe('a request that cannot be sent again', () => {
  it('is not opened: the tab says why, and offers no Send', async () => {
    hostHands({ ok: false, reason: 'in-flight' });
    renderTab();
    const says = await screen.findByTestId('oh-request-edit-cannot-open');
    expect(says.textContent).toBe('This request has not ended yet.');
    expect(screen.queryByTestId('oh-request-edit-send')).toBeNull();
  });

  it('says the same on a host that hands no request over', async () => {
    renderTab();
    const says = await screen.findByTestId('oh-request-edit-cannot-open');
    expect(says.textContent).toBe('This request could not be sent again.');
  });

  it('says the same where the host fails as it hands the request over', async () => {
    const fails = vi.fn((): Promise<RequestToEditAnswer> => Promise.reject(new Error('the background is gone')));
    registerCapability('readRequestToEdit', fails);
    renderTab();
    const says = await screen.findByTestId('oh-request-edit-cannot-open');
    expect(says.textContent).toBe('This request could not be sent again.');
  });
});

describe('what keeps the tab’s requests, and the copy', () => {
  const MADE_UNDER_DEBUG_MODE = 'This request was made with Debug mode on: turn it on to send it again.';

  it('keeps a copy once read: it is not read again when what keeps the requests changes', async () => {
    const { read } = hostHands({ ok: true, request: asRead() });
    const { keptBy } = renderTab({ keeping: 'nothing' });
    await sendButton();
    keptBy('debug-mode');
    await settled();
    expect(read).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('oh-request-edit-send')).toBeTruthy();
  });

  it('reads a request that could not be opened again when what keeps the requests changes, and opens it once it can be sent', async () => {
    const read = vi
      .fn<(requestId: string) => Promise<RequestToEditAnswer>>()
      .mockResolvedValueOnce({ ok: false, reason: 'debugger-off' })
      .mockResolvedValue({ ok: true, request: asRead() });
    registerCapability('readRequestToEdit', read);
    const { keptBy } = renderTab({ keeping: 'nothing' });
    await screen.findByTestId('oh-request-edit-cannot-open');
    keptBy('debug-mode');
    await sendButton();
    expect(read).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('oh-request-edit-cannot-open')).toBeNull();
  });

  it('takes no answer of a read that a newer one came after', async () => {
    let late: (answer: RequestToEditAnswer) => void = () => {};
    const read = vi
      .fn<(requestId: string) => Promise<RequestToEditAnswer>>()
      .mockImplementationOnce(
        () =>
          new Promise<RequestToEditAnswer>((resolve) => {
            late = resolve;
          }),
      )
      .mockResolvedValue({ ok: true, request: asRead() });
    registerCapability('readRequestToEdit', read);
    const { keptBy } = renderTab({ keeping: 'nothing' });
    await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    keptBy('debug-mode');
    await sendButton();
    await act(async () => late({ ok: false, reason: 'in-flight' }));
    expect(screen.queryByTestId('oh-request-edit-cannot-open')).toBeNull();
    expect(screen.getByTestId('oh-request-edit-send')).toBeTruthy();
  });

  it('says why a request cannot be opened with the way to Debug mode, where Debug mode is the way', async () => {
    hostHands({ ok: false, reason: 'debugger-off' });
    renderTab({ keeping: 'nothing' });
    const says = await screen.findByTestId('oh-request-edit-cannot-open');
    expect(says.textContent).toContain(MADE_UNDER_DEBUG_MODE);
    expect(within(says).getByRole('button', { name: 'way: nothing' })).toBeTruthy();
  });

  it('says why a send was refused with the way to Debug mode, where Debug mode is the way', async () => {
    hostHands({ ok: true, request: asRead() }, { ok: false, reason: 'debugger-off' });
    renderTab({ keeping: 'nothing' });
    fireEvent.click(await sendButton());
    const says = await screen.findByTestId('oh-request-edit-cannot');
    expect(says.textContent).toContain(MADE_UNDER_DEBUG_MODE);
    expect(within(says).getByRole('button', { name: 'way: nothing' })).toBeTruthy();
  });
});

describe('a host that hands a request over for an edit', () => {
  it('is one that both reads the request to edit and sends the edited one', () => {
    expect(hostEditsAndSends()).toBe(false);
    hostHands({ ok: true, request: asRead() });
    expect(hostEditsAndSends()).toBe(true);
    unregisterCapability('sendEditedRequest');
    expect(hostEditsAndSends()).toBe(false);
    hostHands({ ok: true, request: asRead() });
    unregisterCapability('readRequestToEdit');
    expect(hostEditsAndSends()).toBe(false);
  });
});

describe('closing a copy', () => {
  function Closer({ groups }: { groups: UseInspectorEditorGroupsApi }) {
    const saves = useRef<TabSaveRefMap>(new Map());
    const guard = useTabCloseGuard(groups, saves);
    return (
      <button type="button" onClick={() => guard.closeTab(TAB.id)}>
        close
      </button>
    );
  }

  function renderCloser(dirty: boolean) {
    const closeTab = vi.fn();
    const groups = { allTabs: [{ ...TAB, dirty }], closeTab } as unknown as UseInspectorEditorGroupsApi;
    render(
      <App>
        <Closer groups={groups} />
      </App>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    return closeTab;
  }

  it('closes one with nothing left to send at once', () => {
    expect(renderCloser(false)).toHaveBeenCalledWith(TAB.id);
  });

  it('asks before one that holds changes not sent, in words of its own, and offers no save', async () => {
    const closeTab = renderCloser(true);
    expect((await screen.findAllByText('Close this copy?')).length).toBeGreaterThan(0);
    expect(document.body.textContent).toContain('has changes that were not sent. Closing it drops them.');
    expect(screen.queryByRole('button', { name: 'Don’t save' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(closeTab).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Close tab' }));
    await waitFor(() => expect(closeTab).toHaveBeenCalledWith(TAB.id));
  });
});
