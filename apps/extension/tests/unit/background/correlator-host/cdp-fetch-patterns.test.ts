/**
 * `compileFetchPatterns` — debug-tier rules → CDP `Fetch.enable` URL
 * patterns. Standard-tier rules contribute nothing; a debug-tier rule's
 * url-filter / request-domains conditions become `urlPattern` globs that
 * accept every URL the rule matcher accepts (the paused-request handler
 * re-checks the full conditions, so broader is fine and narrower is not); a
 * debug-tier rule with no glob-able URL condition falls back to match-all.
 * De-duplicated by `urlPattern`.
 */

import type { Rule, RuleCondition } from '@openheaders/core/types';
import { doesUrlMatchRule } from '@openheaders/core/utils';
import { describe, expect, it } from 'vitest';

import { compileFetchPatterns } from '@/background/correlator-host/cdp-fetch-patterns';

const base = {
  schemaVersion: 5 as const,
  uid: 'r1',
  path: 'rules/col-abc1/rule-r1',
  name: 'Test',
  enabled: true,
};

const mockAction = {
  responseSource: 'mock' as const,
  statusCode: 200,
  responseHeaders: {},
  responseBody: '',
  contentType: 'application/json',
  bodyType: 'static' as const,
};

function urlFilter(...values: string[]): RuleCondition {
  return { uid: 'cnd-uf', type: 'url-filter', values };
}
function requestDomains(...values: string[]): RuleCondition {
  return { uid: 'cnd-rd', type: 'request-domains', values };
}
function urlRegex(...values: string[]): RuleCondition {
  return { uid: 'cnd-rx', type: 'url-regex', values };
}
function resourceTypes(...values: string[]): RuleCondition {
  return { uid: 'cnd-rt', type: 'resource-types', values };
}

function mockRule(conditions: RuleCondition[]): Rule {
  return { ...base, type: 'response', conditions, action: mockAction };
}

/**
 * Chrome's own `urlPattern` test, as measured on Chrome 151: the whole URL,
 * case-sensitive, `\` escapes. After each run of wildcards the next stretch of
 * text is taken at its FIRST place within reach (anywhere after a `*`, n
 * characters on after n `?`) and never at a later one; the last stretch must
 * end the URL.
 */
function chromePauses(urlPattern: string, url: string): boolean {
  let at = 0;
  const stretches = [...urlPattern.matchAll(/([*?]*)((?:\\.|[^*?])*)/g)].filter(([all]) => all !== '');
  return stretches.every(([, wildcards = '', escaped = ''], index) => {
    const text = escaped.replace(/\\(.)/g, '$1');
    const isLast = index === stretches.length - 1;
    const furthest = wildcards.includes('*') ? url.length : at + wildcards.length;
    for (let from = at; from <= furthest; from++) {
      if (url.startsWith(text, from) && (!isLast || from + text.length === url.length)) {
        at = from + text.length;
        return true;
      }
    }
    return false;
  });
}

function pauses(rule: Rule, url: string): boolean {
  return compileFetchPatterns([rule]).some((p) => chromePauses(p.urlPattern, url));
}

describe('compileFetchPatterns', () => {
  it('looks for the text in the host as the browser writes it, and past it in any capitals', () => {
    expect(compileFetchPatterns([mockRule([urlFilter('API.openheaders.io/1/2')])])).toEqual([
      { urlPattern: '*api.openheaders.io/1/2*' },
      { urlPattern: '*://*/*.*.*/1/2*' },
    ]);
  });

  it('opens both ends of a path fragment', () => {
    expect(compileFetchPatterns([mockRule([urlFilter('/1/2')])])).toEqual([{ urlPattern: '*/1/2*' }]);
  });

  it('keeps host letters and opens path letters to any run, since CDP is case-sensitive', () => {
    expect(compileFetchPatterns([mockRule([urlFilter('|https://API.openheaders.io/v1/Quote')])])).toEqual([
      { urlPattern: 'https://api.openheaders.io/*1/*' },
    ]);
  });

  it('a domain anchor is the host and its subdomains, a separator any run', () => {
    expect(compileFetchPatterns([mockRule([urlFilter('||openheaders.io^1^')])])).toEqual([
      { urlPattern: '*://openheaders.io*1*' },
      { urlPattern: '*://*@openheaders.io*1*' },
      { urlPattern: '*://*.openheaders.io*1*' },
    ]);
  });

  it('gives the browser no ?, which it reads from the first place a text stands at and no later one', () => {
    const rule = mockRule([urlFilter('/v1/Quote')]);
    expect(compileFetchPatterns([rule])).toEqual([{ urlPattern: '*/*1/*' }]);
    expect(chromePauses('*/?1/?????*', 'https://openheaders.io/v1/quote')).toBe(false);
    expect(pauses(rule, 'https://openheaders.io/v1/quote')).toBe(true);
  });

  it('pauses every URL the rule matcher accepts', () => {
    const patterns = [
      '*',
      'openheaders.io',
      '*.openheaders.io',
      'OpenHeaders.io/API',
      'openheaders.io/api/quote',
      'https://openheaders.io/api/quote',
      'https://openheaders.io/api',
      '*://openheaders.io/api/*',
      'openheaders.io/api/*/lines',
      'openheaders.io/search?q=1',
      'openheaders.io:443/api',
      'http://openheaders.io:80/api',
      'localhost:3000',
      'localhost:3000/api',
      'bücher.openheaders.io',
      '/api/quote',
      '/API/',
      '/v1/quote',
      '/api/v2',
      '/V2/Lines',
      '^v2^lines',
      'quote?currency',
      '//openheaders.io/api',
      '*api/quote*',
      '*quote*',
      '*?q=1*',
      'api-*.openheaders.io/v1',
      'quote',
      'Quote/7',
      'app.js',
      '||openheaders.io',
      '||openheaders.io^',
      '||openheaders.io/API^quote',
      '||io^',
      '|https://openheaders.io/api|',
      '|http*API',
      'io^api^',
      'API^quote^',
      '^api*lines^',
      'quote|',
      'https://mentioned.openheaders.io/a',
    ];
    const urls = [
      'https://openheaders.io/',
      'http://openheaders.io/api/quote',
      'https://openheaders.io/api/quote',
      'https://openheaders.io/api/quote?currency=EUR',
      'https://openheaders.io/API/Quote',
      'https://openheaders.io/api/v2/lines',
      'https://openheaders.io/search?q=1&page=2',
      'https://openheaders.io/Search?Q=1',
      'https://openheaders.io/Quote/7?Q=1/2',
      'https://api-eu.openheaders.io/v1/quote',
      'https://api-eu.openheaders.io/V1/quote',
      'http://localhost:3000/api/quote',
      'http://localhost:3000/',
      'https://xn--bcher-kva.openheaders.io/api/quote',
      'https://cdn.openheaders.io/assets/app.js',
      'https://cdn.openheaders.io/assets/App.JS',
      'https://openheaders.io/api',
      'https://user@openheaders.io/api/',
      'https://cdn.openheaders.net/r?to=HTTPS://Mentioned.OpenHeaders.IO/A&ref=OpenHeaders.io/API/quote',
    ];
    const missed: string[] = [];
    const idle: string[] = [];
    const scopes: [string, RuleCondition[]][] = [
      ...patterns.map((p): [string, RuleCondition[]] => [p, [urlFilter(p)]]),
      ['a domain', [requestDomains('openheaders.io')]],
      ['a domain with a port', [requestDomains('localhost:8080')]],
      ['a domain and a pattern', [requestDomains('openheaders.io'), urlFilter('/API/quote')]],
      ['a domain and a regex', [requestDomains('openheaders.io'), urlRegex('quote$')]],
      ['a pattern and a regex', [urlFilter('/search'), urlRegex('quote$')]],
    ];
    for (const [pattern, conditions] of scopes) {
      const rule = mockRule(conditions);
      const accepted = urls.filter((url) => doesUrlMatchRule(url, rule));
      if (accepted.length === 0) idle.push(pattern);
      missed.push(...accepted.filter((url) => !pauses(rule, url)).map((url) => `${pattern} -> ${url}`));
    }
    expect(missed).toEqual([]);
    // Every pattern must have been put to the test by at least one URL.
    expect(idle).toEqual([]);
  });

  it('leaves other hosts unpaused', () => {
    const rule = mockRule([urlFilter('api.openheaders.io/quote')]);
    expect(pauses(rule, 'https://cdn.openheaders.io/quote')).toBe(false);
    expect(pauses(rule, 'https://openheaders.io/quote')).toBe(false);
  });

  it('a domain covers its host and subdomains, whatever pattern stands beside it', () => {
    const domainPatterns = [
      { urlPattern: '*://openheaders.io*' },
      { urlPattern: '*://*@openheaders.io*' },
      { urlPattern: '*://*.openheaders.io*' },
    ];
    expect(compileFetchPatterns([mockRule([requestDomains('openheaders.io')])])).toEqual(domainPatterns);
    expect(compileFetchPatterns([mockRule([urlFilter('/api'), requestDomains('openheaders.io')])])).toEqual(
      domainPatterns,
    );
  });

  it('skips standard-tier rules (header / a mock confined to xhr)', () => {
    const header: Rule = {
      ...base,
      type: 'header',
      conditions: [urlFilter('*://openheaders.io/*')],
      action: { requestHeaders: [], responseHeaders: [] },
    };
    const xhrMock = mockRule([urlFilter('*://api.openheaders.io/x'), resourceTypes('xhr')]);
    expect(compileFetchPatterns([header, xhrMock])).toEqual([]);
  });

  it('falls back to match-all for a debug-tier rule with no glob-able URL condition', () => {
    // resource-types only (no url) → debug-tier, but no url-filter pattern.
    expect(compileFetchPatterns([mockRule([resourceTypes('page')])])).toEqual([{ urlPattern: '*' }]);
    // url-regex only → CDP Fetch has no regex equivalent → match-all.
    expect(compileFetchPatterns([mockRule([urlRegex('.*\\.openheaders\\.io/api')])])).toEqual([{ urlPattern: '*' }]);
    // A regex beside a url-filter: the matcher accepts either one.
    const both = mockRule([urlFilter('api.openheaders.io'), urlRegex('cdn\\.openheaders\\.io')]);
    expect(compileFetchPatterns([both])).toEqual([{ urlPattern: '*' }]);
  });

  it('escapes literal ? and \\ so CDP does not read them as metacharacters', () => {
    expect(compileFetchPatterns([mockRule([urlFilter('|*://1/1?2=3\\4')])])).toEqual([
      { urlPattern: '*://1/1\\?2=3\\\\4*' },
    ]);
  });

  it('de-duplicates identical patterns across rules', () => {
    const a = mockRule([urlFilter('|https://api.openheaders.io/v1/')]);
    const b = mockRule([urlFilter('|https://api.openheaders.io/v1/', '|https://api.openheaders.io/')]);
    expect(compileFetchPatterns([a, b])).toEqual([
      { urlPattern: 'https://api.openheaders.io/*1/*' },
      { urlPattern: 'https://api.openheaders.io/*' },
    ]);
  });

  it('returns no patterns for an empty rule set', () => {
    expect(compileFetchPatterns([])).toEqual([]);
  });
});
