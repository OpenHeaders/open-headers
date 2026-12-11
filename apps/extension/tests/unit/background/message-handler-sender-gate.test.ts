/**
 * Sender-context gate on the SW message router: a message from outside
 * the extension origin (a tab realm) may only use the tab-originated
 * allowlist; every other RPC type is dropped before dispatch. An ask whose
 * taker must know who asks is handed the tab the message came from.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveBackgroundReady } from '@/background/bootstrap/background-ready';
import { handleGeneralMessage } from '@/background/modules/message-handler';
import { __resetEditAndSendForTests, registerEditAndSend } from '@/background/modules/net/edit-and-send';
import { __resetSendAgainForTests, registerSendAgain } from '@/background/modules/net/send-again';
import { __resetReadSentBodyForTests, registerReadSentBody } from '@/background/modules/net/sent-body';
import { __resetStreamSendForTests, registerStreamSend } from '@/background/modules/net/stream-send';
import { __resetCdpTabControlsForTests, registerCdpTabControls } from '@/background/modules/tabs/cdp-tab-controls';
import {
  __resetInspectorWindowOpenForTests,
  registerInspectorWindowFollow,
  registerInspectorWindowUnsaved,
} from '@/background/modules/tabs/inspector-window-open';
import type { EditAndSend } from '@/background/send-again/edit-and-send';
import type { SendAgain } from '@/background/send-again/send-again';
import type { ReadSentBody } from '@/background/sent-body/read-sent-body';
import type { StreamSend } from '@/background/stream-send/stream-send';
import type { MessageHandlerContext } from '@/types/browser';

const ctx = {
  isWebSocketConnected: vi.fn(() => false),
  sendViaWebSocket: vi.fn(),
  scheduleUpdate: vi.fn(),
  revalidateTrackedRequests: vi.fn(),
  updateBadgeCallback: vi.fn(),
} as unknown as MessageHandlerContext;

function tabSender(url = 'https://openheaders.io/app'): chrome.runtime.MessageSender {
  return { url, tab: { id: 7 } as chrome.tabs.Tab };
}

function extensionSender(path = 'popup.html'): chrome.runtime.MessageSender {
  return { url: `chrome-extension://test-id/${path}` };
}

describe('handleGeneralMessage sender gate', () => {
  afterEach(() => {
    __resetCdpTabControlsForTests();
    __resetInspectorWindowOpenForTests();
    __resetSendAgainForTests();
    __resetEditAndSendForTests();
    __resetReadSentBodyForTests();
    __resetStreamSendForTests();
  });

  it('drops a non-allowlisted RPC from a tab realm without dispatching', () => {
    const respond = vi.fn();
    const result = handleGeneralMessage({ type: 'consoleEval', code: '1+1' }, tabSender(), respond, ctx);
    expect(result).toBe(false);
    expect(respond).not.toHaveBeenCalled();
  });

  it('drops a Debug mode Resume from a tab realm: only an extension page takes a Cancel back', () => {
    const respond = vi.fn();
    const resume = vi.fn();
    registerCdpTabControls({ pin: vi.fn(), unpin: vi.fn(), resume });

    const result = handleGeneralMessage({ type: 'resumeCdpTab', tabId: 7 }, tabSender(), respond, ctx);
    expect(result).toBe(false);
    expect(respond).not.toHaveBeenCalled();
    expect(resume).not.toHaveBeenCalled();

    handleGeneralMessage({ type: 'resumeCdpTab', tabId: 7 }, extensionSender('panel.html'), respond, ctx);
    expect(respond).toHaveBeenCalledWith({ success: true });
    expect(resume).toHaveBeenCalledWith(7);
  });

  it('takes the Inspect window’s following with the tab the message came from, never a tab it names', async () => {
    const respond = vi.fn();
    const follow = vi.fn(async () => true);
    registerInspectorWindowFollow(follow);
    resolveBackgroundReady();

    handleGeneralMessage(
      { type: 'setInspectorWindowFollow', follow: true, tabId: 1100, askingTabId: 1100 },
      { url: 'chrome-extension://test-id/panel.html?ohInspectTabId=5', tab: { id: 42 } as chrome.tabs.Tab },
      respond,
      ctx,
    );
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ ok: true }));
    expect(follow).toHaveBeenCalledTimes(1);
    expect(follow).toHaveBeenCalledWith(42, true);
  });

  it('hands on a sender with no tab as no tab, and answers what the window answers', async () => {
    const respond = vi.fn();
    const follow = vi.fn(async () => false);
    registerInspectorWindowFollow(follow);
    resolveBackgroundReady();

    handleGeneralMessage({ type: 'setInspectorWindowFollow', follow: true }, extensionSender(), respond, ctx);
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ ok: false }));
    expect(follow).toHaveBeenCalledWith(undefined, true);
  });

  it('reads anything but a plain yes as following off', async () => {
    const respond = vi.fn();
    const follow = vi.fn(async () => true);
    registerInspectorWindowFollow(follow);
    resolveBackgroundReady();

    handleGeneralMessage(
      { type: 'setInspectorWindowFollow', follow: 'true' },
      { url: 'chrome-extension://test-id/panel.html', tab: { id: 42 } as chrome.tabs.Tab },
      respond,
      ctx,
    );
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ ok: true }));
    expect(follow).toHaveBeenCalledWith(42, false);
  });

  it('drops the Inspect window’s following from a tab realm', () => {
    const respond = vi.fn();
    const follow = vi.fn(async () => true);
    registerInspectorWindowFollow(follow);
    resolveBackgroundReady();

    const result = handleGeneralMessage({ type: 'setInspectorWindowFollow', follow: true }, tabSender(), respond, ctx);
    expect(result).toBe(false);
    expect(respond).not.toHaveBeenCalled();
    expect(follow).not.toHaveBeenCalled();
  });

  it('takes the window’s word of an unsaved edit with the tab the message came from, never one it names', async () => {
    const respond = vi.fn();
    const unsaved = vi.fn(async () => true);
    registerInspectorWindowUnsaved(unsaved);
    resolveBackgroundReady();

    handleGeneralMessage(
      { type: 'setInspectorWindowUnsaved', unsaved: true, tabId: 1100, askingTabId: 1100 },
      { url: 'chrome-extension://test-id/panel.html?ohInspectTabId=5', tab: { id: 42 } as chrome.tabs.Tab },
      respond,
      ctx,
    );
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ ok: true }));
    expect(unsaved).toHaveBeenCalledTimes(1);
    expect(unsaved).toHaveBeenCalledWith(42, true);
  });

  it('reads anything but a plain yes as no unsaved edit', async () => {
    const respond = vi.fn();
    const unsaved = vi.fn(async () => true);
    registerInspectorWindowUnsaved(unsaved);
    resolveBackgroundReady();

    handleGeneralMessage(
      { type: 'setInspectorWindowUnsaved', unsaved: 'true' },
      { url: 'chrome-extension://test-id/panel.html', tab: { id: 42 } as chrome.tabs.Tab },
      respond,
      ctx,
    );
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ ok: true }));
    expect(unsaved).toHaveBeenCalledWith(42, false);
  });

  it('drops the Inspect window’s word of an unsaved edit from a tab realm', () => {
    const respond = vi.fn();
    const unsaved = vi.fn(async () => true);
    registerInspectorWindowUnsaved(unsaved);
    resolveBackgroundReady();

    const result = handleGeneralMessage(
      { type: 'setInspectorWindowUnsaved', unsaved: true },
      tabSender(),
      respond,
      ctx,
    );
    expect(result).toBe(false);
    expect(respond).not.toHaveBeenCalled();
    expect(unsaved).not.toHaveBeenCalled();
  });

  it('drops an ask to send a request again from a tab realm: only an extension page has a page make a request', async () => {
    const respond = vi.fn();
    const sender = vi.fn<SendAgain>(async () => ({ ok: true, status: 200 }));
    registerSendAgain(sender);
    resolveBackgroundReady();

    const ask = { type: 'sendRequestAgain', tabId: 7, requestId: 'r1', confirmed: true };
    const result = handleGeneralMessage(ask, tabSender(), respond, ctx);
    expect(result).toBe(false);
    expect(respond).not.toHaveBeenCalled();
    expect(sender).not.toHaveBeenCalled();

    handleGeneralMessage(ask, extensionSender('panel.html'), respond, ctx);
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ ok: true, status: 200 }));
    expect(sender).toHaveBeenCalledExactlyOnceWith(7, 'r1', true);
  });

  it('drops an ask for a request’s sent body from a tab realm: only an extension page reads one', async () => {
    const respond = vi.fn();
    const held = { ok: true, body: { content: 'hello', encoding: '' } } as const;
    const reader = vi.fn<ReadSentBody>(async () => held);
    registerReadSentBody(reader);
    resolveBackgroundReady();

    const ask = { type: 'readSentBody', tabId: 7, requestId: 'r1' };
    const result = handleGeneralMessage(ask, tabSender(), respond, ctx);
    expect(result).toBe(false);
    expect(respond).not.toHaveBeenCalled();
    expect(reader).not.toHaveBeenCalled();

    handleGeneralMessage(ask, extensionSender('panel.html'), respond, ctx);
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith(held));
    expect(reader).toHaveBeenCalledExactlyOnceWith(7, 'r1');
  });

  it('drops the asks of a request changed by hand from a tab realm: only an extension page makes them', async () => {
    const first = { url: 'https://openheaders.io/api/orders', method: 'GET', headers: [], body: null } as const;
    const read = vi.fn<EditAndSend['read']>(async () => ({
      ok: true,
      request: { ...first, credentials: 'same-origin' },
    }));
    const send = vi.fn<EditAndSend['send']>(async () => ({ ok: true, status: 200, url: first.url }));
    registerEditAndSend({ read, send });
    resolveBackgroundReady();

    const asks = [
      { type: 'readRequestToEdit', tabId: 7, requestId: 'r1' },
      { type: 'sendEditedRequest', tabId: 7, requestId: 'r1', request: first, confirmed: true },
    ];
    for (const ask of asks) {
      const respond = vi.fn();
      expect(handleGeneralMessage(ask, tabSender(), respond, ctx)).toBe(false);
      expect(respond).not.toHaveBeenCalled();
    }
    expect(read).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();

    const respond = vi.fn();
    for (const ask of asks) handleGeneralMessage(ask, extensionSender('panel.html'), respond, ctx);
    await vi.waitFor(() => expect(respond).toHaveBeenCalledTimes(2));
    expect(read).toHaveBeenCalledExactlyOnceWith(7, 'r1');
    expect(send).toHaveBeenCalledExactlyOnceWith(7, 'r1', first, true);
  });

  it('drops an ask to pass a message on a socket from a tab realm: only an extension page writes one', async () => {
    const respond = vi.fn();
    const sender = vi.fn<StreamSend>(async () => ({ ok: true }));
    registerStreamSend(sender);
    resolveBackgroundReady();

    const message = { to: 'server', text: '{"type":"say","by":"John Doe"}' } as const;
    const ask = { type: 'sendStreamMessage', tabId: 7, requestId: 'page::41.2', message, confirmed: true };
    const result = handleGeneralMessage(ask, tabSender(), respond, ctx);
    expect(result).toBe(false);
    expect(respond).not.toHaveBeenCalled();
    expect(sender).not.toHaveBeenCalled();

    handleGeneralMessage(ask, extensionSender('panel.html'), respond, ctx);
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ ok: true }));
    expect(sender).toHaveBeenCalledExactlyOnceWith(7, 'page::41.2', message, true);
  });

  it('drops a non-allowlisted RPC when the sender has no url at all', () => {
    const respond = vi.fn();
    const result = handleGeneralMessage(
      { type: 'consoleEval', code: '1+1' },
      { tab: { id: 7 } } as never,
      respond,
      ctx,
    );
    expect(result).toBe(false);
    expect(respond).not.toHaveBeenCalled();
  });

  it('lets a tab realm reach the tab-originated allowlist', async () => {
    const respond = vi.fn();
    // The tab path answers asynchronously (assign-on-demand tracking).
    handleGeneralMessage({ type: 'getWorkspaceTabOrdinal' }, tabSender(), respond, ctx);
    await vi.waitFor(() => {
      expect(respond).toHaveBeenCalledWith(expect.objectContaining({ count: expect.any(Number) }));
    });
  });

  it('lets extension-origin senders through untouched', () => {
    const respond = vi.fn();
    handleGeneralMessage({ type: 'getWorkspaceTabOrdinal' }, extensionSender(), respond, ctx);
    expect(respond).toHaveBeenCalledWith(expect.objectContaining({ ordinal: null }));
  });
});
