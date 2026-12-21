import { describe, expect, it } from 'vitest';

import { judgeSendAgain, MAX_HELD_BODY_BYTES, type RequestLifecycle, withHeldBody } from '../../src/request-lifecycle';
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

  it.each([[[]], [[null]]])('refuses a request with no answer yet: its record holds no request', (har) => {
    expect(judgeSendAgain(makeLifecycle({ phase: 'pending', har }), NO_RULE)).toEqual({
      kind: 'refuse',
      reason: 'in-flight',
    });
  });

  it.each(['pending', 'headers-received'] as const)('takes a request still %s once its record holds it', (phase) => {
    expect(judgeSendAgain(makeLifecycle({ phase }), NO_RULE).kind).toBe('send');
    const withBody = post({ postData: { mimeType: 'application/json', text: '{"user":"john.doe"}' } });
    expect(judgeSendAgain({ ...withBody, phase }, NO_RULE)).toMatchObject({
      kind: 'send',
      safeMethod: false,
      request: { body: { content: '{"user":"john.doe"}', encoding: '' } },
    });
  });

  it('takes a failed request', () => {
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

  it('reads a method in capitals, however its record spells it', () => {
    const verdict = judgeSendAgain(makeLifecycle({ har: [makeEntry({ method: 'get' })] }), NO_RULE);
    expect(verdict).toMatchObject({ kind: 'send', safeMethod: true, request: { method: 'GET' } });
  });

  it('leaves out a header with no name', () => {
    const headers = [
      { name: '', value: 'nameless' },
      { name: 'X-App', value: '1' },
    ];
    const verdict = judgeSendAgain(makeLifecycle({ har: [makeEntry({ headers })] }), NO_RULE);
    expect(verdict.kind === 'send' && verdict.request.headers).toEqual([['X-App', '1']]);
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
        body: { content: '{"user":"john.doe"}', encoding: '' },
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
    expect(verdict.kind === 'send' && verdict.request.body).toEqual({ content: 'é', encoding: '' });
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
    expect(verdict.kind === 'send' && verdict.request.body).toEqual({ content: 'hello', encoding: '' });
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
    expect(verdict.kind === 'send' && verdict.request.body).toEqual({ content: '{"from":"the page"}', encoding: '' });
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

  it('refuses a text that holds what a decoder writes in place of bytes, whatever its length', () => {
    // Three bytes that were not text read as one such character, which is three bytes again.
    const lifecycle = post({
      headers: [{ name: 'Content-Length', value: '5' }],
      postData: { mimeType: 'application/octet-stream', text: 'a\uFFFDb' },
    });
    expect(judgeSendAgain(lifecycle, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
    const unmeasured = post({ postData: { mimeType: 'text/plain', text: 'a\uFFFDb' } }, 'raw');
    expect(judgeSendAgain(unmeasured, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
  });

  describe('a body that is not text', () => {
    // Twelve bytes, two of them no UTF-8: the debugger's text reads them as twelve characters.
    const BYTES = 'AP8QgEpvaG4gRG9l';
    const AS_TEXT = '\u0000\u00ff\u0010\u0080John Doe';
    const bytes = (request: Partial<HarRequest>, capture: 'effective' | 'raw' = 'effective'): RequestLifecycle => {
      const entry = makeEntry({ method: 'POST', ...request }, capture);
      return makeLifecycle({ method: 'POST', har: [{ ...entry, _ohRequestBodyBase64: BYTES }] });
    };
    const postData = { mimeType: 'application/octet-stream', text: AS_TEXT };

    it('is sent as its bytes where the record keeps them and they are the length the wire declared', () => {
      const lifecycle = bytes({ headers: [{ name: 'Content-Length', value: '12' }], postData });
      expect(judgeSendAgain(lifecycle, NO_RULE)).toMatchObject({
        kind: 'send',
        safeMethod: false,
        request: { method: 'POST', headers: [], body: { content: BYTES, encoding: 'base64' } },
      });
    });

    it('is refused where the bytes kept are not the length the wire declared', () => {
      const lifecycle = bytes({ headers: [{ name: 'Content-Length', value: '4096' }], postData });
      expect(judgeSendAgain(lifecycle, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
    });

    it('is sent as its bytes where no length was captured, and refused there for a form', () => {
      const verdict = judgeSendAgain(bytes({ postData }, 'raw'), NO_RULE);
      expect(verdict.kind === 'send' && verdict.request.body).toEqual({ content: BYTES, encoding: 'base64' });
      const form = bytes({ headers: [{ name: 'Content-Type', value: 'multipart/form-data; boundary=x' }] }, 'raw');
      expect(judgeSendAgain(form, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
    });

    it('is refused as before where the record keeps its text alone', () => {
      const lifecycle = post({ headers: [{ name: 'Content-Length', value: '12' }], postData });
      expect(judgeSendAgain(lifecycle, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
    });

    it('gives way to the body the page produced where a rule rewrote it on the way out', () => {
      const lifecycle: RequestLifecycle = {
        ...bytes({ headers: [{ name: 'Content-Length', value: '12' }], postData }),
        requestOverride: {
          ruleUid: 'rb000001',
          sent: { body: { content: AS_TEXT, encoding: '' } },
          original: { body: { content: '{"from":"the page"}', encoding: '' } },
        },
      };
      const verdict = judgeSendAgain(lifecycle, NO_RULE);
      expect(verdict.kind === 'send' && verdict.request.body).toEqual({ content: '{"from":"the page"}', encoding: '' });
    });
  });

  describe('a form', () => {
    const TYPE = { name: 'Content-Type', value: 'multipart/form-data; boundary=----x' };
    const FIELDS = '------x\r\nContent-Disposition: form-data; name="buyer"\r\n\r\nJohn Doe\r\n------x--\r\n';
    const length = (text: string) => ({ name: 'Content-Length', value: String(new TextEncoder().encode(text).length) });

    it('is sent where its text is the length the wire declared: every part is a field', () => {
      const lifecycle = post({
        headers: [TYPE, length(FIELDS)],
        postData: { mimeType: TYPE.value, text: FIELDS },
      });
      const verdict = judgeSendAgain(lifecycle, NO_RULE);
      expect(verdict.kind === 'send' && verdict.request).toMatchObject({
        method: 'POST',
        // The page's own type goes with it: it names the boundary the text is cut by.
        headers: [['Content-Type', TYPE.value]],
        body: { content: FIELDS, encoding: '' },
      });
    });

    it('is refused where its text is shorter than the wire: a part was a file', () => {
      const lifecycle = post({
        headers: [TYPE, { name: 'Content-Length', value: '4096' }],
        postData: { mimeType: TYPE.value, text: FIELDS },
      });
      expect(judgeSendAgain(lifecycle, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
    });

    it('is refused where no length was captured to hold its text against', () => {
      const lifecycle = post({ headers: [TYPE], postData: { mimeType: TYPE.value, text: FIELDS } }, 'raw');
      expect(judgeSendAgain(lifecycle, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
    });

    it('is refused where the record holds no text of it: an upload', () => {
      const declared = post({ headers: [TYPE, { name: 'Content-Length', value: '304' }] });
      expect(judgeSendAgain(declared, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
      // Never read as "no body": a form always has one.
      expect(judgeSendAgain(post({ headers: [TYPE] }), NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
    });

    it('is refused where a rule rewrote its body on the way out', () => {
      const lifecycle: RequestLifecycle = {
        ...post({ headers: [TYPE, length(FIELDS)], postData: { mimeType: TYPE.value, text: FIELDS } }),
        requestOverride: {
          ruleUid: 'rb000001',
          sent: { body: { content: FIELDS, encoding: '' } },
          original: { body: { content: FIELDS, encoding: '' } },
        },
      };
      expect(judgeSendAgain(lifecycle, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
    });
  });

  describe('a body the request event announced and left out', () => {
    const TYPE = { name: 'Content-Type', value: 'multipart/form-data; boundary=----x' };
    const announced = (request: Partial<HarRequest>, capture: 'effective' | 'raw' = 'effective'): RequestLifecycle => {
      const entry = makeEntry({ method: 'POST', ...request }, capture);
      return makeLifecycle({ method: 'POST', har: [{ ...entry, _ohRequestHasBody: true }] });
    };

    it('is sent with the body still to ask its debugger for, at the length the wire declared', () => {
      const upload = announced({ headers: [TYPE, { name: 'Content-Length', value: '304' }] });
      expect(judgeSendAgain(upload, NO_RULE)).toEqual({
        kind: 'send',
        safeMethod: false,
        heldBodyBytes: 304,
        request: {
          url: 'https://api.openheaders.io/v2/orders?state=open',
          method: 'POST',
          headers: [['Content-Type', TYPE.value]],
          body: null,
          credentials: 'same-origin',
        },
      });
    });

    it('is asked for too where the record holds a text that is not the body whole', () => {
      const garbled = announced({
        headers: [{ name: 'Content-Length', value: '5' }],
        postData: { mimeType: 'application/octet-stream', text: 'a�b' },
      });
      expect(judgeSendAgain(garbled, NO_RULE)).toMatchObject({ kind: 'send', heldBodyBytes: 5 });
    });

    it('gives way to a body the record holds whole', () => {
      const kept = announced({
        headers: [{ name: 'Content-Length', value: '5' }],
        postData: { mimeType: 'text/plain', text: 'hello' },
      });
      const verdict = judgeSendAgain(kept, NO_RULE);
      expect(verdict).toMatchObject({ kind: 'send', request: { body: { content: 'hello', encoding: '' } } });
      expect(verdict).not.toHaveProperty('heldBodyBytes');
    });

    it('is refused where the wire declared no length to hold the answer against', () => {
      expect(judgeSendAgain(announced({ headers: [TYPE] }, 'raw'), NO_RULE)).toEqual({
        kind: 'refuse',
        reason: 'body-not-kept',
      });
      const chunked = announced({ headers: [{ name: 'Transfer-Encoding', value: 'chunked' }] });
      expect(judgeSendAgain(chunked, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
    });

    it('is asked for up to the largest body a debugger is asked for, and refused over it', () => {
      const of = (bytes: number) => announced({ headers: [{ name: 'Content-Length', value: String(bytes) }] });
      expect(judgeSendAgain(of(MAX_HELD_BODY_BYTES), NO_RULE)).toMatchObject({
        kind: 'send',
        heldBodyBytes: MAX_HELD_BODY_BYTES,
      });
      expect(judgeSendAgain(of(MAX_HELD_BODY_BYTES + 1), NO_RULE)).toEqual({
        kind: 'refuse',
        reason: 'body-not-kept',
      });
    });

    it('is asked for only up to a size a debugger hands back: one of 18 MB comes back, one of 20 MB does not', () => {
      expect(MAX_HELD_BODY_BYTES).toBeLessThanOrEqual(18 * 1024 * 1024);
    });

    it('is refused where a rule rewrote the body on the way out: the wire’s length is not the page’s', () => {
      const lifecycle: RequestLifecycle = {
        ...announced({ headers: [TYPE, { name: 'Content-Length', value: '304' }] }),
        requestOverride: {
          ruleUid: 'rb000001',
          sent: { body: { content: 'x', encoding: '' } },
          original: { body: { content: 'AAEC', encoding: 'base64' } },
        },
      };
      expect(judgeSendAgain(lifecycle, NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-not-kept' });
    });

    it('is never asked for on a GET', () => {
      const entry = makeEntry({ headers: [{ name: 'Content-Length', value: '304' }] });
      const verdict = judgeSendAgain(makeLifecycle({ har: [{ ...entry, _ohRequestHasBody: true }] }), NO_RULE);
      expect(verdict).toMatchObject({ kind: 'send', safeMethod: true, request: { body: null } });
      expect(verdict).not.toHaveProperty('heldBodyBytes');
    });
  });

  describe('withHeldBody', () => {
    const request = {
      url: 'https://api.openheaders.io/v2/orders',
      method: 'POST',
      headers: [],
      body: null,
      credentials: 'same-origin',
    } as const;

    it('takes bytes of the length the wire declared', () => {
      const body = { content: 'AP8QgEpvaG4gRG9l', encoding: 'base64' } as const;
      expect(withHeldBody(request, body, 12)).toEqual({ ...request, body });
    });

    it('counts a text in bytes', () => {
      const body = { content: 'Jöhn Dœ', encoding: '' } as const;
      expect(withHeldBody(request, body, 9)).toEqual({ ...request, body });
      expect(withHeldBody(request, body, 7)).toBeUndefined();
    });

    it('takes nothing that is shorter or longer than the wire declared', () => {
      const body = { content: 'AP8QgEpvaG4gRG9l', encoding: 'base64' } as const;
      expect(withHeldBody(request, body, 11)).toBeUndefined();
      expect(withHeldBody(request, body, 4096)).toBeUndefined();
    });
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

describe('judgeSendAgain, for a request with no answer yet', () => {
  const SENT = [
    { name: 'X-App', value: '1' },
    { name: 'User-Agent', value: 'Browser' },
  ];
  const withLength = (bytes: number) => [...SENT, { name: 'Content-Length', value: String(bytes) }];
  /** The debugger's row once the request has left: no entry, and the wire's own headers. */
  const debugged = (over: Partial<RequestLifecycle> = {}, headers = SENT): RequestLifecycle =>
    makeLifecycle({
      phase: 'pending',
      har: [],
      loaderId: 'LOADER-1',
      requestHeaders: headers,
      requestHeadersProvisional: false,
      ...over,
    });
  /** The row of the capture with no feed once the request is sent: no entry, its headers provisional. */
  const plain = (over: Partial<RequestLifecycle> = {}, headers = SENT): RequestLifecycle =>
    makeLifecycle({
      phase: 'pending',
      har: [],
      documentId: 'DOC-1',
      requestHeaders: headers,
      requestHeadersProvisional: true,
      ...over,
    });

  /** A dedicated worker's row under the debugger: it names its worker's target, and no loader. */
  const byWorker = (over: Partial<RequestLifecycle> = {}, headers = SENT): RequestLifecycle =>
    makeLifecycle({
      phase: 'pending',
      har: [],
      workerTargetId: 'WORKER-1',
      requestHeaders: headers,
      requestHeadersProvisional: false,
      ...over,
    });

  it.each<[string, RequestLifecycle]>([
    ['the debugger’s', debugged()],
    ['a dedicated worker’s', byWorker()],
    ['the plain capture’s', plain()],
  ])('sends a GET from what %s row holds', (_whose, row) => {
    expect(judgeSendAgain(row, NO_RULE)).toEqual({
      kind: 'send',
      safeMethod: true,
      request: {
        url: 'https://api.openheaders.io/v2/orders?state=open',
        method: 'GET',
        headers: [['X-App', '1']],
        body: null,
        credentials: 'same-origin',
      },
    });
  });

  it('sends cookies to another site only where the request went out with them', () => {
    const verdict = judgeSendAgain(debugged({}, [...SENT, { name: 'Cookie', value: 'sid=1' }]), NO_RULE);
    expect(verdict).toMatchObject({ kind: 'send', request: { headers: [['X-App', '1']], credentials: 'include' } });
  });

  it('leaves out a header a rule that fired wrote', () => {
    expect(judgeSendAgain(debugged(), new Set(['x-app']))).toMatchObject({ kind: 'send', request: { headers: [] } });
  });

  it.each<[string, RequestLifecycle]>([
    ['a row that holds no headers yet', makeLifecycle({ phase: 'pending', har: [] })],
    ['the debugger’s row with the page’s own headers alone', debugged({ requestHeadersProvisional: true })],
    ['a dedicated worker’s row with the worker’s own headers alone', byWorker({ requestHeadersProvisional: true })],
  ])('waits for the headers that went out: %s', (_what, row) => {
    expect(judgeSendAgain(row, NO_RULE)).toEqual({ kind: 'refuse', reason: 'in-flight' });
  });

  it('says a body was never held for the plain capture’s row', () => {
    expect(judgeSendAgain(plain({ method: 'POST' }), NO_RULE)).toEqual({ kind: 'refuse', reason: 'body-never-held' });
  });

  it('says so too where that row lists a length: no debugger watched its request', () => {
    expect(judgeSendAgain(plain({ method: 'POST' }, withLength(19)), NO_RULE)).toEqual({
      kind: 'refuse',
      reason: 'body-never-held',
    });
  });

  it('leaves the body to the debugger, by the length the wire declared', () => {
    expect(judgeSendAgain(debugged({ method: 'POST' }, withLength(19)), NO_RULE)).toMatchObject({
      kind: 'send',
      safeMethod: false,
      heldBodyBytes: 19,
      request: { method: 'POST', body: null },
    });
    const form = [...withLength(304), { name: 'Content-Type', value: 'multipart/form-data; boundary=x' }];
    expect(judgeSendAgain(debugged({ method: 'POST' }, form), NO_RULE)).toMatchObject({
      kind: 'send',
      heldBodyBytes: 304,
    });
  });

  it('judges a dedicated worker’s body as any the debugger watched: left with it, none, or not kept', () => {
    expect(judgeSendAgain(byWorker({ method: 'POST' }, withLength(19)), NO_RULE)).toMatchObject({
      kind: 'send',
      safeMethod: false,
      heldBodyBytes: 19,
      request: { method: 'POST', body: null },
    });
    const none = judgeSendAgain(byWorker({ method: 'POST' }), NO_RULE);
    expect(none).toMatchObject({ kind: 'send', safeMethod: false, request: { body: null } });
    expect(none).not.toHaveProperty('heldBodyBytes');
    const chunked = [...SENT, { name: 'Transfer-Encoding', value: 'chunked' }];
    expect(judgeSendAgain(byWorker({ method: 'POST' }, chunked), NO_RULE)).toEqual({
      kind: 'refuse',
      reason: 'body-not-kept',
    });
  });

  it.each([[SENT], [withLength(0)]])('sends no body where the wire declared none', (headers) => {
    const verdict = judgeSendAgain(debugged({ method: 'POST' }, headers), NO_RULE);
    expect(verdict).toMatchObject({ kind: 'send', safeMethod: false, request: { body: null } });
    expect(verdict).not.toHaveProperty('heldBodyBytes');
  });

  it.each<[string, { name: string; value: string }[]]>([
    ['the wire gave no length for', [...SENT, { name: 'Transfer-Encoding', value: 'chunked' }]],
    ['is larger than a debugger is asked for', withLength(MAX_HELD_BODY_BYTES + 1)],
    [
      'is a form the wire gave a length of zero for',
      [...withLength(0), { name: 'Content-Type', value: 'multipart/form-data; boundary=x' }],
    ],
    ['the wire gave a length that is no whole number for', [...SENT, { name: 'Content-Length', value: '12.5' }]],
  ])('refuses a body that %s', (_what, headers) => {
    expect(judgeSendAgain(debugged({ method: 'POST' }, headers), NO_RULE)).toEqual({
      kind: 'refuse',
      reason: 'body-not-kept',
    });
  });

  it('sends the text the page produced where a rule rewrote the body on the way out', () => {
    const row = debugged(
      {
        method: 'POST',
        requestOverride: {
          ruleUid: 'rb000001',
          sent: { body: { content: '{"rewritten":1}', encoding: '' } },
          original: { body: { content: '{"from":"the page"}', encoding: '' } },
        },
      },
      withLength(15),
    );
    const verdict = judgeSendAgain(row, NO_RULE);
    expect(verdict).toMatchObject({
      kind: 'send',
      request: { body: { content: '{"from":"the page"}', encoding: '' } },
    });
    expect(verdict).not.toHaveProperty('heldBodyBytes');
  });

  it('takes a preflight as the browser’s own', () => {
    const preflight = [...SENT, { name: 'Access-Control-Request-Method', value: 'POST' }];
    expect(judgeSendAgain(debugged({ method: 'OPTIONS' }, preflight), NO_RULE)).toEqual({
      kind: 'refuse',
      reason: 'not-page-code',
    });
  });

  it('reads nothing from the row of a request that has ended', () => {
    expect(judgeSendAgain(debugged({ phase: 'failed' }), NO_RULE)).toEqual({ kind: 'refuse', reason: 'not-kept' });
  });
});

describe('judgeSendAgain, where the capture tells which headers only the wire holds', () => {
  /** A plain POST to another site as its wire shows it: the page set its content type, the browser wrote the rest. */
  const WIRE = [
    { name: 'Accept', value: '*/*' },
    { name: 'Accept-Language', value: 'en-US,en;q=0.9' },
    { name: 'Cache-Control', value: 'max-age=0' },
    { name: 'Content-Length', value: '19' },
    { name: 'Content-Type', value: 'text/plain; charset=UTF-8' },
    { name: 'Host', value: 'collect.openheaders.io' },
    { name: 'Origin', value: 'https://app.openheaders.io' },
  ];
  const BROWSERS = ['accept', 'accept-language', 'cache-control', 'content-length', 'host', 'origin'];
  const BODY = '{"name":"John Doe"}';

  const collected = (
    headers: HarRequest['headers'],
    wireOnly: string[] | undefined,
    request: Partial<HarRequest> = {},
  ): RequestLifecycle =>
    makeLifecycle({
      method: 'POST',
      har: [
        {
          ...makeEntry({ method: 'POST', headers, postData: { mimeType: 'text/plain', text: BODY }, ...request }),
          ...(wireOnly !== undefined ? { _ohWireOnlyRequestHeaders: wireOnly } : {}),
        },
      ],
    });

  it('hands back the headers the page set alone, and the cache mode in place of the header the browser wrote for it', () => {
    expect(judgeSendAgain(collected(WIRE, BROWSERS), NO_RULE)).toEqual({
      kind: 'send',
      safeMethod: false,
      request: {
        url: 'https://api.openheaders.io/v2/orders?state=open',
        method: 'POST',
        headers: [['Content-Type', 'text/plain; charset=UTF-8']],
        body: { content: BODY, encoding: '' },
        credentials: 'same-origin',
        cache: 'no-cache',
      },
    });
  });

  it('hands back what it did before where the capture read the request once: it cannot tell whose a header is', () => {
    const verdict = judgeSendAgain(collected(WIRE, undefined), NO_RULE);
    expect(verdict).toMatchObject({
      kind: 'send',
      request: {
        headers: [
          ['Accept', '*/*'],
          ['Accept-Language', 'en-US,en;q=0.9'],
          ['Cache-Control', 'max-age=0'],
          ['Content-Type', 'text/plain; charset=UTF-8'],
        ],
      },
    });
    expect(verdict).not.toHaveProperty('request.cache');
  });

  it('keeps a Cache-Control the page set itself, and reads no mode from it', () => {
    const own = BROWSERS.filter((name) => name !== 'cache-control');
    const verdict = judgeSendAgain(collected(WIRE, own), NO_RULE);
    expect(verdict).toMatchObject({
      kind: 'send',
      request: {
        headers: [
          ['Cache-Control', 'max-age=0'],
          ['Content-Type', 'text/plain; charset=UTF-8'],
        ],
      },
    });
    expect(verdict).not.toHaveProperty('request.cache');
  });

  it('reads a request kept from the cache off the pair of headers the browser wrote for it', () => {
    const headers = [
      { name: 'Cache-Control', value: 'no-cache' },
      { name: 'Pragma', value: 'no-cache' },
      { name: 'X-App', value: '1' },
    ];
    const kept = makeLifecycle({
      har: [{ ...makeEntry({ headers }), _ohWireOnlyRequestHeaders: ['cache-control', 'pragma'] }],
    });
    expect(judgeSendAgain(kept, NO_RULE)).toMatchObject({
      kind: 'send',
      request: { headers: [['X-App', '1']], cache: 'no-store' },
    });
  });

  it('reads it so too where the page set a Cache-Control of its own beside the browser’s Pragma', () => {
    const headers = [
      { name: 'Cache-Control', value: 'no-transform' },
      { name: 'Pragma', value: 'no-cache' },
    ];
    const kept = makeLifecycle({ har: [{ ...makeEntry({ headers }), _ohWireOnlyRequestHeaders: ['pragma'] }] });
    expect(judgeSendAgain(kept, NO_RULE)).toMatchObject({
      kind: 'send',
      request: { headers: [['Cache-Control', 'no-transform']], cache: 'no-store' },
    });
  });

  it.each<[string, { name: string; value: string }]>([
    ['a revalidation’s If-None-Match', { name: 'If-None-Match', value: '"v1"' }],
    ['a revalidation’s If-Modified-Since', { name: 'If-Modified-Since', value: 'Mon, 21 Dec 2026 09:49:06 GMT' }],
    ['a login the browser answered by itself', { name: 'Authorization', value: 'Basic am9objpkb2U=' }],
    ['a Cache-Control of another value', { name: 'Cache-Control', value: 'only-if-cached' }],
  ])('leaves %s to the browser, with no cache mode', (_what, header) => {
    const row = makeLifecycle({
      har: [
        {
          ...makeEntry({ headers: [header, { name: 'X-App', value: '1' }] }),
          _ohWireOnlyRequestHeaders: [header.name.toLowerCase()],
        },
      ],
    });
    const verdict = judgeSendAgain(row, NO_RULE);
    expect(verdict).toMatchObject({ kind: 'send', request: { headers: [['X-App', '1']] } });
    expect(verdict).not.toHaveProperty('request.cache');
  });

  it('reads no cache mode from a header a rule wrote: the rule writes it again', () => {
    const headers = [
      { name: 'Pragma', value: 'no-cache' },
      { name: 'X-App', value: '1' },
    ];
    const row = makeLifecycle({ har: [{ ...makeEntry({ headers }), _ohWireOnlyRequestHeaders: ['pragma'] }] });
    const verdict = judgeSendAgain(row, new Set(['pragma']));
    expect(verdict).toMatchObject({ kind: 'send', request: { headers: [['X-App', '1']] } });
    expect(verdict).not.toHaveProperty('request.cache');
  });

  it('holds a name against the list whatever its case on the wire', () => {
    const row = makeLifecycle({
      har: [
        {
          ...makeEntry({ headers: [{ name: 'cache-control', value: 'max-age=0' }] }),
          _ohWireOnlyRequestHeaders: ['cache-control'],
        },
      ],
    });
    expect(judgeSendAgain(row, NO_RULE)).toMatchObject({ kind: 'send', request: { headers: [], cache: 'no-cache' } });
  });

  it('reads an ended request’s names from its first entry, never from the row: the row’s are its last hop’s', () => {
    const row = makeLifecycle({
      har: [makeEntry({ headers: [{ name: 'Cache-Control', value: 'max-age=0' }] })],
      requestHeadersWireOnly: ['cache-control'],
    });
    const verdict = judgeSendAgain(row, NO_RULE);
    expect(verdict).toMatchObject({ kind: 'send', request: { headers: [['Cache-Control', 'max-age=0']] } });
    expect(verdict).not.toHaveProperty('request.cache');
  });

  it('reads the names from the row itself for a request with no answer yet', () => {
    const unanswered = makeLifecycle({
      phase: 'pending',
      har: [],
      loaderId: 'LOADER-1',
      requestHeaders: [
        { name: 'X-App', value: '1' },
        { name: 'Cache-Control', value: 'max-age=0' },
        { name: 'Accept', value: '*/*' },
      ],
      requestHeadersProvisional: false,
      requestHeadersWireOnly: ['cache-control', 'accept'],
    });
    expect(judgeSendAgain(unanswered, NO_RULE)).toEqual({
      kind: 'send',
      safeMethod: true,
      request: {
        url: 'https://api.openheaders.io/v2/orders?state=open',
        method: 'GET',
        headers: [['X-App', '1']],
        body: null,
        credentials: 'same-origin',
        cache: 'no-cache',
      },
    });
  });
});
