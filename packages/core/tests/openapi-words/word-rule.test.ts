/**
 * The words a part of an OpenAPI document says that no reader reads
 * apart, by the version its text declares: none before 3.2; from 3.2 on
 * the document's own address, a response's summary, a cookie's own
 * style, encoding by position, a discriminator's default mapping and a
 * schema's kind of XML node.
 */

import { describe, expect, it } from 'vitest';
import {
  OPENAPI_NEWEST_WORD_RULE,
  type OpenApiWordRule,
  openApiCookieStyles,
  openApiWordRule,
} from '../../src/openapi-words';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

const every = (said: boolean): OpenApiWordRule => ({
  ownAddress: said,
  responseSummary: said,
  cookieStyle: said,
  positionalEncoding: said,
  defaultMapping: said,
  xmlNodeType: said,
});

describe('the words a text says more, by version', () => {
  it('are none before 3.2', () => {
    for (const version of [v(3, 0), v(3, 1), v(3, null), v(2, 0)]) {
      expect(openApiWordRule(version)).toEqual(every(false));
    }
  });

  it('are all of them from 3.2 on', () => {
    for (const version of [v(3, 2), v(3, 3), v(4, 0)]) {
      expect(openApiWordRule(version)).toEqual(every(true));
    }
  });

  it('are read by the newest rule in a text that declares no version', () => {
    expect(openApiWordRule(null)).toBe(OPENAPI_NEWEST_WORD_RULE);
  });
});

describe('the ways a cookie’s value is written out', () => {
  it('are the form way alone before 3.2, and the cookie’s own after it from 3.2 on', () => {
    expect(openApiCookieStyles(openApiWordRule(v(3, 1)))).toEqual(['form']);
    expect(openApiCookieStyles(openApiWordRule(v(3, 2)))).toEqual(['form', 'cookie']);
  });
});
