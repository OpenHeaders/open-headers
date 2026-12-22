/**
 * Site worker copies — on a tab not under the debugger, the copies a site's
 * service worker kept from before a rule are deleted, by address, once: for
 * rules seen coming into force, and never again for a copy made under them.
 */
import type { DelayRule, HeaderRule, Rule } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { broadcastSpy, listSpy, deleteSpy } = vi.hoisted(() => ({
  broadcastSpy: vi.fn(),
  listSpy: vi.fn(),
  deleteSpy: vi.fn(),
}));
vi.mock('@utils/bridge', () => ({ broadcast: broadcastSpy }));
vi.mock('@/background/modules/net/site-worker-cache', () => ({
  listWorkerCopies: listSpy,
  deleteWorkerCopies: deleteSpy,
}));

import type { WorkerCopy } from '@/background/modules/net/site-worker-cache';
import {
  __resetSiteWorkerCopiesForTests,
  forgetSiteWorkerCopiesForTab,
  getSiteWorkerCopiesState,
  noteRulesTakingEffect,
  noteWorkerCopySighted,
  startSiteWorkerCopies,
  sweepForRulesInForce,
} from '@/background/modules/net/site-worker-copies';

const TAB = 7;
const SITE = 'https://app.openheaders.io';
const PROFILE = `${SITE}/api/profile`;
const ORDERS = `${SITE}/api/orders`;
const LOGO = `${SITE}/logo.svg`;
const NONE = { handling: 'none', addresses: [] };

const ruleOn = (uid: string, pattern: string, overrides: Partial<HeaderRule> = {}): HeaderRule => ({
  schemaVersion: 5,
  uid,
  path: `rules/${uid}`,
  name: uid,
  type: 'header',
  enabled: true,
  conditions: [{ uid: `c-${uid}`, type: 'url-filter', values: [pattern] }],
  action: {
    requestHeaders: [{ uid: `h-${uid}`, operation: 'override', headerName: 'X-Debug', value: 'on' }],
    responseHeaders: [],
  },
  ...overrides,
});

const delayOn = (uid: string, pattern: string): DelayRule => ({
  schemaVersion: 5,
  uid,
  path: `rules/${uid}`,
  name: uid,
  type: 'delay',
  enabled: true,
  conditions: [{ uid: `c-${uid}`, type: 'url-filter', values: [pattern] }],
  action: { delayMs: 250 },
});

let rules: Rule[];
let underDebugger: Set<number>;
let disk: Record<string, unknown>;
/** The open tabs, and the copies each site's worker keeps. */
let openTabs: Array<Partial<chrome.tabs.Tab>>;
let kept: Map<string, string[]>;

const siteOfTab = (tabId: number): string => new URL(openTabs.find((tab) => tab.id === tabId)!.url!).origin;
const told = (): number[] => broadcastSpy.mock.calls.map(([, { tabId }]) => tabId);

/** A rule change as the observer and the rule rebuild tell of it, a while after what came before. */
async function comeIntoForce(...uids: string[]): Promise<void> {
  vi.advanceTimersByTime(1_000);
  noteRulesTakingEffect(uids);
  await sweepForRulesInForce();
}

async function sight(tabId = TAB): Promise<void> {
  vi.advanceTimersByTime(1_000);
  noteWorkerCopySighted(tabId);
  await vi.advanceTimersByTimeAsync(0);
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-22T10:00:00Z') });
  __resetSiteWorkerCopiesForTests();
  broadcastSpy.mockClear();
  rules = [ruleOn('r1', 'app.openheaders.io/api/')];
  underDebugger = new Set();
  disk = {};
  openTabs = [{ id: TAB, url: `${SITE}/dashboard`, active: true }];
  kept = new Map([[SITE, [PROFILE, ORDERS, LOGO]]]);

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

  listSpy.mockReset().mockImplementation(async (tabId: number) => {
    const site = siteOfTab(tabId);
    return { origin: site, copies: (kept.get(site) ?? []).map((url) => ({ cache: 'api', url })) };
  });
  deleteSpy.mockReset().mockImplementation(async (_tabId: number, site: string, copies: WorkerCopy[]) => {
    const urls = copies.map(({ url }) => url);
    kept.set(
      site,
      (kept.get(site) ?? []).filter((url) => !urls.includes(url)),
    );
    return urls;
  });

  startSiteWorkerCopies({ liveRules: () => rules, isUnderDebugger: (tabId) => underDebugger.has(tabId) });
});
afterEach(() => vi.useRealTimers());

describe('a rule that comes into force', () => {
  it('has only the copies it targets deleted on the tab in front, and the line told', async () => {
    await comeIntoForce('r1');
    expect(deleteSpy).toHaveBeenCalledExactlyOnceWith(TAB, SITE, [
      { cache: 'api', url: PROFILE },
      { cache: 'api', url: ORDERS },
    ]);
    expect(kept.get(SITE)).toEqual([LOGO]);
    expect(getSiteWorkerCopiesState(TAB)).toEqual({ handling: 'cleared', addresses: [PROFILE, ORDERS], count: 2 });
    expect(told()).toEqual([TAB]);
  });

  it('reaches every open tab of a site it names, in front or not, and no other site’s tab behind', async () => {
    openTabs = [
      { id: 1, url: 'https://docs.openheaders.io/', active: true },
      { id: TAB, url: `${SITE}/dashboard`, active: false },
      { id: 9, url: 'https://cdn.openheaders.io/', active: false },
      { id: 11, url: 'chrome://extensions/', active: true },
      { id: 12, url: `${SITE}/asleep`, active: false, discarded: true },
    ];
    rules = [ruleOn('r1', '*://app.openheaders.io/api/*')];
    await comeIntoForce('r1');
    expect(listSpy.mock.calls.map(([tabId]) => tabId).sort()).toEqual([1, TAB]);
    expect(getSiteWorkerCopiesState(TAB).count).toBe(2);
  });

  it('is said on each open tab of the site, by one going through', async () => {
    openTabs = [
      { id: TAB, url: `${SITE}/dashboard`, active: true },
      { id: 8, url: `${SITE}/settings`, active: false },
    ];
    rules = [ruleOn('r1', '*://app.openheaders.io/api/*')];
    await comeIntoForce('r1');
    expect(listSpy).toHaveBeenCalledTimes(1);
    expect(getSiteWorkerCopiesState(8)).toEqual(getSiteWorkerCopiesState(TAB));
    expect(told()).toEqual([TAB, 8]);
  });

  it('with nothing kept for it says nothing, and the site is not gone through twice', async () => {
    kept.set(SITE, [LOGO]);
    await comeIntoForce('r1');
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(getSiteWorkerCopiesState(TAB)).toEqual(NONE);
    await sight();
    expect(listSpy).toHaveBeenCalledTimes(1);
  });

  it.each<[string, Rule[]]>([
    ['is off by then', []],
    ['acts in the page, not at the network', [delayOn('r1', 'app.openheaders.io/api/')]],
  ])('deletes nothing where it %s', async (_what, inForce) => {
    rules = inForce;
    await comeIntoForce('r1');
    expect(listSpy).not.toHaveBeenCalled();
  });

  it('leaves a tab under the debugger alone: that one goes past its worker', async () => {
    underDebugger.add(TAB);
    await comeIntoForce('r1');
    expect(listSpy).not.toHaveBeenCalled();
    expect(getSiteWorkerCopiesState(TAB)).toEqual(NONE);
  });
});

describe('a copy seen answering on a tab', () => {
  it('is left where no rule was seen coming into force: it may be one made under the rule', async () => {
    await sight();
    expect(listSpy).not.toHaveBeenCalled();
  });

  it('is deleted on a site that was not open when the rule came into force', async () => {
    openTabs = [{ id: 1, url: 'https://docs.openheaders.io/', active: true }];
    await comeIntoForce('r1');
    expect(deleteSpy).not.toHaveBeenCalled();

    openTabs = [{ id: TAB, url: `${SITE}/dashboard`, active: true }];
    await sight();
    expect(getSiteWorkerCopiesState(TAB)).toEqual({ handling: 'cleared', addresses: [PROFILE, ORDERS], count: 2 });
  });

  it('is left once its site was gone through: the worker’s new copy was made under the rule', async () => {
    await comeIntoForce('r1');
    kept.set(SITE, [PROFILE, LOGO]);
    await sight();
    expect(listSpy).toHaveBeenCalledTimes(1);
    expect(kept.get(SITE)).toEqual([PROFILE, LOGO]);
  });

  it('is gone through again for a newer rule only, and what the older one targets stays', async () => {
    await comeIntoForce('r1');
    kept.set(SITE, [PROFILE, LOGO]);
    rules = [...rules, ruleOn('r2', 'app.openheaders.io/logo')];
    await comeIntoForce('r2');
    expect(deleteSpy).toHaveBeenLastCalledWith(TAB, SITE, [{ cache: 'api', url: LOGO }]);
    expect(kept.get(SITE)).toEqual([PROFILE]);
  });

  it('is remembered by a worker that slept, and through a restart of the browser', async () => {
    await comeIntoForce('r1');
    kept.set(SITE, [PROFILE]);
    __resetSiteWorkerCopiesForTests();
    startSiteWorkerCopies({ liveRules: () => rules, isUnderDebugger: () => false });
    await sight();
    expect(listSpy).toHaveBeenCalledTimes(1);

    // A site first opened after the sleep is still owed its going through.
    openTabs = [{ id: 21, url: 'https://shop.openheaders.io/', active: true }];
    rules = [ruleOn('r1', '/api/')];
    kept.set('https://shop.openheaders.io', ['https://shop.openheaders.io/api/cart']);
    await sight(21);
    expect(getSiteWorkerCopiesState(21).addresses).toEqual(['https://shop.openheaders.io/api/cart']);
  });

  it('forgets a rule that went out of force: back in force, it is a new moment', async () => {
    await comeIntoForce('r1');
    rules = [ruleOn('r2', 'app.openheaders.io/logo')];
    await comeIntoForce('r2');
    expect(Object.keys((disk['siteWorkerCopies.moments'] as { since: object }).since)).toEqual(['r2']);
  });
});

describe('what a tab’s line is told', () => {
  it('names the first fifty and counts them all', async () => {
    const many = Array.from({ length: 60 }, (_, index) => `${SITE}/api/item/${index}`);
    kept.set(SITE, many);
    await comeIntoForce('r1');
    const state = getSiteWorkerCopiesState(TAB);
    expect([state.addresses.length, state.count]).toEqual([50, 60]);
  });

  it('goes with the page: another page on the tab, or the tab closed, has nothing to reload for', async () => {
    await comeIntoForce('r1');
    broadcastSpy.mockClear();
    forgetSiteWorkerCopiesForTab(TAB);
    expect(getSiteWorkerCopiesState(TAB)).toEqual(NONE);
    expect(told()).toEqual([TAB]);
    forgetSiteWorkerCopiesForTab(TAB);
    expect(told()).toEqual([TAB]);
  });

  it('a tab that is gone, or a frame that holds another site by now, is told nothing', async () => {
    noteRulesTakingEffect(['r1']);
    listSpy.mockResolvedValue({ origin: 'https://other.openheaders.io', copies: [{ cache: 'api', url: PROFILE }] });
    await sweepForRulesInForce();
    await sight(404);
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(told()).toEqual([]);
  });
});

describe('before it is started', () => {
  it('nothing is noted, read or kept: a browser that does not say where a worker’s answer came from', async () => {
    __resetSiteWorkerCopiesForTests();
    noteRulesTakingEffect(['r1']);
    await sweepForRulesInForce();
    await sight();
    expect([listSpy.mock.calls.length, Object.keys(disk)]).toEqual([0, []]);
  });
});
