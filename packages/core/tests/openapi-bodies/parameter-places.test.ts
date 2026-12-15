/**
 * Where a parameter says a call carries it, by what its text's bodies
 * say: the path, the query and a header in every text; a cookie in a
 * 3.x text, the whole query string in a 3.2 text, and the two places of
 * a body in a 2.0 text, which has no cookie. A parameter that says its
 * type of itself says one of five, a field of a form a file too.
 */

import { describe, expect, it } from 'vitest';
import { openApiBodyRule, openApiOwnTypes, openApiParameterPlaces } from '../../src/openapi-bodies';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

describe('the places a parameter is carried in, by version', () => {
  it('are the path, the query, a header and a cookie in a 3.0 and a 3.1 text', () => {
    for (const version of [v(3, 0), v(3, 1)]) {
      expect(openApiParameterPlaces(openApiBodyRule(version))).toEqual(['path', 'query', 'header', 'cookie']);
    }
  });

  it('have the whole query string after the query from 3.2 on, and in a text that declares no version', () => {
    const places = ['path', 'query', 'querystring', 'header', 'cookie'];
    expect(openApiParameterPlaces(openApiBodyRule(v(3, 2)))).toEqual(places);
    expect(openApiParameterPlaces(openApiBodyRule(null))).toEqual(places);
  });

  it('have no cookie in a 2.0 text, and the two places of a body last', () => {
    expect(openApiParameterPlaces(openApiBodyRule(v(2, 0)))).toEqual(['path', 'query', 'header', 'formData', 'body']);
  });
});

describe('the types a parameter says of itself', () => {
  it('are five, and a file too for a field of a form', () => {
    const five = ['string', 'number', 'integer', 'boolean', 'array'];
    for (const place of ['path', 'query', 'header', undefined]) expect(openApiOwnTypes(place)).toEqual(five);
    expect(openApiOwnTypes('formData')).toEqual([...five, 'file']);
  });
});
