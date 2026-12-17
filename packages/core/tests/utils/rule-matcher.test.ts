import { describe, expect, it } from 'vitest';
import type { HeaderRule, RuleCondition } from '../../src/types/rule';
import {
  compilePatternToRegexSource,
  compileRuleForInjection,
  doesHostMatchDomains,
  doesInitiatorMatchRule,
  doesMethodMatchRule,
  doesResourceTypeMatchRule,
  doesResponseHeaderMatchRule,
  doesUrlMatchRule,
  formatUrlPattern,
  getRuleRequestDomains,
  getRuleUrlPatterns,
  hasUrlScope,
  isResponseGatedRule,
  isUrlDomainExcluded,
  matchRuleUrl,
  normalizeUrlFilter,
} from '../../src/utils/rule-matcher';

// ── formatUrlPattern ─────────────────────────────────────────────

describe('formatUrlPattern', () => {
  it('adds wildcard protocol and path to bare domain', () => {
    expect(formatUrlPattern('openheaders.io')).toBe('*://openheaders.io/*');
  });

  it('preserves explicit protocol', () => {
    expect(formatUrlPattern('https://openheaders.io')).toBe('https://openheaders.io/*');
  });

  it('preserves explicit path when present', () => {
    expect(formatUrlPattern('https://openheaders.io/api')).toBe('https://openheaders.io/api');
  });

  it('handles wildcard subdomain', () => {
    expect(formatUrlPattern('*.openheaders.io')).toBe('*://*.openheaders.io/*');
  });

  it('handles localhost with port', () => {
    expect(formatUrlPattern('localhost:3000')).toBe('*://localhost:3000/*');
  });

  it('passes match-all through unchanged', () => {
    expect(formatUrlPattern('*')).toBe('*');
  });

  it('trims whitespace', () => {
    expect(formatUrlPattern('  openheaders.io  ')).toBe('*://openheaders.io/*');
  });
});

// ── compilePatternToRegexSource ──────────────────────────────────

describe('compilePatternToRegexSource', () => {
  it('returns null for match-all', () => {
    expect(compilePatternToRegexSource('*')).toBeNull();
  });

  it('compiles bare domain to prefix-anchored regex', () => {
    const src = compilePatternToRegexSource('openheaders.io');
    expect(src).toBeTruthy();
    const re = new RegExp(src!, 'i');
    expect(re.test('https://openheaders.io/anything')).toBe(true);
    expect(re.test('http://openheaders.io/')).toBe(true);
    expect(re.test('https://evil.com/openheaders.io')).toBe(false);
  });

  it('compiles wildcard subdomain pattern', () => {
    const src = compilePatternToRegexSource('*.openheaders.io');
    const re = new RegExp(src!, 'i');
    expect(re.test('https://api.openheaders.io/v2')).toBe(true);
    expect(re.test('https://openheaders.io/')).toBe(false);
  });

  it('compiles explicit urlFilter pattern', () => {
    const src = compilePatternToRegexSource('*://openheaders.io/*');
    const re = new RegExp(src!, 'i');
    expect(re.test('https://openheaders.io/manifest.json')).toBe(true);
    expect(re.test('http://openheaders.io/')).toBe(true);
    expect(re.test('https://api.openheaders.io/')).toBe(false);
  });

  it('is case-insensitive via the i flag', () => {
    const src = compilePatternToRegexSource('openheaders.io');
    const re = new RegExp(src!, 'i');
    expect(re.test('HTTPS://OpenHeaders.io/')).toBe(true);
  });

  it('compiles a path fragment as an unanchored substring (Chrome urlFilter parity)', () => {
    const src = compilePatternToRegexSource('/api/echo');
    const re = new RegExp(src!, 'i');
    expect(re.test('http://openheaders.io/api/echo')).toBe(true);
    expect(re.test('https://openheaders.io/api/echo?x=1')).toBe(true);
    expect(re.test('https://openheaders.io/api/other')).toBe(false);
  });

  it('expands wildcards inside a path fragment', () => {
    const src = compilePatternToRegexSource('/api/*/echo');
    const re = new RegExp(src!, 'i');
    expect(re.test('https://openheaders.io/api/v2/echo')).toBe(true);
    expect(re.test('https://openheaders.io/api/echo')).toBe(false);
  });
});

// ── normalizeUrlFilter ───────────────────────────────────────────

describe('normalizeUrlFilter', () => {
  it('returns null for match-all', () => {
    expect(normalizeUrlFilter(' * ')).toBeNull();
  });

  it('lowercases, fills in the scheme and drops a default port', () => {
    expect(normalizeUrlFilter('OpenHeaders.io:443/Api')).toEqual({
      urlFilter: '*://openheaders.io/api',
      anchored: true,
    });
  });

  it('re-emits an IDN host in punycode', () => {
    expect(normalizeUrlFilter('bücher.openheaders.io')).toEqual({
      urlFilter: '*://xn--bcher-kva.openheaders.io/*',
      anchored: true,
    });
  });

  it('keeps a path fragment as it is, unanchored', () => {
    expect(normalizeUrlFilter('/Api/echo')).toEqual({ urlFilter: '/api/echo', anchored: false });
  });
});

// ── Rule conditions → URL parts ──────────────────────────────────

const baseRule: Omit<HeaderRule, 'conditions'> = {
  schemaVersion: 5,
  uid: 'x1',
  path: 'rules/col-abc1/rule-x1',
  name: 'T',
  type: 'header',
  enabled: true,
  action: {
    requestHeaders: [{ uid: 'hmd00001', operation: 'override', headerName: 'X', value: 'y' }],
    responseHeaders: [],
  },
};

const filter = (...values: string[]): RuleCondition => ({ uid: 'cnd-uf', type: 'url-filter', values });
const regex = (...values: string[]): RuleCondition => ({ uid: 'cnd-rx', type: 'url-regex', values });
const domains = (...values: string[]): RuleCondition => ({ uid: 'cnd-rd', type: 'request-domains', values });
const notDomains = (...values: string[]): RuleCondition => ({
  uid: 'cnd-xd',
  type: 'exclude-request-domains',
  values,
});
const methods = (...values: string[]): RuleCondition => ({ uid: 'cnd-rm', type: 'request-methods', values });

describe('getRuleUrlPatterns / getRuleRequestDomains', () => {
  it('lists url-filter and url-regex values as authored, without blanks', () => {
    const conditions = [filter('*://openheaders.io/*', '  '), regex('^https://openheaders\\.io/'), methods('GET')];
    expect(getRuleUrlPatterns({ conditions })).toEqual([
      { pattern: '*://openheaders.io/*', kind: 'url-filter' },
      { pattern: '^https://openheaders\\.io/', kind: 'url-regex' },
    ]);
  });

  it('keeps domains apart from the patterns, in the form that reaches Chrome', () => {
    const conditions = [domains('*.OpenHeaders.io', 'https://openheaders.dev:8443', '')];
    expect(getRuleUrlPatterns({ conditions })).toEqual([]);
    expect(getRuleRequestDomains({ conditions })).toEqual(['openheaders.io', 'openheaders.dev']);
  });

  it('hasUrlScope: a pattern or a domain scopes the rule, an excluded domain does not', () => {
    expect(hasUrlScope({ conditions: [filter('/api')] })).toBe(true);
    expect(hasUrlScope({ conditions: [domains('openheaders.io')] })).toBe(true);
    expect(hasUrlScope({ conditions: [notDomains('openheaders.io'), methods('GET')] })).toBe(false);
  });
});

// ── matchRuleUrl / doesUrlMatchRule ──────────────────────────────

describe('matchRuleUrl', () => {
  const match = (url: string, ...conditions: RuleCondition[]): string | null => matchRuleUrl(url, { conditions });

  it('names the value that admitted the URL', () => {
    expect(match('https://openheaders.io/b', filter('/a', '/b'))).toBe('/b');
    expect(match('https://openheaders.io/b', regex('/b$'))).toBe('/b$');
    expect(match('https://openheaders.io/b', domains('openheaders.dev', 'openheaders.io'))).toBe('openheaders.io');
    expect(match('https://openheaders.io/b', filter('/b'), domains('openheaders.io'))).toBe('/b');
  });

  it('a pattern AND a domain must both match', () => {
    const rule = [filter('/api/quote'), domains('openheaders.io')];
    expect(match('https://openheaders.io/api/quote', ...rule)).toBe('/api/quote');
    expect(match('https://openheaders.io/other', ...rule)).toBeNull();
    expect(match('https://openheaders.dev/api/quote', ...rule)).toBeNull();
  });

  it('a regex AND a domain must both match, anchored or not, with an alternation', () => {
    const rule = [regex('^https://api|/quote$'), domains('openheaders.io')];
    expect(match('https://api.openheaders.io/x', ...rule)).not.toBeNull();
    expect(match('http://openheaders.io/quote', ...rule)).not.toBeNull();
    expect(match('http://openheaders.io/x', ...rule)).toBeNull();
    expect(match('https://api.openheaders.dev/quote', ...rule)).toBeNull();
  });

  it('a domain takes its subdomains on every port, and no look-alike', () => {
    const rule = domains('openheaders.io');
    expect(match('https://openheaders.io/', rule)).not.toBeNull();
    expect(match('http://deep.app.openheaders.io:8080/x', rule)).not.toBeNull();
    expect(match('wss://stream.openheaders.io/feed', rule)).not.toBeNull();
    expect(match('https://evilopenheaders.io/', rule)).toBeNull();
    expect(match('https://openheaders.io.evil.dev/', rule)).toBeNull();
    expect(match('https://evil.dev/?next=https://openheaders.io/', rule)).toBeNull();
    expect(match('https://evil.dev/openheaders.io/', rule)).toBeNull();
  });

  it('an excluded domain rejects, beside a pattern or a domain', () => {
    const cdn = notDomains('cdn.openheaders.io');
    expect(match('https://cdn.openheaders.io/a', domains('openheaders.io'), cdn)).toBeNull();
    expect(match('https://x.cdn.openheaders.io/a', filter('/a'), cdn)).toBeNull();
    expect(match('https://api.openheaders.io/a', domains('openheaders.io'), cdn)).not.toBeNull();
    expect(match('https://api.openheaders.io/a', filter('/a'), cdn)).not.toBeNull();
  });

  it('a raw domain value means what its cleaned form means', () => {
    for (const raw of ['*.openheaders.io', 'https://openheaders.io', 'openheaders.io:3000', 'OpenHeaders.io']) {
      expect(match('https://openheaders.io/', domains(raw)), raw).toBe('openheaders.io');
      expect(match('https://api.openheaders.io/', domains(raw)), raw).toBe('openheaders.io');
    }
    expect(match('https://xn--bcher-kva.openheaders.io/', domains('bücher.openheaders.io'))).not.toBeNull();
  });

  it('takes no URL without URL conditions, nor on a regex that does not compile', () => {
    expect(match('https://openheaders.io/', methods('GET'))).toBeNull();
    expect(match('https://openheaders.io/', notDomains('openheaders.dev'))).toBeNull();
    expect(match('https://openheaders.io/', regex('[unclosed'))).toBeNull();
    expect(match('https://openheaders.io/', regex('[unclosed'), domains('openheaders.io'))).toBeNull();
  });

  it('doesUrlMatchRule is its boolean form', () => {
    const conditions = [domains('openheaders.io')];
    expect(doesUrlMatchRule('https://api.openheaders.io/', { conditions })).toBe(true);
    expect(doesUrlMatchRule('https://openheaders.dev/', { conditions })).toBe(false);
  });

  it('an edited rule is judged by its new conditions', () => {
    const rule: HeaderRule = { ...baseRule, conditions: [filter('/a')] };
    expect(doesUrlMatchRule('https://openheaders.io/b', rule)).toBe(false);
    expect(doesUrlMatchRule('https://openheaders.io/b', { ...rule, conditions: [filter('/b')] })).toBe(true);
  });
});

describe('isUrlDomainExcluded', () => {
  it('covers the excluded domain and its subdomains', () => {
    const conditions = [notDomains('openheaders.io')];
    expect(isUrlDomainExcluded('https://openheaders.io/x', { conditions })).toBe(true);
    expect(isUrlDomainExcluded('https://api.openheaders.io/x', { conditions })).toBe(true);
    expect(isUrlDomainExcluded('https://openheaders.dev/x', { conditions })).toBe(false);
  });
});

// ── compileRuleForInjection ──────────────────────────────────────

describe('compileRuleForInjection', () => {
  it('returns regex sources that match the authored URL', () => {
    const rule: HeaderRule = {
      ...baseRule,
      conditions: [{ uid: 'cnd00012', type: 'url-filter', values: ['*://openheaders.io/*'] }],
    };
    const sources = compileRuleForInjection(rule);
    expect(sources).toHaveLength(1);
    const re = new RegExp(sources[0]!, 'i');
    expect(re.test('https://openheaders.io/manifest.json')).toBe(true);
  });

  it('returns empty array for rules without URL conditions (drafts)', () => {
    const rule: HeaderRule = {
      ...baseRule,
      conditions: [{ uid: 'cnd00013', type: 'request-methods', values: ['GET'] }],
    };
    expect(compileRuleForInjection(rule)).toEqual([]);
  });

  it('passes url-regex through as-authored', () => {
    const rule: HeaderRule = {
      ...baseRule,
      conditions: [{ uid: 'cnd00014', type: 'url-regex', values: ['^https://openheaders\\.io/api/.*$'] }],
    };
    const sources = compileRuleForInjection(rule);
    expect(sources).toEqual(['^https://openheaders\\.io/api/.*$']);
  });

  it('carries the whole decision: any one source matching means the rule takes the URL', () => {
    const conditions = [filter('/a', '/b'), domains('openheaders.io'), notDomains('cdn.openheaders.io')];
    const sources = compileRuleForInjection({ conditions });
    expect(sources).toHaveLength(2);
    const takes = (url: string): boolean => sources.some((s) => new RegExp(s, 'i').test(url));
    for (const url of [
      'https://openheaders.io/a',
      'https://api.openheaders.io/B',
      'https://openheaders.io/c',
      'https://cdn.openheaders.io/a',
      'https://openheaders.dev/a',
    ]) {
      expect(takes(url), url).toBe(doesUrlMatchRule(url, { conditions }));
    }
    expect(takes('https://api.openheaders.io/B')).toBe(true);
    expect(takes('https://openheaders.dev/a')).toBe(false);
  });

  it('leaves out a regex that does not compile — one would break the whole page script', () => {
    expect(compileRuleForInjection({ conditions: [regex('[unclosed', '/ok$')] })).toEqual(['/ok$']);
  });

  it('uses ".*" as the regex source for match-all patterns', () => {
    const rule: HeaderRule = {
      ...baseRule,
      conditions: [{ uid: 'cnd00016', type: 'url-filter', values: ['*'] }],
    };
    const sources = compileRuleForInjection(rule);
    expect(sources).toEqual(['.*']);
  });

  it('handles the real-world delay-rule case that previously broke', () => {
    // This is the regression test for the bug that drove the refactor:
    // rule stored as url-filter '*://github.com/*' was yielding empty
    // patterns via the old extractPatterns → scripts never matched.
    const rule: HeaderRule = {
      ...baseRule,
      conditions: [{ uid: 'cnd00017', type: 'url-filter', values: ['*://github.com/*'] }],
    };
    const sources = compileRuleForInjection(rule);
    expect(sources).toHaveLength(1);
    const re = new RegExp(sources[0]!, 'i');
    expect(re.test('https://github.com/manifest.json')).toBe(true);
    expect(re.test('https://github.com/')).toBe(true);
    expect(re.test('https://api.github.com/')).toBe(false);
  });
});

// ── doesMethodMatchRule ──────────────────────────────────────────

describe('doesMethodMatchRule', () => {
  const withConditions = (conditions: HeaderRule['conditions']): HeaderRule => ({ ...baseRule, conditions });

  it('matches every method when the rule has no method condition', () => {
    const rule = withConditions([{ uid: 'cnd00101', type: 'url-filter', values: ['*://openheaders.io/*'] }]);
    expect(doesMethodMatchRule('GET', rule)).toBe(true);
    expect(doesMethodMatchRule('POST', rule)).toBe(true);
  });

  it('request-methods: only listed methods match, case-insensitively', () => {
    const rule = withConditions([{ uid: 'cnd00102', type: 'request-methods', values: ['POST'] }]);
    expect(doesMethodMatchRule('POST', rule)).toBe(true);
    expect(doesMethodMatchRule('post', rule)).toBe(true);
    expect(doesMethodMatchRule('GET', rule)).toBe(false);
  });

  it('exclude-request-methods: listed methods reject', () => {
    const rule = withConditions([{ uid: 'cnd00103', type: 'exclude-request-methods', values: ['POST'] }]);
    expect(doesMethodMatchRule('GET', rule)).toBe(true);
    expect(doesMethodMatchRule('POST', rule)).toBe(false);
  });

  it('conditions AND together', () => {
    const rule = withConditions([
      { uid: 'cnd00104', type: 'request-methods', values: ['GET', 'POST'] },
      { uid: 'cnd00105', type: 'exclude-request-methods', values: ['POST'] },
    ]);
    expect(doesMethodMatchRule('GET', rule)).toBe(true);
    expect(doesMethodMatchRule('POST', rule)).toBe(false);
    expect(doesMethodMatchRule('PUT', rule)).toBe(false);
  });

  it('an empty or blank method matches (no evidence to gate on)', () => {
    const rule = withConditions([{ uid: 'cnd00106', type: 'request-methods', values: ['POST'] }]);
    expect(doesMethodMatchRule('', rule)).toBe(true);
    expect(doesMethodMatchRule('  ', rule)).toBe(true);
  });
});

// ── doesResourceTypeMatchRule ────────────────────────────────────

describe('doesResourceTypeMatchRule', () => {
  const withConditions = (conditions: HeaderRule['conditions']): HeaderRule => ({ ...baseRule, conditions });

  it('matches every type when the rule has no resource-type condition', () => {
    const rule = withConditions([{ uid: 'cnd00107', type: 'url-filter', values: ['*://openheaders.io/*'] }]);
    expect(doesResourceTypeMatchRule('image', rule)).toBe(true);
    expect(doesResourceTypeMatchRule('xmlhttprequest', rule)).toBe(true);
  });

  it('resource-types: maps model vocab to DNR vocab (xhr → xmlhttprequest)', () => {
    const rule = withConditions([{ uid: 'cnd00108', type: 'resource-types', values: ['xhr'] }]);
    expect(doesResourceTypeMatchRule('xmlhttprequest', rule)).toBe(true);
    expect(doesResourceTypeMatchRule('image', rule)).toBe(false);
  });

  it('resource-types: only listed types match', () => {
    const rule = withConditions([{ uid: 'cnd00109', type: 'resource-types', values: ['image'] }]);
    expect(doesResourceTypeMatchRule('image', rule)).toBe(true);
    expect(doesResourceTypeMatchRule('xmlhttprequest', rule)).toBe(false);
    expect(doesResourceTypeMatchRule('sub_frame', rule)).toBe(false);
  });

  it('exclude-resource-types: listed types reject', () => {
    const rule = withConditions([{ uid: 'cnd00110', type: 'exclude-resource-types', values: ['xhr'] }]);
    expect(doesResourceTypeMatchRule('xmlhttprequest', rule)).toBe(false);
    expect(doesResourceTypeMatchRule('image', rule)).toBe(true);
  });

  it('values already in DNR vocab pass through unmapped', () => {
    const rule = withConditions([{ uid: 'cnd00111', type: 'resource-types', values: ['xmlhttprequest'] }]);
    expect(doesResourceTypeMatchRule('xmlhttprequest', rule)).toBe(true);
  });

  it('model "page" gates on main_frame', () => {
    const rule = withConditions([{ uid: 'cnd00112', type: 'resource-types', values: ['page'] }]);
    expect(doesResourceTypeMatchRule('main_frame', rule)).toBe(true);
    expect(doesResourceTypeMatchRule('sub_frame', rule)).toBe(false);
  });
});

// ── doesInitiatorMatchRule ───────────────────────────────────────

describe('doesInitiatorMatchRule', () => {
  const withConditions = (conditions: HeaderRule['conditions']): HeaderRule => ({ ...baseRule, conditions });

  it('matches every initiator when the rule has no initiator condition', () => {
    const rule = withConditions([{ uid: 'cnd00205', type: 'url-filter', values: ['*://*/api/*'] }]);
    expect(doesInitiatorMatchRule('openheaders.io', rule)).toBe(true);
  });

  it('initiator-domains: only listed initiators match (subdomains included)', () => {
    const rule = withConditions([{ uid: 'cnd00206', type: 'initiator-domains', values: ['openheaders.io'] }]);
    expect(doesInitiatorMatchRule('openheaders.io', rule)).toBe(true);
    expect(doesInitiatorMatchRule('app.openheaders.io', rule)).toBe(true);
    expect(doesInitiatorMatchRule('openheaders.dev', rule)).toBe(false);
  });

  it('exclude-initiator-domains: listed initiators reject', () => {
    const rule = withConditions([{ uid: 'cnd00207', type: 'exclude-initiator-domains', values: ['openheaders.io'] }]);
    expect(doesInitiatorMatchRule('openheaders.io', rule)).toBe(false);
    expect(doesInitiatorMatchRule('openheaders.dev', rule)).toBe(true);
  });
});

// ── doesHostMatchDomains ─────────────────────────────────────────

describe('doesHostMatchDomains', () => {
  it('matches the domain itself', () => {
    expect(doesHostMatchDomains('openheaders.io', ['openheaders.io'])).toBe(true);
  });

  it('matches subdomains (DNR initiatorDomains semantics)', () => {
    expect(doesHostMatchDomains('app.openheaders.io', ['openheaders.io'])).toBe(true);
    expect(doesHostMatchDomains('deep.app.openheaders.io', ['openheaders.io'])).toBe(true);
  });

  it('does not match suffix overlaps that are not subdomains', () => {
    expect(doesHostMatchDomains('evilopenheaders.io', ['openheaders.io'])).toBe(false);
  });

  it('does not match unrelated hosts', () => {
    expect(doesHostMatchDomains('api.openheaders.dev', ['openheaders.io'])).toBe(false);
  });

  it('is case-insensitive on both sides', () => {
    expect(doesHostMatchDomains('App.OpenHeaders.IO', ['openheaders.io'])).toBe(true);
    expect(doesHostMatchDomains('app.openheaders.io', ['OpenHeaders.IO'])).toBe(true);
  });

  it('matches any entry in the list', () => {
    expect(doesHostMatchDomains('test.openheaders.io', ['openheaders.dev', 'openheaders.io'])).toBe(true);
  });

  it('ignores empty and whitespace-only entries', () => {
    expect(doesHostMatchDomains('openheaders.io', ['', '  '])).toBe(false);
    expect(doesHostMatchDomains('openheaders.io', [' openheaders.io '])).toBe(true);
  });

  it('returns false for an empty domain list', () => {
    expect(doesHostMatchDomains('openheaders.io', [])).toBe(false);
  });
});

// ── isResponseGatedRule / doesResponseHeaderMatchRule ────────────

describe('isResponseGatedRule', () => {
  const withConditions = (conditions: HeaderRule['conditions']): HeaderRule => ({ ...baseRule, conditions });

  it('false without any response-header condition', () => {
    const rule = withConditions([{ uid: 'cnd00301', type: 'url-filter', values: ['*://openheaders.io/*'] }]);
    expect(isResponseGatedRule(rule)).toBe(false);
  });

  it('true for response-header and exclude-response-header rows', () => {
    expect(
      isResponseGatedRule(
        withConditions([{ uid: 'cnd00302', type: 'response-header', headerName: 'X-OH-Echo', values: [] }]),
      ),
    ).toBe(true);
    expect(
      isResponseGatedRule(
        withConditions([{ uid: 'cnd00303', type: 'exclude-response-header', headerName: 'X-OH-Echo', values: [] }]),
      ),
    ).toBe(true);
  });

  it('a row without a header name is unconfigured and does not gate', () => {
    const rule = withConditions([
      { uid: 'cnd00304', type: 'response-header', values: ['true'] },
      { uid: 'cnd00305', type: 'exclude-response-header', headerName: '   ', values: [] },
    ]);
    expect(isResponseGatedRule(rule)).toBe(false);
  });
});

describe('doesResponseHeaderMatchRule', () => {
  const withConditions = (conditions: HeaderRule['conditions']): HeaderRule => ({ ...baseRule, conditions });
  const headers = (...pairs: [string, string][]) => pairs.map(([name, value]) => ({ name, value }));

  it('matches every response when the rule has no response-header condition', () => {
    const rule = withConditions([{ uid: 'cnd00310', type: 'url-filter', values: ['*://openheaders.io/*'] }]);
    expect(doesResponseHeaderMatchRule(headers(['Content-Type', 'text/html']), rule)).toBe(true);
    expect(doesResponseHeaderMatchRule([], rule)).toBe(true);
  });

  it('presence-only row (no values) matches when the header exists', () => {
    const rule = withConditions([{ uid: 'cnd00311', type: 'response-header', headerName: 'X-OH-Echo', values: [] }]);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'true']), rule)).toBe(true);
    expect(doesResponseHeaderMatchRule(headers(['Content-Type', 'text/html']), rule)).toBe(false);
  });

  it('header names compare case-insensitively', () => {
    const rule = withConditions([{ uid: 'cnd00312', type: 'response-header', headerName: 'x-oh-echo', values: [] }]);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'true']), rule)).toBe(true);
  });

  it('values gate on the full header value, case-insensitively', () => {
    const rule = withConditions([
      { uid: 'cnd00313', type: 'response-header', headerName: 'X-OH-Echo', values: ['TRUE'] },
    ]);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'true']), rule)).toBe(true);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'untrue']), rule)).toBe(false);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'nope']), rule)).toBe(false);
  });

  it('multiple values in one row OR together', () => {
    const rule = withConditions([
      { uid: 'cnd00314', type: 'response-header', headerName: 'X-OH-Echo', values: ['nope', 'true'] },
    ]);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'true']), rule)).toBe(true);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'other']), rule)).toBe(false);
  });

  it('value patterns support * (any run) and ? (at most one character)', () => {
    const star = withConditions([
      { uid: 'cnd00315', type: 'response-header', headerName: 'Cache-Control', values: ['*no-store*'] },
    ]);
    expect(doesResponseHeaderMatchRule(headers(['Cache-Control', 'private, no-store']), star)).toBe(true);
    expect(doesResponseHeaderMatchRule(headers(['Cache-Control', 'public']), star)).toBe(false);
    const q = withConditions([{ uid: 'cnd00316', type: 'response-header', headerName: 'X-OH-Echo', values: ['tru?'] }]);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'true']), q)).toBe(true);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'tru']), q)).toBe(true);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'trues']), q)).toBe(false);
  });

  it('any instance of a repeated header can satisfy the value gate', () => {
    const rule = withConditions([
      { uid: 'cnd00317', type: 'response-header', headerName: 'Set-Cookie', values: ['session=*'] },
    ]);
    const hs = headers(['Set-Cookie', 'theme=dark'], ['Set-Cookie', 'session=abc123']);
    expect(doesResponseHeaderMatchRule(hs, rule)).toBe(true);
  });

  it('multiple response-header rows OR together', () => {
    const rule = withConditions([
      { uid: 'cnd00318', type: 'response-header', headerName: 'X-Absent', values: [] },
      { uid: 'cnd00319', type: 'response-header', headerName: 'X-OH-Echo', values: ['true'] },
    ]);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'true']), rule)).toBe(true);
  });

  it('exclude-response-header rejects when the header is present', () => {
    const rule = withConditions([
      { uid: 'cnd00320', type: 'exclude-response-header', headerName: 'X-OH-Echo', values: [] },
    ]);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'true']), rule)).toBe(false);
    expect(doesResponseHeaderMatchRule(headers(['Content-Type', 'text/html']), rule)).toBe(true);
    expect(doesResponseHeaderMatchRule([], rule)).toBe(true);
  });

  it('exclude with values rejects only matching values', () => {
    const rule = withConditions([
      { uid: 'cnd00321', type: 'exclude-response-header', headerName: 'X-OH-Echo', values: ['true'] },
    ]);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'true']), rule)).toBe(false);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'other']), rule)).toBe(true);
  });

  it('include and exclude AND together — exclude wins on both matching', () => {
    const rule = withConditions([
      { uid: 'cnd00322', type: 'response-header', headerName: 'X-OH-Echo', values: [] },
      { uid: 'cnd00323', type: 'exclude-response-header', headerName: 'Cache-Control', values: ['no-store'] },
    ]);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'true']), rule)).toBe(true);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'true'], ['Cache-Control', 'no-store']), rule)).toBe(
      false,
    );
  });

  it('rows without a header name are skipped', () => {
    const rule = withConditions([{ uid: 'cnd00324', type: 'response-header', values: ['true'] }]);
    expect(doesResponseHeaderMatchRule([], rule)).toBe(true);
  });

  it('whitespace-only values collapse to presence-only', () => {
    const rule = withConditions([
      { uid: 'cnd00325', type: 'response-header', headerName: 'X-OH-Echo', values: ['  '] },
    ]);
    expect(doesResponseHeaderMatchRule(headers(['X-OH-Echo', 'anything']), rule)).toBe(true);
  });
});
