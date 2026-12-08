/**
 * The DevTools panel's identity names the tab it inspects by that tab's
 * title. A panel page in a window of its own can be pointed at another
 * tab: the name follows it, and the tab it left is heard no more.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INSPECTED_TAB_PARAM, moveInspectedTabId } from '@/host/inspected-tab-id';
import { resolveDevPanelIdentity } from '@/host/surface-identity-resolvers';
import { chrome as chromeMock } from '../../__mocks__/chrome';

type UpdatedListener = (tabId: number, changeInfo: { title?: string; url?: string; status?: string }) => void;

const titles = new Map<number, string>();
const updatedListeners = new Set<UpdatedListener>();

function retitle(tabId: number, title: string): void {
  titles.set(tabId, title);
  for (const listener of [...updatedListeners]) listener(tabId, { title });
}

function setPanelSearch(search: string): void {
  window.history.replaceState(null, '', `/panel.html${search}`);
}

describe('resolveDevPanelIdentity', () => {
  beforeEach(() => {
    titles.clear();
    updatedListeners.clear();
    titles.set(12, 'Orders — openheaders.io');
    titles.set(34, 'Billing — openheaders.io');
    vi.stubGlobal('chrome', {
      ...chromeMock,
      runtime: { ...chromeMock.runtime, lastError: undefined },
      tabs: {
        get: (tabId: number, callback: (tab: chrome.tabs.Tab | undefined) => void): void => {
          const title = titles.get(tabId);
          callback(title === undefined ? undefined : ({ id: tabId, title } as chrome.tabs.Tab));
        },
        onUpdated: {
          addListener: (listener: UpdatedListener): void => void updatedListeners.add(listener),
          removeListener: (listener: UpdatedListener): void => void updatedListeners.delete(listener),
        },
      },
    });
    setPanelSearch(`?${INSPECTED_TAB_PARAM}=12`);
  });

  afterEach(() => {
    vi.stubGlobal('chrome', chromeMock);
    setPanelSearch('');
  });

  it('names the inspected tab by its title', () => {
    const identity = resolveDevPanelIdentity();
    expect(identity.current().labelContext).toBe('Orders — openheaders.io');
    identity.dispose();
  });

  it('follows the inspected tab changing its title', () => {
    const identity = resolveDevPanelIdentity();
    retitle(12, 'Order 7 — openheaders.io');
    expect(identity.current().labelContext).toBe('Order 7 — openheaders.io');
    identity.dispose();
  });

  it('takes the name of the tab the panel is pointed at', () => {
    const identity = resolveDevPanelIdentity();
    moveInspectedTabId(34);
    expect(identity.current().labelContext).toBe('Billing — openheaders.io');
    identity.dispose();
  });

  it('hears the new tab, and the one it left no more', () => {
    const identity = resolveDevPanelIdentity();
    moveInspectedTabId(34);

    retitle(12, 'Order 7 — openheaders.io');
    expect(identity.current().labelContext).toBe('Billing — openheaders.io');
    retitle(34, 'Invoice 3 — openheaders.io');
    expect(identity.current().labelContext).toBe('Invoice 3 — openheaders.io');
    expect(updatedListeners.size).toBe(1);
    identity.dispose();
  });

  it('hears nothing once disposed, a move included', () => {
    const identity = resolveDevPanelIdentity();
    identity.dispose();
    expect(updatedListeners.size).toBe(0);

    moveInspectedTabId(34);
    expect(updatedListeners.size).toBe(0);
    expect(identity.current().labelContext).toBe('Orders — openheaders.io');
  });
});
