/**
 * Sender-context gate on the SW message router: a message from outside
 * the extension origin (a tab realm) may only use the tab-originated
 * allowlist; every other RPC type is dropped before dispatch.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleGeneralMessage } from '@/background/modules/message-handler';
import { __resetCdpTabControlsForTests, registerCdpTabControls } from '@/background/modules/tabs/cdp-tab-controls';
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
