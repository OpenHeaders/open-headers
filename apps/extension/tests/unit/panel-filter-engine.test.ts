import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import type { InspectorHarEntry } from '@openheaders/core/types';
import { matchesPanelFilters } from '@openheaders/ui/panel/components/traffic/row-filter';
import { DEFAULT_FILTER_CONFIG, passesRowFilters } from '@openheaders/ui/panel/data/filter-engine';
import type { InspectorFire } from '@openheaders/ui/panel/data/types';
import { describe, expect, it } from 'vitest';

function lifecycle(url: string, overrides: Partial<RequestLifecycle> = {}): RequestLifecycle {
  const har: InspectorHarEntry = {
    startedDateTime: '2026-04-16T00:00:00.000Z',
    request: { method: 'GET', url, headers: [], queryString: [] },
    response: {
      status: overrides.statusCode ?? 200,
      statusText: overrides.statusText ?? 'OK',
      headers: [],
      content: { size: 0, mimeType: 'text/plain' },
    },
  } as InspectorHarEntry;
  return {
    tabId: 1,
    requestId: url,
    url,
    method: 'GET',
    resourceType: 'xmlhttprequest',
    phase: 'completed',
    redirectHopCount: 0,
    redirectHops: [],
    startedAtMs: 0,
    hopStartedAtMs: 0,
    statusCode: 200,
    har: [har],
    harBodyByHop: [],
    ...overrides,
  };
}

describe('passesRowFilters', () => {
  it('passes everything by default', () => {
    expect(passesRowFilters(lifecycle('https://api.openheaders.io/v2/config'), DEFAULT_FILTER_CONFIG)).toBe(true);
    expect(passesRowFilters(lifecycle('data:text/plain;base64,aGk='), DEFAULT_FILTER_CONFIG)).toBe(true);
  });

  it('hideDataUrls hides data: URLs', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, hideDataUrls: true };
    expect(passesRowFilters(lifecycle('data:text/plain;base64,aGk='), cfg)).toBe(false);
    expect(passesRowFilters(lifecycle('https://api.openheaders.io/x'), cfg)).toBe(true);
  });

  it('hideDataUrls hides blob: URLs', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, hideDataUrls: true };
    expect(passesRowFilters(lifecycle('blob:https://app.openheaders.io/abc'), cfg)).toBe(false);
  });

  it('onlyThirdParty is a no-op until pageOrigin is known', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, onlyThirdParty: true, pageOrigin: null };
    expect(passesRowFilters(lifecycle('https://third.example.com/x'), cfg)).toBe(true);
    expect(passesRowFilters(lifecycle('https://app.openheaders.io/x'), cfg)).toBe(true);
  });

  it('onlyThirdParty shows only cross-origin requests', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, onlyThirdParty: true, pageOrigin: 'https://app.openheaders.io' };
    expect(passesRowFilters(lifecycle('https://analytics.example.com/t'), cfg)).toBe(true);
    expect(passesRowFilters(lifecycle('https://app.openheaders.io/v2/config'), cfg)).toBe(false);
  });

  it('treats different subdomains as third-party (origin is scheme+host+port)', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, onlyThirdParty: true, pageOrigin: 'https://app.openheaders.io' };
    expect(passesRowFilters(lifecycle('https://api.openheaders.io/v2/config'), cfg)).toBe(true);
    expect(passesRowFilters(lifecycle('https://app.openheaders.io/v2/config'), cfg)).toBe(false);
  });

  it('onlySubdomain is a no-op until pageOrigin is known', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, onlySubdomain: true, pageOrigin: null };
    expect(passesRowFilters(lifecycle('https://third.example.com/x'), cfg)).toBe(true);
    expect(passesRowFilters(lifecycle('https://app.openheaders.io/x'), cfg)).toBe(true);
  });

  it('onlySubdomain keeps another host under the page’s domain, drops the page’s own host and other sites', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, onlySubdomain: true, pageOrigin: 'https://app.openheaders.io' };
    expect(passesRowFilters(lifecycle('https://api.openheaders.io/v2/config'), cfg)).toBe(true);
    expect(passesRowFilters(lifecycle('https://eu.cdn.openheaders.io/app.js'), cfg)).toBe(true);
    expect(passesRowFilters(lifecycle('https://openheaders.io/pricing'), cfg)).toBe(true);
    expect(passesRowFilters(lifecycle('https://app.openheaders.io/v2/config'), cfg)).toBe(false);
    expect(passesRowFilters(lifecycle('http://app.openheaders.io:8080/v2/config'), cfg)).toBe(false);
    expect(passesRowFilters(lifecycle('https://analytics.example.com/t'), cfg)).toBe(false);
    expect(passesRowFilters(lifecycle('https://notopenheaders.io/t'), cfg)).toBe(false);
    expect(passesRowFilters(lifecycle('data:text/plain;base64,aGk='), cfg)).toBe(false);
    expect(passesRowFilters(lifecycle('not a url'), cfg)).toBe(false);
  });

  it('onlySubdomain from the apex page keeps its subdomains, www included', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, onlySubdomain: true, pageOrigin: 'https://openheaders.io' };
    expect(passesRowFilters(lifecycle('https://api.openheaders.io/x'), cfg)).toBe(true);
    expect(passesRowFilters(lifecycle('https://www.openheaders.io/x'), cfg)).toBe(true);
    expect(passesRowFilters(lifecycle('https://openheaders.io/x'), cfg)).toBe(false);
  });

  it('onlySubdomain reads a three-label domain whole and finds none under an address', () => {
    const uk = { ...DEFAULT_FILTER_CONFIG, onlySubdomain: true, pageOrigin: 'https://app.openheaders.co.uk' };
    expect(passesRowFilters(lifecycle('https://api.openheaders.co.uk/x'), uk)).toBe(true);
    expect(passesRowFilters(lifecycle('https://other.co.uk/x'), uk)).toBe(false);
    const local = { ...DEFAULT_FILTER_CONFIG, onlySubdomain: true, pageOrigin: 'http://127.0.0.1:3000' };
    expect(passesRowFilters(lifecycle('http://127.0.0.1:3443/x'), local)).toBe(false);
    expect(passesRowFilters(lifecycle('http://10.127.0.0.1.openheaders.io/x'), local)).toBe(false);
  });

  it('onlySubdomain follows the page when its origin changes', () => {
    const first = { ...DEFAULT_FILTER_CONFIG, onlySubdomain: true, pageOrigin: 'https://app.openheaders.io' };
    const second = { ...DEFAULT_FILTER_CONFIG, onlySubdomain: true, pageOrigin: 'https://app.openheaders.com' };
    expect(passesRowFilters(lifecycle('https://api.openheaders.io/x'), first)).toBe(true);
    expect(passesRowFilters(lifecycle('https://api.openheaders.io/x'), second)).toBe(false);
    expect(passesRowFilters(lifecycle('https://api.openheaders.com/x'), second)).toBe(true);
  });

  it('onlySubdomain and onlyThirdParty together leave the subdomain rows', () => {
    const cfg = {
      ...DEFAULT_FILTER_CONFIG,
      onlySubdomain: true,
      onlyThirdParty: true,
      pageOrigin: 'https://app.openheaders.io',
    };
    expect(passesRowFilters(lifecycle('https://api.openheaders.io/x'), cfg)).toBe(true);
    expect(passesRowFilters(lifecycle('https://analytics.example.com/t'), cfg)).toBe(false);
    expect(passesRowFilters(lifecycle('https://app.openheaders.io/x'), cfg)).toBe(false);
  });

  it('onlyBlockedRequests restricts the list to blocked requests', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, onlyBlockedRequests: true };
    const blocked = lifecycle('https://api.openheaders.io/x', {
      statusCode: 0,
      statusText: 'net::ERR_BLOCKED_BY_CLIENT',
    });
    const ok = lifecycle('https://api.openheaders.io/y', { statusCode: 200, statusText: 'OK' });
    expect(passesRowFilters(blocked, cfg)).toBe(true);
    expect(passesRowFilters(ok, cfg)).toBe(false);
  });

  it('hideExtensionUrls hides extension-scheme URLs', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, hideExtensionUrls: true };
    expect(passesRowFilters(lifecycle('chrome-extension://abcd/foo.js'), cfg)).toBe(false);
    expect(passesRowFilters(lifecycle('moz-extension://abcd/foo.js'), cfg)).toBe(false);
    expect(passesRowFilters(lifecycle('safari-web-extension://abcd/foo.js'), cfg)).toBe(false);
    expect(passesRowFilters(lifecycle('https://api.openheaders.io/x'), cfg)).toBe(true);
  });

  it('combines hideDataUrls and onlyThirdParty correctly', () => {
    const cfg = {
      ...DEFAULT_FILTER_CONFIG,
      hideDataUrls: true,
      onlyThirdParty: true,
      pageOrigin: 'https://app.openheaders.io',
    };
    expect(passesRowFilters(lifecycle('data:text/plain,hi'), cfg)).toBe(false);
    expect(passesRowFilters(lifecycle('https://app.openheaders.io/x'), cfg)).toBe(false);
    expect(passesRowFilters(lifecycle('https://api.openheaders.io/x'), cfg)).toBe(true);
  });

  it('returns true when url is unparseable and pageOrigin is set', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, onlyThirdParty: true, pageOrigin: 'https://app.openheaders.io' };
    expect(passesRowFilters(lifecycle('not-a-url'), cfg)).toBe(true);
  });

  it('onlySwRequests keeps worker-issued and SW-served rows, drops the rest', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, onlySwRequests: true };
    const workerIssued = lifecycle('https://api.openheaders.io/beacon', { issuedByWorker: 'service-worker' });
    expect(passesRowFilters(workerIssued, cfg)).toBe(true);

    const plain = lifecycle('https://api.openheaders.io/page');
    const swServed = lifecycle('https://api.openheaders.io/cached', {
      har: [
        {
          ...(plain.har[0] as InspectorHarEntry),
          response: { ...(plain.har[0] as InspectorHarEntry).response!, _fetchedViaServiceWorker: true },
        },
      ],
    });
    expect(passesRowFilters(swServed, cfg)).toBe(true);
    expect(passesRowFilters(plain, cfg)).toBe(false);
  });

  it('onlySendsCookies keeps rows whose request carried cookies, drops the rest', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, onlySendsCookies: true };
    const plain = lifecycle('https://api.openheaders.io/page');
    const base = plain.har[0] as InspectorHarEntry;
    const sends = lifecycle('https://api.openheaders.io/me', {
      har: [{ ...base, request: { ...base.request!, cookies: [{ name: 'session', value: 'abc123' }] } }],
    });
    const emptyJar = lifecycle('https://api.openheaders.io/public', {
      har: [{ ...base, request: { ...base.request!, cookies: [] } }],
    });
    expect(passesRowFilters(sends, cfg)).toBe(true);
    expect(passesRowFilters(emptyJar, cfg)).toBe(false);
    expect(passesRowFilters(plain, cfg)).toBe(false);
  });

  it('onlySetsCookies keeps rows whose response has a Set-Cookie header, any casing', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, onlySetsCookies: true };
    const plain = lifecycle('https://api.openheaders.io/page');
    const base = plain.har[0] as InspectorHarEntry;
    const sets = lifecycle('https://api.openheaders.io/login', {
      har: [
        {
          ...base,
          response: { ...base.response!, headers: [{ name: 'set-cookie', value: 'session=abc123; Path=/; HttpOnly' }] },
        },
      ],
    });
    const otherHeader = lifecycle('https://api.openheaders.io/config', {
      har: [{ ...base, response: { ...base.response!, headers: [{ name: 'Cache-Control', value: 'no-cache' }] } }],
    });
    expect(passesRowFilters(sets, cfg)).toBe(true);
    expect(passesRowFilters(otherHeader, cfg)).toBe(false);
    expect(passesRowFilters(plain, cfg)).toBe(false);
  });

  it('the two cookie toggles compose — a row must both send and set', () => {
    const cfg = { ...DEFAULT_FILTER_CONFIG, onlySendsCookies: true, onlySetsCookies: true };
    const plain = lifecycle('https://api.openheaders.io/page');
    const base = plain.har[0] as InspectorHarEntry;
    const request = { ...base.request!, cookies: [{ name: 'session', value: 'abc123' }] };
    const response = { ...base.response!, headers: [{ name: 'Set-Cookie', value: 'session=def456; Path=/' }] };
    expect(passesRowFilters(lifecycle('https://api.openheaders.io/a', { har: [{ ...base, request }] }), cfg)).toBe(
      false,
    );
    expect(passesRowFilters(lifecycle('https://api.openheaders.io/b', { har: [{ ...base, response }] }), cfg)).toBe(
      false,
    );
    expect(
      passesRowFilters(lifecycle('https://api.openheaders.io/c', { har: [{ ...base, request, response }] }), cfg),
    ).toBe(true);
  });
});

describe('matchesPanelFilters — onlyRuleApplied', () => {
  const noFacets = { filter: new Set<string>(), filterTokens: [] };

  it('keeps rows with an applied fire, drops fire-less and inferred-only rows', () => {
    const filterConfig = { ...DEFAULT_FILTER_CONFIG, onlyRuleApplied: true };
    const lc = lifecycle('https://api.openheaders.io/x');
    const applied: InspectorFire = {
      ruleUid: 'r1',
      t: 1,
      pattern: 'api.openheaders.io/*',
      authoritative: true,
      evidence: 'confirmed',
    };
    const inferred: InspectorFire = { ...applied, authoritative: false, evidence: 'matched' };

    expect(matchesPanelFilters(lc, { ...noFacets, filterConfig }, [applied])).toBe(true);
    expect(matchesPanelFilters(lc, { ...noFacets, filterConfig }, [inferred])).toBe(false);
    expect(matchesPanelFilters(lc, { ...noFacets, filterConfig }, [])).toBe(false);
    expect(matchesPanelFilters(lc, { ...noFacets, filterConfig })).toBe(false);
  });

  it('is inert when the flag is off', () => {
    const lc = lifecycle('https://api.openheaders.io/x');
    expect(matchesPanelFilters(lc, { ...noFacets, filterConfig: DEFAULT_FILTER_CONFIG })).toBe(true);
  });
});
