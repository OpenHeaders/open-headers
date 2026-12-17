/**
 * A rule meets what the page sends whole, whichever way the page says it: an
 * address with options, a `Request` that carries everything itself, or both.
 * A rule changes its own part and leaves the rest, and where it has nothing to
 * act on the page's call goes on as it came.
 */

import type {
  HeaderRule,
  RequestBodyAction,
  RequestBodyRule,
  ResponseAction,
  ResponseRule,
} from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openPage, setPageRules, type TestPage } from '../helpers/page-rules';

const URL_ = 'https://api.openheaders.io/quote';
const GET_USERS = JSON.stringify({ operationName: 'getUsers' });
const byOperation = {
  resourceType: 'graphql',
  graphqlFilter: { key: 'operationName', operator: 'Equals', value: 'getUsers' },
} as const;
const base = {
  schemaVersion: 5 as const,
  path: 'rules/r',
  name: 'R',
  enabled: true,
  conditions: [{ uid: 'c0', type: 'url-filter' as const, values: ['/quote'] }],
};

const bodyRule = (action: Partial<RequestBodyAction> = {}): RequestBodyRule => ({
  ...base,
  uid: 'body',
  type: 'request-body',
  action: { bodyType: 'static', requestBody: 'ran', resourceType: 'rest', ...action },
});
const scriptedBody = bodyRule({
  bodyType: 'dynamic',
  requestBody: 'function modifyRequestBody(args) { return args.body + ">ran"; }',
});
const replyRule = (action: Partial<ResponseAction>): ResponseRule => ({
  ...base,
  uid: 'reply',
  type: 'response',
  action: {
    responseSource: 'mock',
    bodyType: 'static',
    responseBody: 'ran',
    statusCode: 0,
    contentType: '',
    responseHeaders: {},
    ...action,
  },
});
const mergeRule = (mergeSeparator?: string): HeaderRule => ({
  ...base,
  uid: 'merge',
  type: 'header',
  action: {
    requestHeaders: [{ uid: 'm1', operation: 'merge', headerName: 'X-Sent', value: 'ran', mergeSeparator }],
    responseHeaders: [],
  },
});

let page: TestPage;

beforeEach(() => {
  page = openPage();
});

afterEach(() => page.close());

/** What reached the server, as the browser would make it of the call. */
function sent(): Request {
  const [input, init] = page.server.mock.calls.at(-1)!;
  return new Request(input, init);
}

const post = (init: RequestInit = {}): Request => new Request(URL_, { method: 'POST', body: 'page', ...init });

describe('fetch(new Request(…)): a header merge', () => {
  it('adds to the Request’s own headers and keeps the rest of it', async () => {
    setPageRules([mergeRule()]);
    const { signal } = new AbortController();
    await window.fetch(
      post({ headers: { 'X-Sent': 'page', 'X-Kept': 'kept' }, credentials: 'include', cache: 'no-store', signal }),
    );
    const request = sent();
    expect(request.headers.get('X-Sent')).toBe('page, ran');
    expect(request.headers.get('X-Kept')).toBe('kept');
    expect([request.method, request.credentials, request.cache]).toEqual(['POST', 'include', 'no-store']);
    expect(await request.text()).toBe('page');
  });

  it('options beside the Request win over it, as in the browser', async () => {
    setPageRules([mergeRule()]);
    await window.fetch(post({ headers: { 'X-Sent': 'request' } }), { headers: { 'X-Sent': 'options' } });
    expect(sent().headers.get('X-Sent')).toBe('options, ran');
  });
});

describe('fetch(new Request(…)): a request body rule', () => {
  it('puts its own body in, at once, and keeps the rest', async () => {
    setPageRules([bodyRule()]);
    const call = window.fetch(post({ headers: { 'X-Kept': 'kept' }, credentials: 'omit' }));
    expect(page.server).toHaveBeenCalledTimes(1);
    await call;
    const request = sent();
    expect([request.headers.get('X-Kept'), request.credentials]).toEqual(['kept', 'omit']);
    expect(await request.text()).toBe('ran');
    expect(page.fired()).toEqual(['body']);
  });

  it('gives the person’s function the Request’s body, an empty one too, and none where there is none', async () => {
    setPageRules([scriptedBody]);
    await window.fetch(post());
    expect(await sent().text()).toBe('page>ran');
    await window.fetch(post({ body: '' }));
    expect(await sent().text()).toBe('>ran');
    await window.fetch(new Request(URL_, { method: 'POST' }));
    expect(await sent().text()).toBe('');
    expect(page.fired()).toEqual(['body', 'body']);
  });

  it('judges a GraphQL filter on the Request’s body', async () => {
    setPageRules([bodyRule(byOperation)]);
    await window.fetch(post({ body: GET_USERS }));
    expect(await sent().text()).toBe('ran');
    await window.fetch(post());
    expect(await sent().text()).toBe('page');
    expect(page.fired()).toEqual(['body']);
  });

  it('takes the body of the options where they carry one', async () => {
    setPageRules([scriptedBody]);
    await window.fetch(post(), { body: 'options' });
    expect(await sent().text()).toBe('options>ran');
  });

  it('spends the page’s Request, as the browser does', async () => {
    setPageRules([bodyRule()]);
    const request = post();
    await window.fetch(request);
    expect(request.bodyUsed).toBe(true);
    await expect(window.fetch(request)).rejects.toThrow(TypeError);
  });

  it('follows the Request’s signal', async () => {
    setPageRules([bodyRule()]);
    const controller = new AbortController();
    await window.fetch(post({ signal: controller.signal }));
    const request = sent();
    controller.abort();
    expect(request.signal.aborted).toBe(true);
  });
});

describe('a page on its way out', () => {
  const slow = { ...base, uid: 'slow', type: 'delay' as const, action: { delayMs: 5_000 } };

  afterEach(() => void window.dispatchEvent(new Event('pageshow')));

  it.each([
    ['a scripted body', scriptedBody],
    ['a body by its GraphQL operation', bodyRule(byOperation)],
    ['a reply by its GraphQL operation', replyRule({ ...byOperation, responseSource: 'network' })],
    [
      'a scripted reply',
      replyRule({
        responseSource: 'network',
        bodyType: 'dynamic',
        responseBody: 'function modifyResponse(args) { return args.response; }',
      }),
    ],
    ['a delay', slow],
  ])('what it sends then is sent at once, not kept for %s', async (_, rule) => {
    setPageRules([rule]);
    window.dispatchEvent(new Event('pagehide'));
    const request = post({ body: GET_USERS, keepalive: true });
    void window.fetch(request);
    expect(page.server).toHaveBeenCalledTimes(1);
    expect(await sent().text()).toBe(GET_USERS);
  });

  it('a body the rule need not read is changed all the same', async () => {
    setPageRules([bodyRule()]);
    window.dispatchEvent(new Event('pagehide'));
    void window.fetch(post());
    expect(await sent().text()).toBe('ran');
    void window.fetch(URL_, { method: 'POST', body: 'page' });
    expect(await sent().text()).toBe('ran');
  });

  it('brought back by the browser it is a page as before', async () => {
    setPageRules([scriptedBody]);
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('pageshow'));
    await window.fetch(post());
    expect(await sent().text()).toBe('page>ran');
  });
});

describe('a request that can have no body', () => {
  it.each(['GET', 'get', 'HEAD'])('%s goes on as it came', async (method) => {
    setPageRules([bodyRule()]);
    const init = { method, headers: { 'X-Kept': 'kept' } };
    await window.fetch(URL_, init);
    expect(page.server.mock.calls[0]).toEqual([URL_, init]);
    const xhr = new XMLHttpRequest();
    xhr.open(method, URL_);
    xhr.send();
    expect(page.xhrSent()).toEqual([undefined]);
    expect(page.fired()).toEqual([]);
  });
});

describe('fetch(new Request(…)): a response rule', () => {
  it('judges a GraphQL filter on the Request’s body, and leaves that body to be sent', async () => {
    setPageRules([replyRule(byOperation)]);
    expect(await (await window.fetch(post({ body: GET_USERS }))).text()).toBe('ran');
    expect(page.server).not.toHaveBeenCalled();
    expect(await (await window.fetch(post())).text()).toBe('server');
    expect(await sent().text()).toBe('page');
  });

  it('tells the person’s function what the Request sent', async () => {
    const told = 'return JSON.stringify([args.method, args.requestBody, args.requestData, args.requestHeaders]);';
    setPageRules([replyRule({ bodyType: 'dynamic', responseBody: `function buildResponse(args) { ${told} }` })]);
    expect(await (await window.fetch(post())).json()).toEqual(['POST', 'page', null, null]);

    setPageRules([
      replyRule({
        responseSource: 'network',
        bodyType: 'dynamic',
        responseBody: `function modifyResponse(args) { ${told} }`,
      }),
    ]);
    const reply = await window.fetch(post({ headers: { 'X-Kept': 'kept' } }));
    expect(await reply.json()).toEqual(['POST', null, 'page', expect.objectContaining({ 'x-kept': 'kept' })]);
  });
});

describe('fetch: a reply that has no body to give', () => {
  it('a 204, mocked or real, comes with none', async () => {
    setPageRules([replyRule({ statusCode: 204 })]);
    const mocked = await window.fetch(URL_);
    expect([mocked.status, await mocked.text()]).toEqual([204, '']);

    page.server.mockImplementation(async () => new Response(null, { status: 204 }));
    setPageRules([replyRule({ responseSource: 'network' })]);
    const real = await window.fetch(URL_);
    expect([real.status, await real.text()]).toEqual([204, '']);
  });

  it('one the page may not look into is handed on', async () => {
    const opaque = new Response('hidden');
    Object.defineProperty(opaque, 'status', { value: 0 });
    page.server.mockImplementation(async () => opaque);
    const merge = mergeRule();
    merge.action.responseHeaders = [{ uid: 'm2', operation: 'merge', headerName: 'X-Got', value: 'ran' }];
    setPageRules([replyRule({ responseSource: 'network' }), merge]);
    expect(await window.fetch(URL_, { mode: 'no-cors' })).toBe(opaque);
  });
});

describe('XHR: a header merge', () => {
  it.each([
    [undefined, 'a, b, ran'],
    [' ', 'a, b ran'],
  ])('sends what the page set once, with the rule’s value after it (separator: %s)', (separator, whole) => {
    setPageRules([mergeRule(separator)]);
    const xhr = new XMLHttpRequest();
    const opened = vi.fn();
    xhr.open('POST', URL_);
    xhr.addEventListener('readystatechange', opened);
    xhr.setRequestHeader('X-Sent', 'a');
    xhr.setRequestHeader('x-sent', 'b');
    xhr.setRequestHeader('X-Kept', 'kept');
    xhr.send('page');
    expect(page.xhrHeaders()).toEqual({ 'X-Sent': whole, 'X-Kept': 'kept' });
    expect(page.xhrSent()).toEqual(['page']);
    expect(opened).not.toHaveBeenCalled();
  });

  it('sets a header the page did not', () => {
    setPageRules([mergeRule()]);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', URL_);
    xhr.send('page');
    expect(page.xhrHeaders()).toEqual({ 'X-Sent': 'ran' });
  });
});

describe('XHR: a request a rule holds', () => {
  const slow = (delayMs: number) => ({ ...base, uid: 'slow', type: 'delay' as const, action: { delayMs } });

  it('a synchronous one cannot be held', () => {
    setPageRules([slow(5)]);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', URL_, false);
    xhr.send('page');
    expect(page.xhrSent()).toEqual(['page']);
    expect(page.fired()).toEqual([]);
  });

  it('is not sent once the page has opened the XHR for another', async () => {
    setPageRules([slow(5)]);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', URL_);
    xhr.send('first');
    xhr.open('POST', 'https://api.openheaders.io/other');
    xhr.send('second');
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(page.xhrSent()).toEqual(['second']);
  });
});
