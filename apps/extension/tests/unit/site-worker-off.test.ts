/**
 * Site worker off — the person's word for one site: leave its service worker
 * alone. Which sites that is, kept for good, and who hears when it changes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { broadcastSpy } = vi.hoisted(() => ({ broadcastSpy: vi.fn() }));
vi.mock('@utils/bridge', () => ({ broadcast: broadcastSpy }));

import {
  __resetSiteWorkerOffForTests,
  isSiteWorkerOff,
  isSiteWorkerOffForTab,
  onSiteWorkerOffChanged,
  setSiteWorkerOffForTab,
  siteOf,
} from '@/background/modules/net/site-worker-off';

const TAB = 7;
const SITE = 'https://app.openheaders.io';
const KEY = 'siteWorkerOff.sites';

let disk: Record<string, unknown>;
let openTabs: Array<Partial<chrome.tabs.Tab>>;

const told = (): number[] => broadcastSpy.mock.calls.map(([, { tabId }]) => tabId);

beforeEach(() => {
  __resetSiteWorkerOffForTests();
  broadcastSpy.mockClear();
  disk = {};
  openTabs = [
    { id: TAB, url: `${SITE}/dashboard` },
    { id: 8, url: `${SITE}/settings` },
    { id: 9, url: 'https://docs.openheaders.io/' },
    { id: 11, url: 'chrome://extensions/' },
  ];
  vi.mocked(chrome.storage.local.get).mockImplementation((async (key: string) => ({ [key]: disk[key] })) as never);
  vi.mocked(chrome.storage.local.set).mockImplementation(
    (async (items: object) => void Object.assign(disk, structuredClone(items))) as never,
  );
  vi.mocked(chrome.tabs.get).mockImplementation((async (tabId: number) => {
    const tab = openTabs.find(({ id }) => id === tabId);
    if (!tab) throw new Error(`No tab with id: ${tabId}`);
    return tab;
  }) as never);
  vi.mocked(chrome.tabs.query).mockImplementation((async () => openTabs) as never);
});

describe('a site', () => {
  it('is the origin of a page a worker can keep copies for, and nothing else', () => {
    expect(siteOf(`${SITE}/api/profile?page=2`)).toBe(SITE);
    expect(siteOf('http://127.0.0.1:3000/src/sw/')).toBe('http://127.0.0.1:3000');
    expect([siteOf('chrome://extensions/'), siteOf('not an address'), siteOf(undefined)]).toEqual([null, null, null]);
  });
});

describe('the person’s word for a site', () => {
  it('is off for no site until it is said', async () => {
    expect(await isSiteWorkerOff(SITE)).toBe(false);
    expect(await isSiteWorkerOffForTab(TAB)).toBe(false);
    expect(await isSiteWorkerOff(null)).toBe(false);
  });

  it('said on a tab is for that tab’s site: every tab of it, and no other site', async () => {
    expect(await setSiteWorkerOffForTab(TAB, true)).toBe(true);
    expect(await isSiteWorkerOffForTab(8)).toBe(true);
    expect(await isSiteWorkerOffForTab(9)).toBe(false);
    expect(Object.keys(disk[KEY] as object)).toEqual([SITE]);
  });

  it('is heard with the site’s open tabs, and then those tabs are told', async () => {
    const heard: unknown[] = [];
    onSiteWorkerOffChanged((site, off, tabIds) => heard.push([site, off, tabIds, told().length]));
    await setSiteWorkerOffForTab(TAB, true);
    expect(heard).toEqual([[SITE, true, [TAB, 8], 0]]);
    expect(told()).toEqual([TAB, 8]);
  });

  it('said twice is heard once, and taken back it is on again', async () => {
    const heard = vi.fn();
    onSiteWorkerOffChanged(heard);
    await setSiteWorkerOffForTab(TAB, true);
    await setSiteWorkerOffForTab(8, true);
    expect(heard).toHaveBeenCalledTimes(1);

    await setSiteWorkerOffForTab(8, false);
    expect(heard).toHaveBeenLastCalledWith(SITE, false, [TAB, 8]);
    expect(await isSiteWorkerOffForTab(TAB)).toBe(false);
    expect(disk[KEY]).toEqual({});
  });

  it('is not taken for a tab with no site, or one that is gone', async () => {
    expect(await setSiteWorkerOffForTab(11, true)).toBe(false);
    expect(await setSiteWorkerOffForTab(404, true)).toBe(false);
    expect(await isSiteWorkerOffForTab(404)).toBe(false);
    expect(disk).toEqual({});
    expect(told()).toEqual([]);
  });

  it('is remembered by a worker that slept, and what was kept is read as a stranger’s', async () => {
    await setSiteWorkerOffForTab(TAB, true);
    __resetSiteWorkerOffForTests();
    expect(await isSiteWorkerOff(SITE)).toBe(true);

    __resetSiteWorkerOffForTests();
    disk[KEY] = { [SITE]: 'yesterday', 'https://docs.openheaders.io': 5 };
    expect([await isSiteWorkerOff(SITE), await isSiteWorkerOff('https://docs.openheaders.io')]).toEqual([false, true]);

    __resetSiteWorkerOffForTests();
    vi.mocked(chrome.storage.local.get).mockRejectedValue(new Error('no storage'));
    expect(await isSiteWorkerOff(SITE)).toBe(false);
  });

  it('keeps the three hundred sites turned off last', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-23T10:00:00Z') });
    try {
      disk[KEY] = Object.fromEntries(
        Array.from({ length: 300 }, (_, index) => [`https://s${index}.openheaders.io`, index]),
      );
      await setSiteWorkerOffForTab(TAB, true);
      const kept = Object.keys(disk[KEY] as object);
      expect(kept).toHaveLength(300);
      expect(kept).toContain(SITE);
      expect(kept).not.toContain('https://s0.openheaders.io');
      expect(await isSiteWorkerOff('https://s0.openheaders.io')).toBe(false);
      expect(await isSiteWorkerOff('https://s1.openheaders.io')).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
