/**
 * The names a header of an OpenAPI response is written under.
 *
 * Pins the contract: a header's name is one token of the characters
 * HTTP takes in one, and no other text. The known ones are names all,
 * each once, and none of them is `Content-Type`, which the format reads
 * none of there. The ones a call is likeliest to carry as a parameter
 * are names all, each once, in one order, and none of the three the
 * format reads no parameter of.
 */

import {
  isHttpHeaderName,
  OPENAPI_KNOWN_REQUEST_HEADERS,
  OPENAPI_KNOWN_RESPONSE_HEADERS,
} from '@openheaders/ui/workbench/components/specs/openapi-headers';
import { describe, expect, it } from 'vitest';

describe('a name a header is written under', () => {
  it('is one token of the characters HTTP takes in one', () => {
    for (const name of ['ETag', 'X-Request-Id', 'link', 'x_trace', 'X.Count', '404', "a!#$%&'*+-.^_`|~9"]) {
      expect(isHttpHeaderName(name), name).toBe(true);
    }
  });

  it('is no other text', () => {
    const none = [
      '',
      ' ',
      'Retry After',
      ' ETag',
      'ETag ',
      'X-Count:',
      'a/b',
      'a(b)',
      '"ETag"',
      'É-Tag',
      'a\tb',
      'a,b',
    ];
    for (const text of none) expect(isHttpHeaderName(text), JSON.stringify(text)).toBe(false);
  });
});

describe('the headers of a response that are known', () => {
  it('are names all, each once', () => {
    for (const name of OPENAPI_KNOWN_RESPONSE_HEADERS) expect(isHttpHeaderName(name), name).toBe(true);
    expect(new Set(OPENAPI_KNOWN_RESPONSE_HEADERS).size).toBe(OPENAPI_KNOWN_RESPONSE_HEADERS.length);
    expect(OPENAPI_KNOWN_RESPONSE_HEADERS).toEqual(expect.arrayContaining(['ETag', 'Location', 'Retry-After', 'Link']));
  });

  it('hold no Content-Type, which a response says by the content types of its body', () => {
    expect(OPENAPI_KNOWN_RESPONSE_HEADERS.map((name) => name.toLowerCase())).not.toContain('content-type');
  });
});

describe('the headers a call carries as a parameter that are known', () => {
  it('are names all, each once, a name before every longer one that starts with it', () => {
    for (const name of OPENAPI_KNOWN_REQUEST_HEADERS) expect(isHttpHeaderName(name), name).toBe(true);
    expect(new Set(OPENAPI_KNOWN_REQUEST_HEADERS).size).toBe(OPENAPI_KNOWN_REQUEST_HEADERS.length);
    expect([...OPENAPI_KNOWN_REQUEST_HEADERS].sort()).toEqual(OPENAPI_KNOWN_REQUEST_HEADERS);
    expect(OPENAPI_KNOWN_REQUEST_HEADERS).toEqual(expect.arrayContaining(['If-Match', 'Idempotency-Key']));
  });

  it('hold none of the three the format reads no parameter of: a call says them by its body and its sign-in', () => {
    const known = OPENAPI_KNOWN_REQUEST_HEADERS.map((name) => name.toLowerCase());
    for (const unread of ['accept', 'content-type', 'authorization']) expect(known).not.toContain(unread);
  });
});
