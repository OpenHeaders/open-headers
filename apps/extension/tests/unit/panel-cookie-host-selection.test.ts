import {
  ALL_COOKIE_HOSTS,
  type CookieHostSelection,
  includeCookieHost,
  isCookieHostSelected,
  offeredCookieHosts,
  selectedCookieHosts,
  toggleAllCookieHosts,
  toggleCookieHost,
} from '@openheaders/ui/panel/data/cookies/cookie-host-selection';
import type { CookieHost } from '@openheaders/ui/panel/data/cookies/cookie-hosts';
import { describe, expect, it } from 'vitest';

const PAGE: CookieHost = { host: 'app.openheaders.io', url: 'https://app.openheaders.io/', relation: 'page' };
const API: CookieHost = { host: 'api.openheaders.io', url: 'https://api.openheaders.io/', relation: 'site' };
const CDN: CookieHost = { host: 'cdn.openheaders.io', url: 'https://cdn.openheaders.io/', relation: 'site' };
const ROSTER = [PAGE, API, CDN];

const only = (...hosts: string[]): CookieHostSelection => ({ kind: 'only', hosts: new Set(hosts) });
const hostsOf = (selection: CookieHostSelection, roster = ROSTER) =>
  selectedCookieHosts(roster, selection).map((entry) => entry.host);

describe('cookie host selection', () => {
  it('"all" lists every host and keeps following a roster that grows', () => {
    expect(hostsOf(ALL_COOKIE_HOSTS)).toEqual([PAGE.host, API.host, CDN.host]);
    const later: CookieHost = { host: 'sso.openheaders.io', url: 'https://sso.openheaders.io/', relation: 'site' };
    expect(hostsOf(ALL_COOKIE_HOSTS, [...ROSTER, later])).toContain(later.host);
    expect(isCookieHostSelected(ALL_COOKIE_HOSTS, 'never-seen.openheaders.io')).toBe(true);
  });

  it('an explicit set lists its hosts alone, in the roster’s order, and not a host that appears later', () => {
    expect(hostsOf(only(CDN.host, PAGE.host))).toEqual([PAGE.host, CDN.host]);
    const later: CookieHost = { host: 'sso.openheaders.io', url: 'https://sso.openheaders.io/', relation: 'site' };
    expect(hostsOf(only(PAGE.host), [...ROSTER, later])).toEqual([PAGE.host]);
  });

  it('unticking "All hosts" leaves the page alone; ticking it again lists every host', () => {
    const narrowed = toggleAllCookieHosts(ALL_COOKIE_HOSTS, ROSTER);
    expect(hostsOf(narrowed)).toEqual([PAGE.host]);
    expect(toggleAllCookieHosts(narrowed, ROSTER)).toBe(ALL_COOKIE_HOSTS);
  });

  it('unticking one host out of "all" keeps the rest', () => {
    expect(hostsOf(toggleCookieHost(ALL_COOKIE_HOSTS, ROSTER, API.host))).toEqual([PAGE.host, CDN.host]);
  });

  it('ticking hosts one by one ends at "all" once every host is ticked', () => {
    const two = toggleCookieHost(only(PAGE.host), ROSTER, API.host);
    expect(two.kind).toBe('only');
    expect(hostsOf(two)).toEqual([PAGE.host, API.host]);
    expect(toggleCookieHost(two, ROSTER, CDN.host)).toBe(ALL_COOKIE_HOSTS);
  });

  it('the last host can be unticked — nothing is listed', () => {
    const none = toggleCookieHost(only(PAGE.host), ROSTER, PAGE.host);
    expect(hostsOf(none)).toEqual([]);
  });

  it('including a host adds it to an explicit set and leaves the rest and "all" as they are', () => {
    expect(includeCookieHost(ALL_COOKIE_HOSTS, CDN.host)).toBe(ALL_COOKIE_HOSTS);
    const chosen = only(PAGE.host);
    expect(includeCookieHost(chosen, PAGE.host)).toBe(chosen);
    expect(hostsOf(includeCookieHost(chosen, CDN.host))).toEqual([PAGE.host, CDN.host]);
  });

  it('the menu offers the page, hosts that hold cookies and hosts ticked by name', () => {
    const counts = new Map([
      [PAGE.host, 0],
      [API.host, 3],
      [CDN.host, 0],
    ]);
    expect(offeredCookieHosts(ROSTER, ALL_COOKIE_HOSTS, counts)).toEqual([PAGE, API]);
    expect(offeredCookieHosts(ROSTER, only(CDN.host), counts)).toEqual([PAGE, API, CDN]);
    expect(offeredCookieHosts(ROSTER, ALL_COOKIE_HOSTS, new Map())).toEqual([PAGE]);
  });
});
