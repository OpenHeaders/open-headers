/**
 * A parameter of an OpenAPI document that is the whole query string of
 * a call, by the version its text declares: from 3.2 on a parameter
 * says so by its place and says its value under a content type; a call
 * has one, said one way, and what stands against that is a fault of the
 * list that writes it. Before 3.2 no parameter is one.
 */

import { describe, expect, it } from 'vitest';
import {
  OPENAPI_NEWEST_BODY_RULE,
  openApiBodyRule,
  openApiQueryIsForm,
  openApiWholeQuery,
  openApiWholeQueryContent,
  openApiWholeQueryFaults,
  openApiWholeQueryPlace,
} from '../../src/openapi-bodies';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

const rule32 = openApiBodyRule(v(3, 2));
const rule31 = openApiBodyRule(v(3, 1));

const FORM = { 'application/x-www-form-urlencoded': { schema: { type: 'object' } } };
const FILTER = { name: 'filter', in: 'querystring', content: FORM };
const RAW = { name: 'raw', in: 'querystring', content: { 'application/json': {} } };
const Q = { name: 'q', in: 'query' };
const PAGE = { name: 'page', in: 'query' };

describe('whether a parameter can be the whole query string, by version', () => {
  it('is not so before 3.2', () => {
    for (const version of [v(3, 0), v(3, 1), v(3, null), v(2, 0)]) {
      expect(openApiBodyRule(version).wholeQuery).toBe(false);
    }
    expect(openApiWholeQuery(rule31, FILTER)).toBe(false);
    expect(openApiWholeQueryPlace(rule31, 'querystring')).toBe(false);
  });

  it('is so from 3.2 on, and in a text that declares no version', () => {
    for (const version of [v(3, 2), v(3, 3), v(4, 0)]) {
      expect(openApiBodyRule(version).wholeQuery).toBe(true);
    }
    expect(OPENAPI_NEWEST_BODY_RULE.wholeQuery).toBe(true);
    expect(openApiBodyRule(null).wholeQuery).toBe(true);
  });
});

describe('a parameter that is the whole query string', () => {
  it('is one that says the place of it, with a name or with none', () => {
    expect(openApiWholeQuery(rule32, FILTER)).toBe(true);
    expect(openApiWholeQuery(rule32, { in: 'querystring' })).toBe(true);
    expect(openApiWholeQueryPlace(rule32, 'querystring')).toBe(true);
  });

  it('is no parameter carried by its name, and no value that is no parameter', () => {
    expect(openApiWholeQuery(rule32, Q)).toBe(false);
    expect(openApiWholeQuery(rule32, undefined)).toBe(false);
    expect(openApiWholeQuery(rule32, 'querystring')).toBe(false);
    expect(openApiWholeQueryPlace(rule32, 'query')).toBe(false);
    expect(openApiWholeQueryPlace(rule32, undefined)).toBe(false);
  });

  it('says its value in the first content type it is offered in', () => {
    expect(openApiWholeQueryContent(FILTER)).toEqual({
      mediaType: 'application/x-www-form-urlencoded',
      entry: { schema: { type: 'object' } },
    });
    expect(
      openApiWholeQueryContent({ in: 'querystring', content: { 'text/plain': 1, 'application/json': 2 } }),
    ).toEqual({ mediaType: 'text/plain', entry: 1 });
  });

  it('says its value in none where it writes no content type', () => {
    expect(openApiWholeQueryContent({ in: 'querystring' })).toBeUndefined();
    expect(openApiWholeQueryContent({ in: 'querystring', content: {} })).toBeUndefined();
    expect(openApiWholeQueryContent({ in: 'querystring', content: 'application/json' })).toBeUndefined();
    expect(openApiWholeQueryContent(undefined)).toBeUndefined();
  });

  it('is names and values where its content type is a form’s, and in no other', () => {
    expect(openApiQueryIsForm('application/x-www-form-urlencoded')).toBe(true);
    expect(openApiQueryIsForm('Application/X-WWW-Form-Urlencoded')).toBe(true);
    for (const type of ['application/json', 'text/plain', 'multipart/form-data', 'application/jsonpath']) {
      expect(openApiQueryIsForm(type)).toBe(false);
    }
  });
});

describe('what a whole query string says that the format has it not', () => {
  it('is nothing for one that stands alone and says its value under a content type', () => {
    expect(openApiWholeQueryFaults(rule32, [FILTER])).toEqual([]);
    expect(openApiWholeQueryFaults(rule32, [FILTER, { name: 'X-Trace', in: 'header' }])).toEqual([]);
    expect(openApiWholeQueryFaults(rule32, [Q, PAGE])).toEqual([]);
  });

  it('is the keywords it says its value by a named parameter’s way', () => {
    const wrong = { ...FILTER, schema: { type: 'object' }, style: 'form', explode: true, allowReserved: false };
    expect(openApiWholeQueryFaults(rule32, [wrong])).toEqual([
      { kind: 'said-with', at: 0, name: 'filter', keywords: ['schema', 'style', 'explode', 'allowReserved'] },
    ]);
    expect(
      openApiWholeQueryFaults(rule32, [Q, { in: 'header', name: 'h' }, { in: 'querystring', style: 'form' }]),
    ).toEqual([
      { kind: 'said-with', at: 2, keywords: ['style'] },
      { kind: 'beside-query', at: 2, beside: ['q'] },
    ]);
  });

  it('is a second one of a list, said of the later', () => {
    expect(openApiWholeQueryFaults(rule32, [FILTER, RAW])).toEqual([{ kind: 'more-than-one', at: 1, name: 'raw' }]);
  });

  it('is the parameters carried in the query by their names that it stands beside', () => {
    expect(openApiWholeQueryFaults(rule32, [Q, RAW, PAGE])).toEqual([
      { kind: 'beside-query', at: 1, name: 'raw', beside: ['q', 'page'] },
    ]);
  });

  it('counts what the path item shares with an operation, said of what the operation writes', () => {
    // The path item's whole query string is a first: the operation's is a second.
    expect(openApiWholeQueryFaults(rule32, [RAW], [FILTER])).toEqual([{ kind: 'more-than-one', at: 0, name: 'raw' }]);
    // The path item's named parameter stands beside the operation's whole query string.
    expect(openApiWholeQueryFaults(rule32, [FILTER], [Q])).toEqual([
      { kind: 'beside-query', at: 0, name: 'filter', beside: ['q'] },
    ]);
    // The operation's named parameter stands beside the one the path item shares: said of the list, with no item.
    expect(openApiWholeQueryFaults(rule32, [Q], [FILTER])).toEqual([
      { kind: 'beside-query', name: 'filter', beside: ['q'] },
    ]);
  });

  it('counts no parameter of the path item that the operation says again by name and place', () => {
    expect(openApiWholeQueryFaults(rule32, [FILTER], [{ ...FILTER, description: 'the path’s' }])).toEqual([]);
    expect(openApiWholeQueryFaults(rule32, [FILTER, { ...Q, required: true }], [Q])).toEqual([
      { kind: 'beside-query', at: 0, name: 'filter', beside: ['q'] },
    ]);
  });

  it('says nothing of what the path item’s list says by itself: that list is asked of itself', () => {
    expect(openApiWholeQueryFaults(rule32, [], [FILTER, RAW, Q])).toEqual([]);
    expect(openApiWholeQueryFaults(rule32, [{ name: 'X-Trace', in: 'header' }], [FILTER, Q])).toEqual([]);
  });

  it('keeps each item’s place where one of the list leads nowhere', () => {
    expect(openApiWholeQueryFaults(rule32, [undefined, Q, RAW])).toEqual([
      { kind: 'beside-query', at: 2, name: 'raw', beside: ['q'] },
    ]);
  });

  it('is nothing before 3.2', () => {
    expect(openApiWholeQueryFaults(rule31, [Q, { ...RAW, schema: {} }, FILTER], [FILTER])).toEqual([]);
  });
});
