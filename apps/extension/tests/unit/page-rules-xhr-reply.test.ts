/**
 * What a page reads off an XHR a rule mocks, rewrites or adds headers to. The reference is the
 * browser's own reply: the same rule on a tab in Debug mode is answered below
 * the page. Real replies come from a server of the test's own, through jsdom's
 * own XHR.
 */

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { HeaderRule, ResponseAction, ResponseRule, RuleCondition } from '@openheaders/core/types';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { openPage, setPageRules, type TestPage } from '../helpers/page-rules';

const REAL = '{"real":true}';
/** No text: read as such and written again it would be other bytes. */
const BYTES = Buffer.from([0xff, 0x00, 0xfe]);
const EVENTS = ['readystatechange', 'loadstart', 'progress', 'load', 'loadend', 'error', 'abort'] as const;
const browserSend = XMLHttpRequest.prototype.send;

let server: Server;
let origin: string;
let page: TestPage;

beforeAll(async () => {
  server = createServer((req, res) => {
    if (req.url?.includes('gone')) {
      req.socket.destroy();
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Expose-Headers', '*');
    res.setHeader('Content-Type', req.url?.includes('xml') ? 'application/xml' : 'application/json');
    res.setHeader('X-Real', 'yes');
    if (req.url?.includes('slow')) {
      res.write(REAL.slice(0, 5));
      setTimeout(() => res.end(REAL.slice(5)), 60);
      return;
    }
    if (req.url?.includes('bytes')) {
      res.end(BYTES);
      return;
    }
    res.end(req.url?.includes('xml') ? '<real/>' : REAL);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

beforeEach(() => {
  page = openPage();
  XMLHttpRequest.prototype.send = browserSend;
});

afterEach(() => page.close());

function rule(uid: string, action: Partial<ResponseAction>, ...more: RuleCondition[]): ResponseRule {
  return {
    schemaVersion: 5,
    uid,
    path: `rules/${uid}`,
    name: uid,
    type: 'response',
    enabled: true,
    conditions: [{ uid: 'c0', type: 'url-filter', values: ['/quote'] }, ...more],
    action: {
      responseSource: 'network',
      bodyType: 'static',
      responseBody: '{"ran":true}',
      statusCode: 0,
      contentType: '',
      responseHeaders: {},
      ...action,
    },
  };
}
const mock = (action: Partial<ResponseAction> = {}) => rule('mock', { responseSource: 'mock', ...action });
const rewrite = (action: Partial<ResponseAction> = {}) => rule('rewrite', action);
const merge = (uid: string, value: string, ...more: RuleCondition[]): HeaderRule => ({
  schemaVersion: 5,
  uid,
  path: `rules/${uid}`,
  name: uid,
  type: 'header',
  enabled: true,
  conditions: [{ uid: 'c0', type: 'url-filter', values: ['/quote'] }, ...more],
  action: {
    requestHeaders: [],
    responseHeaders: [{ uid: 'h0', operation: 'merge', headerName: 'X-Real', value }],
  },
});
const scripted = (uid: string, returns: string) =>
  rule(uid, { bodyType: 'dynamic', responseBody: `function modifyResponse(args) { ${returns} }` });

/** An XHR with everything it dispatches, to a listener and to the page's own handler. */
function listen(xhr = new XMLHttpRequest()): { xhr: XMLHttpRequest; heard: string[]; handled: string[] } {
  const heard: string[] = [];
  const handled: string[] = [];
  for (const type of EVENTS) {
    const say = (): string => (type === 'readystatechange' ? `${type} ${xhr.readyState}` : type);
    xhr.addEventListener(type, () => heard.push(say()));
    xhr[`on${type}`] = () => handled.push(say());
  }
  return { xhr, heard, handled };
}

function ask(path: string, type: XMLHttpRequestResponseType = '', xhr = new XMLHttpRequest()): Promise<XMLHttpRequest> {
  return new Promise((resolve) => {
    xhr.open('GET', origin + path);
    xhr.responseType = type;
    xhr.addEventListener('loadend', () => resolve(xhr), { once: true });
    xhr.send();
  });
}

describe('a mocked XHR', () => {
  it('comes to its end as a real one does, for listeners and handlers', async () => {
    setPageRules([mock()]);
    const { xhr, heard, handled } = listen();
    await ask('/quote', '', xhr);
    expect(heard).toEqual([
      'readystatechange 1',
      'loadstart',
      'readystatechange 2',
      'readystatechange 3',
      'progress',
      'readystatechange 4',
      'load',
      'loadend',
    ]);
    expect(handled).toEqual(heard);
  });

  it('says what its rule says, and nothing before it has answered', async () => {
    setPageRules([mock({ statusCode: 404, responseHeaders: { 'X-Own': 'mine' } })]);
    const xhr = new XMLHttpRequest();
    xhr.open('GET', `${origin}/quote#part`);
    xhr.send();
    expect([xhr.readyState, xhr.status, xhr.responseText]).toEqual([1, 0, '']);

    await expect.poll(() => xhr.readyState).toBe(4);
    expect([xhr.status, xhr.statusText, xhr.responseText]).toEqual([404, '', '{"ran":true}']);
    expect(xhr.responseURL).toBe(`${origin}/quote`);
    expect(xhr.getResponseHeader('X-OWN')).toBe('mine');
    expect(xhr.getResponseHeader('X-Absent')).toBeNull();
    expect(xhr.getAllResponseHeaders()).toBe('content-type: application/json\r\nx-own: mine\r\n');
  });

  it('answers a synchronous one at once', () => {
    setPageRules([mock()]);
    const { xhr, heard } = listen();
    xhr.open('GET', `${origin}/quote`, false);
    xhr.send();
    expect(xhr.responseText).toBe('{"ran":true}');
    expect(heard).toEqual(['readystatechange 1', 'readystatechange 4', 'load', 'loadend']);
  });

  it('is given up as a real one is, before its answer and after', async () => {
    setPageRules([mock()]);
    const { xhr, heard } = listen();
    xhr.open('GET', `${origin}/quote`);
    xhr.send();
    xhr.abort();
    expect(heard).toEqual(['readystatechange 1', 'loadstart', 'readystatechange 4', 'abort', 'loadend']);
    expect([xhr.readyState, xhr.status, xhr.responseText]).toEqual([0, 0, '']);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(heard).toHaveLength(5);

    await ask('/quote', '', xhr);
    expect(xhr.responseText).toBe('{"ran":true}');
    xhr.abort();
    expect([xhr.readyState, xhr.status, xhr.responseText]).toEqual([0, 0, '']);
  });

  it('is the browser’s again when the page opens it for another address', async () => {
    setPageRules([mock()]);
    const xhr = await ask('/quote', 'json');
    expect(xhr.response).toEqual({ ran: true });

    xhr.open('GET', `${origin}/other`);
    expect([xhr.readyState, xhr.status, xhr.responseType]).toEqual([1, 0, 'json']);
    await ask('/other', 'json', xhr);
    expect(xhr.response).toEqual({ real: true });
    expect(Object.keys(Object.getOwnPropertyDescriptors(xhr))).not.toContain('status');
  });

  it('tells its end also where a listener opened it again', async () => {
    setPageRules([mock()]);
    const { xhr, heard } = listen();
    xhr.addEventListener('load', () => xhr.open('GET', `${origin}/other`), { once: true });
    xhr.open('GET', `${origin}/quote`);
    xhr.send();
    await expect.poll(() => heard).toContain('load');
    expect(heard.slice(-3)).toEqual(['load', 'readystatechange 1', 'loadend']);
    expect([xhr.readyState, xhr.status]).toEqual([1, 0]);
  });
});

describe.each([
  ['mocked', mock],
  ['rewritten', rewrite],
])('a %s XHR gives its reply in the type the page asked for', (_name, make) => {
  it('json', async () => {
    setPageRules([make()]);
    const xhr = await ask('/quote', 'json');
    expect(xhr.responseType).toBe('json');
    expect(xhr.response).toEqual({ ran: true });
    expect(xhr.response).toBe(xhr.response);
    expect(() => xhr.responseText).toThrow();
  });

  it('json that does not parse is null', async () => {
    setPageRules([make({ responseBody: 'ran' })]);
    expect((await ask('/quote', 'json')).response).toBeNull();
  });

  it('arraybuffer and blob', async () => {
    setPageRules([make({ responseBody: 'é', contentType: 'text/plain' })]);
    expect([...new Uint8Array((await ask('/quote', 'arraybuffer')).response)]).toEqual([0xc3, 0xa9]);
    const { response } = await ask('/quote', 'blob');
    expect(response).toBeInstanceOf(Blob);
    expect([response.type, response.size]).toEqual(['text/plain', 2]);
  });

  it('a document, by either property', async () => {
    setPageRules([make({ responseBody: '<ran/>', contentType: 'application/xml' })]);
    const asked = await ask('/quote', 'document');
    expect(asked.response.documentElement.outerHTML).toBe('<ran/>');
    expect(asked.responseXML).toBe(asked.response);
    const text = await ask('/quote');
    expect([text.response, text.responseXML?.documentElement.nodeName]).toEqual(['<ran/>', 'ran']);

    setPageRules([make({ responseBody: 'ran', contentType: 'application/xml' })]);
    expect((await ask('/quote', 'document')).response).toBeNull();
  });
});

describe('a rewritten XHR', () => {
  it('is rewritten for every listener, whenever it was added', async () => {
    setPageRules([rewrite()]);
    const read: string[] = [];
    const xhr = new XMLHttpRequest();
    const add = (when: string): void =>
      xhr.addEventListener('readystatechange', () => {
        if (xhr.readyState === 4) read.push(`${when}: ${xhr.responseText}`);
        else if (xhr.readyState === 3) read.push(`partly: ${xhr.responseText}`);
      });
    add('before open');
    xhr.open('GET', `${origin}/quote`);
    add('before send');
    xhr.send();
    add('after send');
    await expect.poll(() => read.length).toBeGreaterThanOrEqual(3);
    expect(read.filter((line) => !line.startsWith('partly'))).toEqual([
      'before open: {"ran":true}',
      'before send: {"ran":true}',
      'after send: {"ran":true}',
    ]);
    expect(read.filter((line) => line.startsWith('partly')).every((line) => line === 'partly: ')).toBe(true);
    expect(page.fired()).toEqual(['rewrite']);
  });

  it('carries the rule’s status and headers over the real ones, and no length of the real body', async () => {
    setPageRules([rewrite({ statusCode: 201, contentType: 'text/plain', responseHeaders: { 'X-Own': 'mine' } })]);
    const xhr = await ask('/quote');
    expect([xhr.status, xhr.statusText, xhr.responseURL]).toEqual([201, 'OK', `${origin}/quote`]);
    expect(xhr.getResponseHeader('content-type')).toBe('text/plain');
    expect(xhr.getResponseHeader('x-own')).toBe('mine');
    expect(xhr.getResponseHeader('x-real')).toBe('yes');
    expect(xhr.getResponseHeader('content-length')).toBeNull();
  });

  it('several rules: the first one meets the real reply, each next one what it made', async () => {
    setPageRules([
      scripted('reply-1', 'return args.response + ">1";'),
      scripted('reply-2', 'return args.response + ">2";'),
    ]);
    expect((await ask('/quote')).responseText).toBe(`${REAL}>1>2`);

    setPageRules([mock({ responseBody: 'mocked' }), scripted('reply-2', 'return args.response + ">2";')]);
    expect((await ask('/quote')).responseText).toBe('mocked>2');
  });

  it.each(['', 'json', 'arraybuffer', 'blob'] as const)(
    'gives the real reply whole where the rule leaves it, as "%s"',
    async (type) => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const text = async ({ response }: XMLHttpRequest): Promise<string> => {
        if (type === 'json') return JSON.stringify(response);
        if (type === 'arraybuffer') return new TextDecoder().decode(response);
        return type === 'blob' ? String(response.size) : response;
      };
      const whole = type === 'blob' ? String(REAL.length) : REAL;
      const absent: RuleCondition = { uid: 'c1', type: 'response-header', headerName: 'X-Absent', values: [] };

      setPageRules([rule('gated', {}, absent)]);
      expect(await text(await ask('/quote', type))).toBe(whole);
      expect(page.fired()).toEqual([]);

      setPageRules([scripted('throws', 'throw new Error("mine");')]);
      const xhr = await ask('/quote', type);
      expect(await text(xhr)).toBe(whole);
      expect(xhr.getResponseHeader('x-real')).toBe('yes');
      expect(error).toHaveBeenCalledTimes(1);
      error.mockRestore();
    },
  );

  it('leaves what the page put on the XHR itself', async () => {
    setPageRules([rewrite()]);
    const xhr = new XMLHttpRequest();
    const before = vi.fn(() => 'page');
    const after = vi.fn(() => 'page');
    xhr.getResponseHeader = before;
    const reply = ask('/quote', '', xhr);
    xhr.getAllResponseHeaders = after;
    await reply;
    expect([xhr.getResponseHeader('x'), xhr.getAllResponseHeaders()]).toEqual(['page', 'page']);
    expect(xhr.responseText).toBe('{"ran":true}');
  });

  it('a request that fails says so to every listener and handler', async () => {
    setPageRules([rewrite()]);
    const { xhr, heard, handled } = listen();
    await ask('/quote/gone', 'json', xhr);
    expect(heard.slice(-3)).toEqual(['readystatechange 4', 'error', 'loadend']);
    expect(handled).toEqual(heard);
    expect([xhr.status, xhr.response]).toEqual([0, null]);
  });

  it('the rule acts, and tells both sides, also where the page reads nothing', async () => {
    setPageRules([rewrite({ statusCode: 201 })]);
    await ask('/quote', 'json');
    expect(page.reports().filter(({ type }) => type === 'tabResponseOverride')).toEqual([
      expect.objectContaining({
        served: expect.objectContaining({ statusCode: 201, body: { content: '{"ran":true}', encoding: '' } }),
        original: expect.objectContaining({ statusCode: 200, body: { content: REAL, encoding: '' } }),
      }),
    ]);
  });
});

describe('an XHR whose reply a rule adds headers to', () => {
  const realHeader = (xhr: XMLHttpRequest): (string | null)[] => [
    xhr.getResponseHeader('x-real'),
    /x-real: (.*)\r\n/.exec(xhr.getAllResponseHeaders())?.[1] ?? null,
  ];

  it('has them from when the browser has its headers, and the rule acts once', async () => {
    setPageRules([merge('merge', 'm')]);
    const seen: unknown[] = [];
    const xhr = new XMLHttpRequest();
    xhr.onreadystatechange = () => seen.push([xhr.readyState, ...realHeader(xhr)]);
    await ask('/quote', 'json', xhr);
    expect(seen.filter((entry, at) => JSON.stringify(entry) !== JSON.stringify(seen[at - 1]))).toEqual([
      [1, null, null],
      [2, 'yes, m', 'yes, m'],
      [3, 'yes, m', 'yes, m'],
      [4, 'yes, m', 'yes, m'],
    ]);
    expect(xhr.response).toEqual({ real: true });
    expect(page.fired()).toEqual(['merge']);
  });

  it('is read as it comes in, and its bytes are the server’s', async () => {
    setPageRules([merge('merge', 'm')]);
    const parts = new Set<string>();
    const slow = new XMLHttpRequest();
    slow.onprogress = () => parts.add(slow.responseText);
    await ask('/quote/slow', '', slow);
    expect([...parts][0]).toBe(REAL.slice(0, 5));
    const { response } = await ask('/quote/bytes', 'arraybuffer');
    expect([...new Uint8Array(response)]).toEqual([...BYTES]);
  });

  it('several add in turn, over a mock and a rewritten reply too', async () => {
    const both = [merge('first', '1'), merge('second', '2')];
    setPageRules(both);
    expect(realHeader(await ask('/quote'))).toEqual(['yes, 1, 2', 'yes, 1, 2']);
    setPageRules([mock({ responseHeaders: { 'X-Real': 'mocked' } }), ...both]);
    expect(realHeader(await ask('/quote'))).toEqual(['mocked, 1, 2', 'mocked, 1, 2']);
    setPageRules([rewrite(), ...both]);
    const rewritten = await ask('/quote', 'json');
    expect([...realHeader(rewritten), rewritten.response]).toEqual(['yes, 1, 2', 'yes, 1, 2', { ran: true }]);
  });

  it('keeps its bytes also where a rule beside it leaves the body as it is', async () => {
    setPageRules([scripted('throws', 'throw new Error()'), merge('merge', 'm')]);
    const xhr = await ask('/quote/bytes', 'arraybuffer');
    expect([...new Uint8Array(xhr.response)]).toEqual([...BYTES]);
    expect(realHeader(xhr)).toEqual(['yes, m', 'yes, m']);
  });

  it('stays the browser’s where the rule does not take the reply, where it fails, and when opened anew', async () => {
    setPageRules([
      merge('merge', 'm', { uid: 'c1', type: 'response-header', headerName: 'X-Absent', values: [] } as RuleCondition),
    ]);
    expect(realHeader(await ask('/quote'))).toEqual(['yes', 'yes']);
    expect(page.fired()).toEqual([]);

    setPageRules([merge('merge', 'm')]);
    const { xhr, heard } = listen();
    await ask('/quote/gone', '', xhr);
    expect(heard.slice(-3)).toEqual(['readystatechange 4', 'error', 'loadend']);
    expect(realHeader(xhr)).toEqual([null, null]);
    expect(realHeader(await ask('/other', '', xhr))).toEqual(['yes', 'yes']);
    expect(Object.hasOwn(xhr, 'getResponseHeader')).toBe(false);
  });
});
