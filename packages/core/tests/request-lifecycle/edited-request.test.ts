import { describe, expect, it } from 'vitest';

import {
  type EditedRequest,
  judgeEditedRequest,
  MAX_HELD_BODY_BYTES,
  readEditedRequest,
  type SendAgainRequest,
} from '../../src/request-lifecycle';

const FIRST: SendAgainRequest = {
  url: 'https://api.openheaders.io/v2/orders?state=open',
  method: 'GET',
  headers: [['X-App', '1']],
  body: null,
  credentials: 'same-origin',
};

const edited = (overrides: Partial<EditedRequest> = {}): EditedRequest => ({
  url: 'https://api.openheaders.io/v2/orders?state=closed',
  method: 'GET',
  headers: [],
  body: null,
  ...overrides,
});

const TEXT = { content: '{"customer":"John Doe"}', encoding: '' } as const;

describe('judgeEditedRequest', () => {
  it('sends a changed request under the first one’s cache mode, and under none where the first had none', () => {
    const first: SendAgainRequest = { ...FIRST, cache: 'no-cache' };
    expect(judgeEditedRequest(edited({ headers: [['X-App', '2']] }), first)).toMatchObject({
      kind: 'send',
      request: { headers: [['X-App', '2']], cache: 'no-cache' },
    });
    // To another site too: a cache mode is no word about the person.
    expect(judgeEditedRequest(edited({ url: 'https://other.openheaders.io/v2/orders' }), first)).toMatchObject({
      kind: 'send',
      request: { credentials: 'same-origin', cache: 'no-cache' },
    });
    expect(judgeEditedRequest(edited(), FIRST)).not.toHaveProperty('request.cache');
  });

  it('sends a changed GET with what was typed, and nothing to ask', () => {
    expect(judgeEditedRequest(edited({ headers: [['X-App', '2']] }), FIRST)).toEqual({
      kind: 'send',
      safeMethod: true,
      request: {
        url: 'https://api.openheaders.io/v2/orders?state=closed',
        method: 'GET',
        headers: [['X-App', '2']],
        body: null,
        credentials: 'same-origin',
      },
    });
  });

  it('sends to the address as a browser reads it, not as it was typed', () => {
    const typed = 'HTTPS://API.openheaders.io/v2/../orders?customer=John Doe';
    expect(judgeEditedRequest(edited({ url: typed }), FIRST)).toMatchObject({
      kind: 'send',
      request: { url: 'https://api.openheaders.io/orders?customer=John%20Doe' },
    });
  });

  it('reads a method typed in small letters as the method it is, and asks before it', () => {
    const verdict = judgeEditedRequest(edited({ method: 'patch', body: TEXT }), FIRST);
    expect(verdict).toMatchObject({ kind: 'send', safeMethod: false, request: { method: 'PATCH', body: TEXT } });
  });

  it.each(['GET', 'HEAD'])('sends a %s with no body, whatever body was left in the editor', (method) => {
    const verdict = judgeEditedRequest(edited({ method, body: TEXT }), FIRST);
    expect(verdict).toMatchObject({ kind: 'send', safeMethod: true, request: { body: null } });
  });

  it('sends bytes as the bytes they are', () => {
    const bytes = { content: 'AP8QgEpvaG4gRG9l', encoding: 'base64' } as const;
    const verdict = judgeEditedRequest(edited({ method: 'POST', body: bytes }), FIRST);
    expect(verdict).toMatchObject({ kind: 'send', request: { body: bytes } });
  });

  it('sends a POST with no body at all', () => {
    expect(judgeEditedRequest(edited({ method: 'POST' }), FIRST)).toMatchObject({
      kind: 'send',
      safeMethod: false,
      request: { body: null },
    });
  });

  it.each([
    'Cookie',
    'cookie',
    'Origin',
    'Referer',
    'Host',
    'User-Agent',
    'Content-Length',
    'Sec-Fetch-Site',
    'Proxy-Authorization',
    'Accept-Encoding',
  ])('never hands the page a %s typed by hand: the browser writes it', (name) => {
    const verdict = judgeEditedRequest(
      edited({
        headers: [
          [name, 'typed'],
          ['Authorization', 'Bearer abc'],
          ['Content-Type', 'application/json'],
        ],
      }),
      FIRST,
    );
    expect(verdict).toMatchObject({
      kind: 'send',
      request: {
        headers: [
          ['Authorization', 'Bearer abc'],
          ['Content-Type', 'application/json'],
        ],
      },
    });
  });

  it.each([
    ['an address that is no address', { url: 'orders' }],
    ['an address with no site', { url: '/v2/orders' }],
    ['an empty address', { url: '' }],
    ['a script for an address', { url: 'javascript:alert(1)' }],
    ['a file for an address', { url: 'file:///etc/hosts' }],
    ['data for an address', { url: 'data:text/plain,hello' }],
    ['a socket for an address', { url: 'wss://api.openheaders.io/live' }],
    ['a name and a password in the address', { url: 'https://john:secret@api.openheaders.io/v2/orders' }],
    ['a name alone in the address', { url: 'https://john.doe@api.openheaders.io/v2/orders' }],
    ['a password alone in the address', { url: 'https://:secret@api.openheaders.io/v2/orders' }],
    ['a method a page may not use', { method: 'CONNECT' }],
    ['a method a page may not use, in small letters', { method: 'trace' }],
    ['TRACK', { method: 'TRACK' }],
    ['a method that is two words', { method: 'GET IT' }],
    ['no method', { method: '' }],
    ['a header with no name', { headers: [['', 'x']] as const }],
    ['a header whose name holds a space', { headers: [['X App', '1']] as const }],
    ['a header whose name holds a colon', { headers: [['X-App:', '1']] as const }],
    ['a header whose value breaks the line', { headers: [['X-App', '1\r\nCookie: sid=1']] as const }],
    ['a header whose value holds a carriage return alone', { headers: [['X-App', '1\rCookie: sid=1']] as const }],
    ['a header whose value holds a line feed alone', { headers: [['X-App', '1\nCookie: sid=1']] as const }],
    ['a header whose value holds a NUL', { headers: [['X-App', '1\u0000']] as const }],
  ])('refuses %s', (_what, overrides) => {
    expect(judgeEditedRequest(edited(overrides), FIRST)).toEqual({ kind: 'refuse', reason: 'edit-not-sendable' });
  });

  it('refuses a body larger than one a page is handed', () => {
    const large = { content: 'x'.repeat(MAX_HELD_BODY_BYTES + 1), encoding: '' } as const;
    expect(judgeEditedRequest(edited({ method: 'POST', body: large }), FIRST)).toEqual({
      kind: 'refuse',
      reason: 'edit-not-sendable',
    });
    const whole = { content: 'x'.repeat(MAX_HELD_BODY_BYTES), encoding: '' } as const;
    expect(judgeEditedRequest(edited({ method: 'POST', body: whole }), FIRST).kind).toBe('send');
  });

  describe('cookies to another site', () => {
    const carried: SendAgainRequest = { ...FIRST, credentials: 'include' };

    it('go where the first request carried them, to the site it went to', () => {
      const verdict = judgeEditedRequest(edited({ url: 'https://api.openheaders.io/v2/customers' }), carried);
      expect(verdict).toMatchObject({ kind: 'send', request: { credentials: 'include' } });
    });

    it.each([
      ['another site', 'https://billing.openheaders.io/v2/orders'],
      ['another port', 'https://api.openheaders.io:8443/v2/orders'],
      ['the same site over plain http', 'http://api.openheaders.io/v2/orders'],
    ])('do not go to %s', (_where, url) => {
      expect(judgeEditedRequest(edited({ url }), carried)).toMatchObject({
        kind: 'send',
        request: { credentials: 'same-origin' },
      });
    });

    it('do not go where the first request carried none', () => {
      expect(judgeEditedRequest(edited(), FIRST)).toMatchObject({
        kind: 'send',
        request: { credentials: 'same-origin' },
      });
    });
  });
});

describe('readEditedRequest', () => {
  it('reads an address, a method, headers and a body', () => {
    const ask = { url: 'https://api.openheaders.io/v2/orders', method: 'POST', headers: [['X-App', '1']], body: TEXT };
    expect(readEditedRequest(ask)).toEqual(ask);
  });

  it.each([[null], [undefined]])('reads a body of %j as none', (body) => {
    expect(readEditedRequest({ url: 'https://api.openheaders.io/', method: 'GET', headers: [], body })).toEqual({
      url: 'https://api.openheaders.io/',
      method: 'GET',
      headers: [],
      body: null,
    });
  });

  it('carries on nothing else the ask holds', () => {
    const read = readEditedRequest({
      url: 'https://api.openheaders.io/',
      method: 'GET',
      headers: [],
      body: { content: 'a', encoding: '', kept: true },
      credentials: 'include',
      documentId: 'DOC-ELSEWHERE',
    });
    expect(read).toEqual({
      url: 'https://api.openheaders.io/',
      method: 'GET',
      headers: [],
      body: { content: 'a', encoding: '' },
    });
  });

  it.each([
    [undefined],
    [null],
    ['https://api.openheaders.io/'],
    [{ method: 'GET', headers: [] }],
    [{ url: 12, method: 'GET', headers: [] }],
    [{ url: 'https://api.openheaders.io/', headers: [] }],
    [{ url: 'https://api.openheaders.io/', method: 'GET' }],
    [{ url: 'https://api.openheaders.io/', method: 'GET', headers: { 'X-App': '1' } }],
    [{ url: 'https://api.openheaders.io/', method: 'GET', headers: [['X-App']] }],
    [{ url: 'https://api.openheaders.io/', method: 'GET', headers: [['X-App', 1]] }],
    [{ url: 'https://api.openheaders.io/', method: 'GET', headers: [[1, 'X-App']] }],
    [{ url: 'https://api.openheaders.io/', method: 'GET', headers: [['X-App', '1', 'more']] }],
    [{ url: 'https://api.openheaders.io/', method: 'POST', headers: [], body: 'a text' }],
    [{ url: 'https://api.openheaders.io/', method: 'POST', headers: [], body: { content: 'a', encoding: 'utf8' } }],
    [{ url: 'https://api.openheaders.io/', method: 'POST', headers: [], body: { content: 1, encoding: '' } }],
  ])('reads %j as no request', (ask) => {
    expect(readEditedRequest(ask)).toBeUndefined();
  });
});
