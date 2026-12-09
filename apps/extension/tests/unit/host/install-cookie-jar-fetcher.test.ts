/**
 * The panel's cookie jar reads name the tab it inspects. Pointed at
 * another tab, what was read for the first no longer stands: the next
 * read asks again, for the new tab.
 */

import { getJarCookiesForUrl } from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INSPECTED_TAB_PARAM, moveInspectedTabId } from '@/host/inspected-tab-id';

const { call } = vi.hoisted(() => ({
  call: vi.fn((_method: string, _args: { url: string; tabId?: number }) => Promise.resolve({ cookies: [] })),
}));
vi.mock('@utils/bridge', () => ({ call }));
vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import '@/host/install-cookie-jar-fetcher';

const URL_A = 'https://openheaders.io/orders';

function setPanelSearch(search: string): void {
  window.history.replaceState(null, '', `/panel.html${search}`);
}

describe('the cookie jar of a panel pointed at another tab', () => {
  beforeEach(() => {
    call.mockClear();
    setPanelSearch(`?${INSPECTED_TAB_PARAM}=12`);
  });

  afterEach(() => {
    setPanelSearch('');
  });

  it('reads again for the new tab', async () => {
    expect(getJarCookiesForUrl(URL_A)).toBeNull();
    await vi.waitFor(() => expect(getJarCookiesForUrl(URL_A)).toEqual([]));
    expect(call.mock.calls).toEqual([['fetchCookieJarForUrl', { url: URL_A, tabId: 12 }]]);

    // Held: a second look asks nothing.
    getJarCookiesForUrl(URL_A);
    expect(call).toHaveBeenCalledTimes(1);

    moveInspectedTabId(34);
    expect(getJarCookiesForUrl(URL_A)).toBeNull();
    await vi.waitFor(() => expect(getJarCookiesForUrl(URL_A)).toEqual([]));
    expect(call.mock.calls[1]).toEqual(['fetchCookieJarForUrl', { url: URL_A, tabId: 34 }]);
    expect(call).toHaveBeenCalledTimes(2);
  });
});
