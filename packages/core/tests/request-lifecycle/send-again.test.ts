import { describe, expect, it } from 'vitest';

import { judgeSendAgain, type RequestLifecycle } from '../../src/request-lifecycle';
import type { InspectorHarEntry } from '../../src/types/har-source';

type HarRequest = NonNullable<InspectorHarEntry['request']>;

const NO_RULE: ReadonlySet<string> = new Set();

function makeEntry(request: Partial<HarRequest> = {}, capture: 'effective' | 'raw' = 'effective'): InspectorHarEntry {
  return {
    startedDateTime: '2026-12-09T10:00:00.000Z',
    request: {
      method: 'GET',
      url: 'https://api.openheaders.io/v2/orders?state=open',
      headers: [],
      queryString: [],
      ...request,
    },
    _ohHeaderCapture: { request: capture, response: 'raw' },
  };
}

function makeLifecycle(overrides: Partial<RequestLifecycle> = {}): RequestLifecycle {
  return {
    tabId: 7,
    requestId: 'r1',
    url: 'https://api.openheaders.io/v2/orders?state=open',
    method: 'GET',
    resourceType: 'xmlhttprequest',
    phase: 'completed',
    redirectHopCount: 0,
    redirectHops: [],
    startedAtMs: 1000,
    hopStartedAtMs: 1000,
    har: [makeEntry()],
    harBodyByHop: [],
    ...overrides,
  };
}

const post = (request: Partial<HarRequest>, capture: 'effective' | 'raw' = 'effective'): RequestLifecycle =>
  makeLifecycle({ method: 'POST', har: [makeEntry({ method: 'POST', ...request }, capture)] });

describe('judgeSendAgain', () => {
  it('sends an ended GET as the page made it, with no body and nothing to ask', () => {
    expect(judgeSendAgain(makeLifecycle(), NO_RULE)).toEqual({
      kind: 'send',
      safeMethod: true,
      request: {
        url: 'https://api.openheaders.io/v2/orders?state=open',
        method: 'GET',
        headers: [],
        body: null,
        credentials: 'same-origin',
      },
    });
  });

  it.each(['xmlhttprequest', 'xhr', 'fetch'])('takes a %s row as the page’s own code', (resourceType) => {
    expect(judgeSendAgain(makeLifecycle({ resourceType }), NO_RULE).kind).toBe('send');
  });

  it.each([
    'main_frame',
    'sub_frame',
    'document',
    'image',
    'script',
    'stylesheet',
    'font',
    'websocket',
    'eventsource',
    'preflight',
    'other',
  ])('refuses a %s row: not what a page’s code makes', (resourceType) => {
    expect(judgeSendAgain(makeLifecycle({ resourceType }), NO_RULE)).toEqual({
      kind: 'refuse',
      reason: 'not-page-code',
    });
  });

  it('refuses a worker’s request', () => {
    expect(judgeSendAgain(makeLifecycle({ issuedByWorker: 'service-worker' }), NO_RULE)).toEqual({
      kind: 'refuse',
      reason: 'not-page-code',
    });
  });

  it('refuses a preflight the plain capture lists as a fetch', () => {
    const preflight = makeLifecycle({
      method: 'OPTIONS',
      har: [
        makeEntry({
          method: 'OPTIONS',
          headers: [
            { name: 'Access-Control-Request-Method', value: 'POST' },
            { name: 'Origin', value: 'https://app.openheaders.io' },
          ],
        }),
      ],
    });
    expect(judgeSendAgain(preflight, NO_RULE)).toEqual({ kind: 'refuse', reason: 'not-page-code' });
  });

  it.each(['pending', 'headers-received'] as const)('refuses a request still %s', (phase) => {
    expect(judgeSendAgain(makeLifecycle({ phase }), NO_RULE)).toEqual({ kind: 'refuse', reason: 'in-flight' });
  });

  it('takes a failed request: it has ended', () => {
    expect(judgeSendAgain(makeLifecycle({ phase: 'failed' }), NO_RULE).kind).toBe('send');
  });

  it.each([[[]], [[null]]])('refuses a row whose first request was not recorded', (har) => {
    expect(judgeSendAgain(makeLifecycle({ har }), NO_RULE)).toEqual({ kind: 'refuse', reason: 'not-kept' });
  });

  it('hands over the headers the page set, in their order and case, and none a browser writes', () => {
    const lifecycle = makeLifecycle({
      har: [
        makeEntry({
          headers: [
            { name: ':authority', value: 'api.openheaders.io' },
            { name: 'Host', value: 'api.openheaders.io' },
            { name: 'Accept', value: 'application/json' },
            { name: 'Authorization', value: 'Bearer page-token' },
            { name: 'Cookie', value: 'sid=only-the-browser-reads-this' },
            { name: 'Origin', value: 'https://app.openheaders.io' },
            { name: 'Referer', value: 'https://app.openheaders.io/orders' },
            { name: 'User-Agent', value: 'Mozilla/5.0' },
            { name: 'Accept-Encoding', value: 'gzip, br' },
            { name: 'Content-Length', value: '0' },
            { name: 'Sec-Fetch-Site', value: 'same-site' },
            { name: 'sec-ch-ua', value: '"Chromium";v="151"' },
            { name: 'Proxy-Authorization', value: 'Basic abc' },
            { name: 'priority', value: 'u=1, i' },
            { name: 'X-App', value: '1' },
          ],
        }),
      ],
    });
    const verdict = judgeSendAgain(lifecycle, NO_RULE);
    expect(verdict.kind === 'send' && verdict.request.headers).toEqual([
      ['Accept', 'application/json'],
      ['Authorization', 'Bearer page-token'],
      ['X-App', '1'],
    ]);
  });

  it('never hands over a cookie, under any spelling', () => {
    for (const name of ['cookie', 'Cookie', 'COOKIE', 'Cookie2', 'Set-Cookie']) {
      const verdict = judgeSendAgain(
        makeLifecycle({ har: [makeEntry({ headers: [{ name, value: 'sid=1' }] })] }),
        NO_RULE,
      );
      expect(verdict.kind === 'send' && verdict.request.headers).toEqual([]);
    }
  });

  it('leaves out the headers a rule wrote: the rule writes them again', () => {
    const lifecycle = makeLifecycle({
      har: [
        makeEntry({
          headers: [
            { name: 'X-Env', value: 'staging' },
            { name: 'X-App', value: '1' },
          ],
        }),
      ],
    });
    const verdict = judgeSendAgain(lifecycle, new Set(['x-env']));
    expect(verdict.kind === 'send' && verdict.request.headers).toEqual([['X-App', '1']]);
  });

  it('asks for cookies only where the first request carried them', () => {
    const carried = makeLifecycle({ har: [makeEntry({ headers: [{ name: 'Cookie', value: 'sid=1' }] })] });
    const verdict = judgeSendAgain(carried, NO_RULE);
    expect(verdict.kind === 'send' && verdict.request.credentials).toBe('include');
    const bare = judgeSendAgain(makeLifecycle(), NO_RULE);
    expect(bare.kind === 'send' && bare.request.credentials).toBe('same-origin');
  });

  it('sends a body known whole, and marks the method as one to ask about', () => {
    const lifecycle = post({
      headers: [
        { name: 'Content-Type', value: 'application/json' },
        { name: 'Content-Length', value: '19' },
      ],
      postData: { mimeType: 'application/json', text: '{"user":"john.doe"}' },
    });
    expect(judgeSendAgain(lifecycle, NO_RULE)).toEqual({
      kind: 'send',
      safeMethod: false,
      request: {
        url: 'https://api.openheaders.io/v2/orders?state=open',
        method: 'POST',
        headers: [['Content-Type', 'application/json']],
        body: '{"user":"john.doe"}',
        credentials: 'same-origin',
      },
    });
  });

  it('counts a body’s length in bytes', () => {
    const lifecycle = post({
      headers: [{ name: 'Content-Length', value: '2' }],
      postData: { mimeType: 'text/plain', text: 'é' },
    });
    const verdict = judgeSendAgain(lifecycle, NO_RULE);
    expect(verdict.kind === 'send' && verdict.request.body).toBe('é');
  });

  it('refuses a text that is not the length the wire declared: the record does not hold the body whole', () => {
    const lifecycle = post({
      headers: [{ name: 'Content-Length', value: '4096' }],
      postData: { mimeType: 'application/octet-stream', text: 'PK??' },
    });
    expect(judgeSendAgain(lifecycle, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
  });

  it('takes a recorded text where no length was captured', () => {
    const lifecycle = post({ postData: { mimeType: 'text/plain', text: 'hello' } }, 'raw');
    const verdict = judgeSendAgain(lifecycle, NO_RULE);
    expect(verdict.kind === 'send' && verdict.request.body).toBe('hello');
  });

  it('sends the body the page produced where a rule rewrote it on the way out', () => {
    const lifecycle: RequestLifecycle = {
      ...post({
        headers: [{ name: 'Content-Length', value: '15' }],
        postData: { mimeType: 'application/json', text: '{"rewritten":1}' },
      }),
      requestOverride: {
        ruleUid: 'rb000001',
        sent: { body: { content: '{"rewritten":1}', encoding: '' } },
        original: { body: { content: '{"from":"the page"}', encoding: '' } },
      },
    };
    const verdict = judgeSendAgain(lifecycle, NO_RULE);
    expect(verdict.kind === 'send' && verdict.request.body).toBe('{"from":"the page"}');
  });

  it('refuses where the page’s own body was binary', () => {
    const lifecycle: RequestLifecycle = {
      ...post({ postData: { mimeType: 'application/octet-stream', text: '' } }),
      requestOverride: {
        ruleUid: 'rb000001',
        sent: { body: { content: 'x', encoding: '' } },
        original: { body: { content: 'AAEC', encoding: 'base64' } },
      },
    };
    expect(judgeSendAgain(lifecycle, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
  });

  it('refuses an upload', () => {
    const lifecycle = post({
      headers: [{ name: 'Content-Type', value: 'multipart/form-data; boundary=----x' }],
      postData: { mimeType: 'multipart/form-data', text: '------x--' },
    });
    expect(judgeSendAgain(lifecycle, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
  });

  describe('a request that is not a GET, with no body recorded', () => {
    it('is sent with none where the wire’s own headers declare none', () => {
      const none = judgeSendAgain(post({ method: 'DELETE', headers: [{ name: 'Accept', value: '*/*' }] }), NO_RULE);
      expect(none.kind === 'send' && none.request.body).toBeNull();
      const zero = judgeSendAgain(post({ headers: [{ name: 'Content-Length', value: '0' }] }), NO_RULE);
      expect(zero.kind === 'send' && zero.request.body).toBeNull();
    });

    it('is refused where the wire declared a body', () => {
      expect(judgeSendAgain(post({ headers: [{ name: 'Content-Length', value: '120' }] }), NO_RULE)).toEqual({
        kind: 'refuse',
        reason: 'body-not-kept',
      });
      expect(judgeSendAgain(post({ headers: [{ name: 'Transfer-Encoding', value: 'chunked' }] }), NO_RULE)).toEqual({
        kind: 'refuse',
        reason: 'body-not-kept',
      });
    });

    it('is refused where the headers are not the wire’s own: they cannot say there was none', () => {
      expect(judgeSendAgain(post({ headers: [] }, 'raw'), NO_RULE)).toEqual({
        kind: 'refuse',
        reason: 'body-not-kept',
      });
    });

    describe('in a row the capture with no feed built, whose headers never list a length', () => {
      const withNoFeed = (method: string): RequestLifecycle => {
        const entry: InspectorHarEntry = {
          ...makeEntry({ method, headers: [{ name: 'Content-Type', value: 'application/json' }] }),
          _ohEntrySource: 'webrequest-partial',
        };
        return makeLifecycle({ method, har: [entry] });
      };

      it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('a %s is refused: its capture kept no body', (method) => {
        expect(judgeSendAgain(withNoFeed(method), NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-never-held' });
      });

      it.each(['GET', 'HEAD'])('a %s is sent: it has none', (method) => {
        const verdict = judgeSendAgain(withNoFeed(method), NO_RULE);
        expect(verdict.kind === 'send' && verdict.request.body).toBeNull();
      });
    });
  });

  it('sends a redirected request to its first address, as its first hop was made', () => {
    const lifecycle = makeLifecycle({
      url: 'https://api.openheaders.io/v3/orders',
      redirectHopCount: 1,
      redirectHops: [
        {
          sourceUrl: 'https://api.openheaders.io/v2/orders?state=open',
          redirectUrl: 'https://api.openheaders.io/v3/orders',
          statusCode: 307,
          timestampMs: 1010,
        },
      ],
      har: [
        makeEntry({ headers: [{ name: 'X-Hop', value: 'first' }] }),
        makeEntry({ url: 'https://api.openheaders.io/v3/orders', headers: [{ name: 'X-Hop', value: 'second' }] }),
      ],
    });
    const verdict = judgeSendAgain(lifecycle, NO_RULE);
    expect(verdict.kind === 'send' && verdict.request).toMatchObject({
      url: 'https://api.openheaders.io/v2/orders?state=open',
      headers: [['X-Hop', 'first']],
    });
  });
});
