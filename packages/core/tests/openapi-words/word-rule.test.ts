/**
 * The words a part of an OpenAPI document says that no reader reads
 * apart, by the version its text declares: none before 3.2; from 3.2 on
 * the document's own address, a response's summary, a cookie's own
 * style, encoding by position, a discriminator's default mapping and a
 * schema's kind of XML node. From 3.1 on a schema is written in JSON
 * Schema's own dialect, and says one value and a list of examples.
 */

import { describe, expect, it } from 'vitest';
import {
  OPENAPI_NEWEST_WORD_RULE,
  type OpenApiWordRule,
  openApiCookieStyles,
  openApiSchemaSays,
  openApiWordRule,
} from '../../src/openapi-words';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

const every = (said: boolean, ownDialect = said): OpenApiWordRule => ({
  ownAddress: said,
  responseSummary: said,
  cookieStyle: said,
  positionalEncoding: said,
  defaultMapping: said,
  xmlNodeType: said,
  ownDialect,
});

describe('the words a text says more, by version', () => {
  it('are none before 3.2, but for the dialect a 3.1 text’s schemas are written in', () => {
    for (const version of [v(3, 0), v(3, null), v(2, 0)]) {
      expect(openApiWordRule(version)).toEqual(every(false));
    }
    expect(openApiWordRule(v(3, 1))).toEqual(every(false, true));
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

describe('what a schema says, by its text’s dialect', () => {
  it('is one value and a list of examples from 3.1 on, and neither before', () => {
    for (const keyword of ['const', 'examples']) {
      expect(
        [v(2, 0), v(3, 0), v(3, null)].map((version) => openApiSchemaSays(openApiWordRule(version), keyword)),
      ).toEqual([false, false, false]);
      expect([v(3, 1), v(3, 2)].map((version) => openApiSchemaSays(openApiWordRule(version), keyword))).toEqual([
        true,
        true,
      ]);
      expect(openApiSchemaSays(openApiWordRule(null), keyword)).toBe(true);
    }
  });

  it('is any other keyword in every version’s text', () => {
    for (const keyword of ['type', 'format', 'default', 'enum', 'pattern']) {
      expect(openApiSchemaSays(openApiWordRule(v(2, 0)), keyword)).toBe(true);
    }
  });
});

describe('the ways a cookie’s value is written out', () => {
  it('are the form way alone before 3.2, and the cookie’s own after it from 3.2 on', () => {
    expect(openApiCookieStyles(openApiWordRule(v(3, 1)))).toEqual(['form']);
    expect(openApiCookieStyles(openApiWordRule(v(3, 2)))).toEqual(['form', 'cookie']);
  });
});
