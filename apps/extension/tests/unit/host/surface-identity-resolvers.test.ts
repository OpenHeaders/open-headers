/**
 * The DevTools panel's identity names the tab it inspects by that tab's
 * title. A panel page in a window of its own can be pointed at another
 * tab: the name follows it, and the tab it left is heard no more. The
 * place other surfaces jump to follows it too.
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

const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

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

  it('names the inspected tab as the place to jump to, and says nothing of that first take', async () => {
    const identity = resolveDevPanelIdentity();
    const heard = vi.fn();
    identity.onNavigationChange(heard);
    await settled();

    expect(identity.current().navigation).toEqual({ kind: 'devtools-inspected-tab', inspectedTabId: 12 });
    expect(heard).not.toHaveBeenCalled();
    identity.dispose();
  });

  it('takes the place to jump to again on the tab the panel is pointed at, and says so', async () => {
    const identity = resolveDevPanelIdentity();
    await settled();
    const heard = vi.fn(() => identity.current().navigation);
    const left = vi.fn();
    identity.onNavigationChange(heard);
    identity.onNavigationChange(left)();

    moveInspectedTabId(34);
    await settled();
    expect(identity.current().navigation).toEqual({ kind: 'devtools-inspected-tab', inspectedTabId: 34 });
    // The listener already reads the new place when it hears.
    expect(heard).toHaveBeenCalledTimes(1);
    expect(heard).toHaveReturnedWith({ kind: 'devtools-inspected-tab', inspectedTabId: 34 });
    expect(left).not.toHaveBeenCalled();
    identity.dispose();
  });

  it('says nothing of a move still on its way when it is disposed', async () => {
    const identity = resolveDevPanelIdentity();
    await settled();
    const heard = vi.fn();
    identity.onNavigationChange(heard);

    moveInspectedTabId(34);
    identity.dispose();
    await settled();
    expect(heard).not.toHaveBeenCalled();
  });

  it('ends on the last tab of two moves in a row', async () => {
    const identity = resolveDevPanelIdentity();
    await settled();

    moveInspectedTabId(34);
    moveInspectedTabId(12);
    await settled();
    expect(identity.current().navigation).toEqual({ kind: 'devtools-inspected-tab', inspectedTabId: 12 });
    identity.dispose();
  });

  it('keeps the place to jump to once disposed, a move included', async () => {
    const identity = resolveDevPanelIdentity();
    await settled();
    const heard = vi.fn();
    identity.onNavigationChange(heard);
    identity.dispose();

    moveInspectedTabId(34);
    await settled();
    expect(identity.current().navigation).toEqual({ kind: 'devtools-inspected-tab', inspectedTabId: 12 });
    expect(heard).not.toHaveBeenCalled();
  });
});
