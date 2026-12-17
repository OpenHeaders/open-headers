/**
 * What a request meets when several rules take it, through the worker's own
 * entry and with the browser's injection run in this page.
 *
 * The last rule meets the call first and the reply last: header merges before
 * the rest, then response, request body and delay in the list's order from its
 * end. A socket's or a stream's messages from the server meet the first rule
 * first; a message the page sends meets the last one first.
 */

import type { Rule, RuleCondition } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { __testInjectForUrl, updateScriptableRules } from '@/background/inject-manager';
import { openPage, streamWindow, type TestPage } from '../helpers/page-rules';

const URL_ = new URL('/quote', document.baseURI).href;
const base = { schemaVersion: 5 as const, path: 'rules/r', enabled: true };
const quote: RuleCondition[] = [{ uid: 'c0', type: 'url-filter', values: ['/quote'] }];

const body = (name: string): Rule => ({
  ...base,
  uid: name,
  name,
  type: 'request-body',
  conditions: quote,
  action: {
    bodyType: 'dynamic',
    requestBody: `function modifyRequestBody(args) { return args.body + '>${name}'; }`,
    resourceType: 'rest',
  },
});
const reply = (name: string): Rule => ({
  ...base,
  uid: name,
  name,
  type: 'response',
  conditions: quote,
  action: {
    responseSource: 'network',
    bodyType: 'dynamic',
    responseBody: `function modifyResponse(args) { return args.response + '>${name}'; }`,
    statusCode: 0,
    contentType: '',
    responseHeaders: {},
  },
});
const delay = (name: string): Rule => ({
  ...base,
  uid: name,
  name,
  type: 'delay',
  conditions: quote,
  action: { delayMs: 1 },
});
const merge = (name: string): Rule => ({
  ...base,
  uid: name,
  name,
  type: 'header',
  conditions: quote,
  action: {
    requestHeaders: [{ uid: 'm1', operation: 'merge', headerName: 'X-Sent', value: name }],
    responseHeaders: [{ uid: 'm2', operation: 'merge', headerName: 'X-Got', value: name }],
  },
});
const socket = (name: string, direction: 'send' | 'receive', filter: string): Rule => ({
  ...base,
  uid: name,
  name,
  type: 'ws',
  conditions: [{ uid: 'c1', type: 'url-filter', values: ['wss://stream.openheaders.io/*'] }],
  action: { operation: 'modify', direction, payload: name, messageFilter: { matchType: 'contains', value: filter } },
});
const stream = (name: string): Rule => ({
  ...base,
  uid: name,
  name,
  type: 'sse',
  conditions: quote,
  action: { operation: 'modify', payload: name },
});

/** Header merges and socket rules stand between the others on purpose. */
const RULES = [
  reply('reply-1'),
  merge('merge-1'),
  body('body-1'),
  socket('send-1', 'send', 'send-2'),
  delay('delay-1'),
  body('body-2'),
  merge('merge-2'),
  reply('reply-2'),
  socket('send-2', 'send', 'plain'),
];

let page: TestPage;

beforeEach(() => {
  page = openPage(async () => new Response('server', { headers: { 'X-Got': 'server' } }));
});

afterEach(() => {
  updateScriptableRules([]);
  page.close();
});

async function load(rules: Rule[]): Promise<void> {
  updateScriptableRules(rules);
  await __testInjectForUrl(1, document.baseURI);
}

describe('several rules on one request', () => {
  it('fetch: the last rule meets the call first, the reply last', async () => {
    await load(RULES);
    const answer = await window.fetch(URL_, { method: 'POST', body: 'page', headers: { 'X-Sent': 'page' } });

    const [, init] = page.server.mock.calls[0]!;
    expect(init?.body).toBe('page>body-2>body-1');
    expect(new Headers(init?.headers).get('X-Sent')).toBe('page, merge-2, merge-1');
    expect(await answer.text()).toBe('server>reply-1>reply-2');
    expect(answer.headers.get('X-Got')).toBe('server, merge-1, merge-2');
    expect(page.fired()).toEqual([
      'merge-2',
      'merge-1',
      'reply-2',
      'body-2',
      'delay-1',
      'body-1',
      'reply-1',
      'merge-1',
      'merge-2',
    ]);
  });

  it('XHR: the same order on the way out', async () => {
    await load(RULES);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', URL_);
    xhr.setRequestHeader('X-Sent', 'page');
    xhr.send('page');
    await expect.poll(() => page.xhrSent()).toEqual(['page>body-2>body-1']);
    expect(page.xhrHeaders()).toEqual([
      ['X-Sent', 'page'],
      ['X-Sent', 'page, merge-2'],
      ['X-Sent', 'page, merge-2, merge-1'],
    ]);
    expect(page.fired()).toEqual(['merge-2', 'merge-1', 'reply-2', 'body-2', 'delay-1', 'body-1', 'reply-1']);
  });

  it('a socket: the page’s message meets the last rule first', async () => {
    await load(RULES);
    const ws = new streamWindow.WebSocket('wss://stream.openheaders.io/feed');
    ws.send('plain');
    expect(ws.sent).toEqual(['send-1']);
    expect(page.fired()).toEqual(['send-2', 'send-1']);
  });

  it('a socket or a stream: the server’s message meets the first rule alone', async () => {
    await load([socket('got-1', 'receive', ''), socket('got-2', 'receive', ''), stream('event-1'), stream('event-2')]);
    const ws = new streamWindow.WebSocket('wss://stream.openheaders.io/feed');
    const es = new streamWindow.EventSource(URL_);
    const seen: unknown[] = [];
    for (const target of [ws, es]) {
      target.addEventListener('message', (event) => seen.push((event as MessageEvent).data));
      target.dispatchEvent(new MessageEvent('message', { data: 'server' }));
    }
    expect(seen).toEqual(['got-1', 'event-1']);
    expect(page.fired()).toEqual(['got-1', 'event-1']);
  });
});
