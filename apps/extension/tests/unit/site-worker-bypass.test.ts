/**
 * Site worker bypass — which tabs go past their site's service worker under
 * Debug mode, and the addresses that say why.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { broadcastSpy } = vi.hoisted(() => ({ broadcastSpy: vi.fn() }));
vi.mock('@utils/bridge', () => ({ broadcast: broadcastSpy }));

import {
  __resetSiteWorkerBypassForTests,
  forgetSiteWorkerBypassForTab,
  getHeldSiteWorkerAddresses,
  getSiteWorkerState,
  isSiteWorkerBypassActive,
  noteSiteWorkerAnswered,
  noteSiteWorkerTabLetGo,
  registerSiteWorkerBypassReplay,
  retainSiteWorkerAnswered,
  setSiteWorkerBypassStopped,
} from '@/background/modules/net/site-worker-bypass';

const TAB = 7;
const PROFILE = 'https://app.openheaders.io/api/profile';
const ORDERS = 'https://app.openheaders.io/api/orders';

let replay: ReturnType<typeof vi.fn<(tabId: number) => void>>;

beforeEach(() => {
  __resetSiteWorkerBypassForTests();
  broadcastSpy.mockClear();
  replay = vi.fn<(tabId: number) => void>();
  registerSiteWorkerBypassReplay(replay);
});

describe('site worker bypass', () => {
  it('a tab the worker answered nothing on is left alone', () => {
    expect(isSiteWorkerBypassActive(TAB)).toBe(false);
    expect(getSiteWorkerState(TAB)).toEqual({ handling: 'none', addresses: [] });
  });

  it('the first answer a rule matches turns the bypass on, replays once, and tells the panel', () => {
    noteSiteWorkerAnswered(TAB, PROFILE);
    expect(isSiteWorkerBypassActive(TAB)).toBe(true);
    expect(getSiteWorkerState(TAB)).toEqual({ handling: 'bypassed', addresses: [PROFILE] });
    expect(replay).toHaveBeenCalledExactlyOnceWith(TAB);
    expect(broadcastSpy).toHaveBeenCalledExactlyOnceWith('siteWorkerStateChanged', { tabId: TAB });
  });

  it('a second address is kept and told, with no second replay; the same address again is nothing', () => {
    noteSiteWorkerAnswered(TAB, PROFILE);
    noteSiteWorkerAnswered(TAB, ORDERS);
    noteSiteWorkerAnswered(TAB, PROFILE);
    expect(getSiteWorkerState(TAB).addresses).toEqual([PROFILE, ORDERS]);
    expect(replay).toHaveBeenCalledTimes(1);
    expect(broadcastSpy).toHaveBeenCalledTimes(2);
  });

  it('the person’s word stops it on that tab, keeps the addresses, and takes it back', () => {
    noteSiteWorkerAnswered(TAB, PROFILE);
    setSiteWorkerBypassStopped(TAB, true);
    expect(isSiteWorkerBypassActive(TAB)).toBe(false);
    expect(getSiteWorkerState(TAB)).toEqual({ handling: 'held', addresses: [PROFILE] });
    expect(replay).toHaveBeenCalledTimes(2);

    noteSiteWorkerAnswered(TAB, ORDERS);
    expect(isSiteWorkerBypassActive(TAB)).toBe(false);
    expect(replay).toHaveBeenCalledTimes(2);

    setSiteWorkerBypassStopped(TAB, false);
    expect(getSiteWorkerState(TAB).handling).toBe('bypassed');
    expect(replay).toHaveBeenCalledTimes(3);
  });

  it('a tab of a site the person turned off starts stopped, with no replay, until a press on that tab', () => {
    noteSiteWorkerAnswered(TAB, PROFILE, true);
    expect(isSiteWorkerBypassActive(TAB)).toBe(false);
    expect(getSiteWorkerState(TAB)).toEqual({ handling: 'held', addresses: [PROFILE] });
    expect(getHeldSiteWorkerAddresses(TAB)).toEqual([PROFILE]);
    expect(replay).not.toHaveBeenCalled();
    expect(broadcastSpy).toHaveBeenCalledExactlyOnceWith('siteWorkerStateChanged', { tabId: TAB });

    setSiteWorkerBypassStopped(TAB, false);
    expect(getSiteWorkerState(TAB).handling).toBe('bypassed');
    expect(replay).toHaveBeenCalledExactlyOnceWith(TAB);
  });

  it('a tab already known keeps its own word, whatever the site’s is by then', () => {
    noteSiteWorkerAnswered(TAB, PROFILE);
    noteSiteWorkerAnswered(TAB, ORDERS, true);
    expect(getSiteWorkerState(TAB)).toEqual({ handling: 'bypassed', addresses: [PROFILE, ORDERS] });
  });

  it('names its addresses as ones no rule runs on only while the person holds the bypass off', () => {
    noteSiteWorkerAnswered(TAB, PROFILE);
    expect(getHeldSiteWorkerAddresses(TAB)).toEqual([]);
    setSiteWorkerBypassStopped(TAB, true);
    noteSiteWorkerAnswered(TAB, ORDERS);
    expect(getHeldSiteWorkerAddresses(TAB)).toEqual([PROFILE, ORDERS]);
    expect(getHeldSiteWorkerAddresses(TAB + 1)).toEqual([]);
    setSiteWorkerBypassStopped(TAB, false);
    expect(getHeldSiteWorkerAddresses(TAB)).toEqual([]);
  });

  it('an address no live rule matches any more goes, and the bypass with the last one', () => {
    noteSiteWorkerAnswered(TAB, PROFILE);
    noteSiteWorkerAnswered(TAB, ORDERS);
    retainSiteWorkerAnswered(TAB, (url) => url === ORDERS);
    expect(getSiteWorkerState(TAB)).toEqual({ handling: 'bypassed', addresses: [ORDERS] });
    expect(replay).toHaveBeenCalledTimes(1);

    retainSiteWorkerAnswered(TAB, () => false);
    expect(getSiteWorkerState(TAB)).toEqual({ handling: 'none', addresses: [] });
    expect(replay).toHaveBeenCalledTimes(2);
  });

  it('a kept set tells nobody', () => {
    noteSiteWorkerAnswered(TAB, PROFILE);
    broadcastSpy.mockClear();
    retainSiteWorkerAnswered(TAB, () => true);
    expect(broadcastSpy).not.toHaveBeenCalled();
  });

  it('a closed tab is forgotten, and another tab is its own', () => {
    noteSiteWorkerAnswered(TAB, PROFILE);
    expect(isSiteWorkerBypassActive(TAB + 1)).toBe(false);
    forgetSiteWorkerBypassForTab(TAB);
    expect(getSiteWorkerState(TAB).handling).toBe('none');
  });

  it('a tab the debugger let go is said to go past no worker, held or not, and the panel is told', () => {
    noteSiteWorkerAnswered(TAB, PROFILE);
    broadcastSpy.mockClear();
    noteSiteWorkerTabLetGo(TAB);
    expect(isSiteWorkerBypassActive(TAB)).toBe(false);
    expect(getSiteWorkerState(TAB)).toEqual({ handling: 'none', addresses: [] });
    expect(broadcastSpy).toHaveBeenCalledExactlyOnceWith('siteWorkerStateChanged', { tabId: TAB });

    noteSiteWorkerAnswered(TAB, ORDERS);
    setSiteWorkerBypassStopped(TAB, true);
    noteSiteWorkerTabLetGo(TAB);
    expect(getHeldSiteWorkerAddresses(TAB)).toEqual([]);
  });
});
