/**
 * A URL Pattern as the browser reads it. What each pattern takes was read off
 * Chrome's own rule engine; the live check that the two agree is
 * `rule-conditions-live.spec.ts` in the extension.
 */

import { describe, expect, it } from 'vitest';
import { hostOf, parseUrlFilter, urlFilterOf, urlPatternRegexSource } from '../../src/utils/url-pattern';

const ADDRESSES = {
  exact: 'http://api.openheaders.io/v1/users',
  query: 'http://api.openheaders.io/v1/users?page=2',
  root: 'http://api.openheaders.io/',
  bare: 'http://openheaders.io/v1/users',
  sub: 'http://eu.api.openheaders.io/v1/users',
  lookalike: 'http://myopenheaders.io/v1/users',
  port: 'http://api.openheaders.io:8081/v1/users',
  caps: 'http://api.openheaders.io/V1/Users',
  mentioned: 'http://cdn.openheaders.net/r?to=api.openheaders.io/v1/users',
  'mentioned whole': 'http://cdn.openheaders.net/r?to=http://api.openheaders.io/v1/users',
} as const;
type Address = keyof typeof ADDRESSES;
const EVERY = Object.keys(ADDRESSES) as Address[];
const not = (...left: Address[]): Address[] => EVERY.filter((name) => !left.includes(name));

const taken = (pattern: string): string[] => {
  const regex = new RegExp(urlPatternRegexSource(pattern), 'i');
  return EVERY.filter((name) => regex.test(ADDRESSES[name]));
};

/** As Chrome 151 answered. */
const MEASURED: [pattern: string, takes: Address[]][] = [
  ['openheaders.io', EVERY],
  ['api.openheaders.io', not('bare', 'lookalike')],
  ['api.openheaders.io/v1', not('root', 'bare', 'lookalike', 'port')],
  ['openheaders.io/v1', not('root', 'port')],
  ['*.openheaders.io', not('bare', 'lookalike')],
  ['*://api.openheaders.io/*', ['exact', 'query', 'root', 'caps', 'mentioned whole']],
  ['*://*.openheaders.io/*', not('bare', 'lookalike', 'port')],
  ['http://api.openheaders.io', ['exact', 'query', 'root', 'port', 'caps', 'mentioned whole']],
  ['http*://api.openheaders.io/v1/*', ['exact', 'query', 'caps', 'mentioned whole']],
  ['v1/users', not('root')],
  ['openheaders', EVERY],
  ['users*page', ['query']],
  ['?page=2', ['query']],
  ['*page=2*', ['query']],
  ['api.*.io', not('bare', 'lookalike')],
  ['API.OpenHeaders.io/V1', not('root', 'bare', 'lookalike', 'port')],
  ['api.openheaders.io:8081', ['port']],
  ['*', EVERY],
  ['||openheaders.io', not('lookalike', 'mentioned', 'mentioned whole')],
  ['||openheaders.io^', not('lookalike', 'mentioned', 'mentioned whole')],
  ['||api.openheaders.io/v1', ['exact', 'query', 'sub', 'caps']],
  ['||io^', not('mentioned', 'mentioned whole')],
  ['||users', []],
  ['|http://api.openheaders.io', ['exact', 'query', 'root', 'port', 'caps']],
  ['|http://api.openheaders.io/v1/users|', ['exact', 'caps']],
  ['|users', []],
  ['|*users|', not('query', 'root')],
  ['users|', not('query', 'root')],
  ['users^|', not('query', 'root')],
  ['users|x', []],
  ['/v1/users^', not('root')],
  ['api.openheaders.io^v1', not('root', 'bare', 'lookalike', 'port')],
  ['users^^', []],
  ['users^*', not('root')],
  ['users^*^', ['query']],
  ['|', EVERY],
  ['||', EVERY],
  ['^', EVERY],
  ['*|', EVERY],
];

describe('urlPatternRegexSource', () => {
  it.each(MEASURED)('%s takes what Chrome takes', (pattern, takes) => {
    expect(taken(pattern)).toEqual(takes);
  });

  it('a letter, a digit and _ - . % separate nothing', () => {
    const regex = new RegExp(urlPatternRegexSource('/a^'), 'i');
    for (const after of ['b', '1', '_', '-', '.', '%20'])
      expect(regex.test(`http://openheaders.io/a${after}`)).toBe(false);
    for (const after of ['', '/', '?x', ':', '=']) expect(regex.test(`http://openheaders.io/a${after}`)).toBe(true);
  });

  it('reads the signs of a regex as letters', () => {
    const regex = new RegExp(urlPatternRegexSource('/a.b+(c)[d]$\\'), 'i');
    expect(regex.test('http://openheaders.io/a.b+(c)[d]$\\')).toBe(true);
    expect(regex.test('http://openheaders.io/axbb(c)d')).toBe(false);
  });
});

describe('urlFilterOf', () => {
  it.each([
    'openheaders.io',
    '*://API.openheaders.io/*',
    '/v1/',
    '||openheaders.io^',
    '|http://openheaders.io/a|',
    '*',
    '?a=1',
  ])('gives the browser %s as typed', (pattern) => {
    expect(urlFilterOf(`  ${pattern} `)).toBe(pattern);
  });

  it.each([
    // An address never shows its scheme's own port.
    ['api.openheaders.io:80/v1', 'api.openheaders.io/v1'],
    ['*://api.openheaders.io:443/v1', '*://api.openheaders.io/v1'],
    ['||api.openheaders.io:443^', '||api.openheaders.io^'],
    ['https://api.openheaders.io:443', 'https://api.openheaders.io/'],
    ['https://api.openheaders.io:80/', 'https://api.openheaders.io:80/'],
    ['api.openheaders.io:8080/', 'api.openheaders.io:8080/'],
    ['/to:80/', '/to:80/'],
    // Nor a letter outside ASCII.
    ['*.bücher.openheaders.io/straße', '*.xn--bcher-kva.openheaders.io/stra%C3%9Fe'],
    ['||bücher.openheaders.io^', '||xn--bcher-kva.openheaders.io^'],
    ['/bücher^', '/b%C3%BCcher^'],
    // What the browser refuses, and would refuse every other rule with.
    ['||*openheaders.io', '*openheaders.io'],
    ['', '*'],
  ])('%s becomes %s', (pattern, filter) => {
    expect(urlFilterOf(pattern)).toBe(filter);
    expect(urlFilterOf(filter)).toBe(filter);
  });

  it('half a character is no reason to fail', () => {
    expect(urlFilterOf('/a\uD800')).toBe('/a%EF%BF%BD');
  });
});

describe('parseUrlFilter', () => {
  it('takes a filter apart', () => {
    expect(parseUrlFilter('||openheaders.io^')).toEqual({ start: 'host', text: 'openheaders.io^', isWholeEnd: false });
    expect(parseUrlFilter('|http://a/|')).toEqual({ start: 'address', text: 'http://a/', isWholeEnd: true });
    expect(parseUrlFilter('*://openheaders.io/*')).toEqual({
      start: 'anywhere',
      text: '://openheaders.io/',
      isWholeEnd: false,
    });
  });
});

describe('hostOf', () => {
  it('is the host as an address carries it, or null for what is no bare host', () => {
    expect(hostOf('API.openheaders.io')).toBe('api.openheaders.io');
    expect(hostOf('bücher.openheaders.io')).toBe('xn--bcher-kva.openheaders.io');
    for (const value of ['openheaders.io/v1', 'openheaders.io:8080', 'a@openheaders.io', '']) {
      expect(hostOf(value)).toBeNull();
    }
  });
});
