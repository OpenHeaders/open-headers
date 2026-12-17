/**
 * A rule edit reaches an open page as another list, and nothing else in the
 * page changes: a reference the page kept follows the rules that stand now,
 * and what the page put around `fetch` stays where it is. The script and its
 * list go in side by side, so either may come first.
 */

import type { DelayRule, ResponseRule, Rule, WsRule } from '@openheaders/core/types';
import { compilePageRuleList, PAGE_RULES_SLOT } from '@openheaders/rule-engine/page-rules';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deliverList,
  FakeEventSource,
  FakeWebSocket,
  openPage,
  putScript,
  setPageRules,
  startScript,
  streamWindow,
  type TestPage,
} from '../helpers/page-rules';

const base = { schemaVersion: 5 as const, path: 'rules/r', name: 'R', enabled: true };
const URL_ = new URL('/echo/mocked', document.baseURI).href;

function mockRule(body: string): ResponseRule {
  return {
    ...base,
    uid: 'mck00088',
    type: 'response',
    conditions: [{ uid: 'tcd00080', type: 'url-filter', values: ['/echo/mocked'] }],
    action: {
      responseSource: 'mock',
      statusCode: 200,
      responseHeaders: {},
      responseBody: body,
      contentType: 'application/json',
      bodyType: 'static',
      resourceType: 'rest',
    },
  };
}

const delayRule: DelayRule = {
  ...base,
  uid: 'dly00001',
  type: 'delay',
  conditions: [{ uid: 'tcd00081', type: 'url-filter', values: ['/slow'] }],
  action: { delayMs: 1 },
};

const socketRule = (payload: string): WsRule => ({
  ...base,
  uid: 'wsr00001',
  type: 'ws',
  conditions: [{ uid: 'tcd00082', type: 'url-filter', values: ['wss://stream.openheaders.io/*'] }],
  action: { operation: 'modify', direction: 'receive', payload },
});

let page: TestPage;
const textOf = async (reply: Promise<Response>): Promise<string> => (await reply).text();

beforeEach(() => {
  page = openPage();
});

afterEach(() => page.close());

describe('a rule edit on an open page', () => {
  it('replaces what stands: a changed, an added and a removed rule', async () => {
    setPageRules([mockRule('one')]);
    expect(await textOf(window.fetch(URL_))).toBe('one');

    setPageRules([mockRule('two'), delayRule]);
    expect(await textOf(window.fetch(URL_))).toBe('two');
    await window.fetch('/slow');
    expect(page.fired()).toEqual(['mck00088', 'mck00088', 'dly00001']);

    setPageRules([]);
    expect(await textOf(window.fetch(URL_))).toBe('server');
    expect(page.fired()).toHaveLength(3);
  });

  it('is met by the `fetch` the page kept, and by XHR', async () => {
    setPageRules([delayRule]);
    const kept = window.fetch;
    setPageRules([delayRule, mockRule('new')]);

    expect(window.fetch).toBe(kept);
    expect(await textOf(kept(URL_))).toBe('new');
    const xhr = new XMLHttpRequest();
    xhr.open('GET', URL_);
    xhr.send();
    await expect.poll(() => xhr.responseText).toBe('new');
  });

  it('leaves what the page put around `fetch`', async () => {
    setPageRules([delayRule]);
    const ours = window.fetch;
    const wrapped = vi.fn<typeof fetch>((...args) => ours(...args));
    window.fetch = wrapped;

    setPageRules([mockRule('new')]);

    expect(window.fetch).toBe(wrapped);
    expect(await textOf(window.fetch(URL_))).toBe('new');
    expect(wrapped).toHaveBeenCalledTimes(1);
    expect(page.fired()).toEqual(['mck00088']);
  });

  it('an open socket keeps the rules it was opened under', () => {
    const open = (): { ws: FakeWebSocket; seen: unknown[] } => {
      const ws = new streamWindow.WebSocket('wss://stream.openheaders.io/feed');
      const seen: unknown[] = [];
      ws.addEventListener('message', (event) => seen.push((event as MessageEvent).data));
      return { ws, seen };
    };
    setPageRules([socketRule('one')]);
    const before = open();
    setPageRules([socketRule('two')]);
    const after = open();
    for (const { ws } of [before, after]) ws.dispatchEvent(new MessageEvent('message', { data: 'server' }));
    expect([before.seen, after.seen]).toEqual([['one'], ['two']]);
  });

  it('runs a scripted rule’s code once, when a request first needs it', async () => {
    const tags = vi.mocked(document.head.appendChild);
    const scripted = mockRule('let n = 0; function buildResponse() { return String(++n); }');
    scripted.action.bodyType = 'dynamic';

    setPageRules([scripted]);
    await window.fetch('/elsewhere');
    expect(tags).not.toHaveBeenCalled();

    expect(await textOf(window.fetch(URL_))).toBe('1');
    setPageRules([scripted, delayRule]);
    expect(await textOf(window.fetch(URL_))).toBe('2');
    expect(tags).toHaveBeenCalledTimes(1);
  });

  it('a scripted rule whose code does not run stands down, and takes no other with it', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const broken = mockRule('function buildResponse( {');
    broken.uid = 'broken01';
    broken.action.bodyType = 'dynamic';

    setPageRules([mockRule('sound'), broken]);

    expect(await textOf(window.fetch(URL_))).toBe('sound');
    expect(page.fired()).toEqual(['mck00088']);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});

describe('the script in the page', () => {
  const list = (...rules: Rule[]) => compilePageRuleList(rules, { pageUrl: document.baseURI });

  it('takes a list that came before it', async () => {
    expect(deliverList(list(mockRule('early'))).isTaken).toBe(false);
    putScript(list(mockRule('early')));
    expect(await textOf(window.fetch(URL_))).toBe('early');
    expect(deliverList(list(mockRule('late'))).isTaken).toBe(true);
    expect(await textOf(window.fetch(URL_))).toBe('late');
  });

  it('goes in once, however often it is put there', async () => {
    setPageRules([mockRule('once')]);
    const { fetch } = window;
    startScript();
    expect(window.fetch).toBe(fetch);
    await window.fetch(URL_);
    expect(page.fired()).toEqual(['mck00088']);
  });

  it('replaces nothing no rule asks about, and nothing at all for an empty list', () => {
    const { open } = XMLHttpRequest.prototype;
    expect(deliverList(list()).isTaken).toBe(false);
    expect(Object.hasOwn(window, PAGE_RULES_SLOT)).toBe(false);

    setPageRules([socketRule('one')]);
    expect(window.fetch).toBe(page.server);
    expect(XMLHttpRequest.prototype.open).toBe(open);
    expect(streamWindow.WebSocket).not.toBe(FakeWebSocket);
    expect(streamWindow.EventSource).toBe(FakeEventSource);

    setPageRules([delayRule]);
    expect(window.fetch).not.toBe(page.server);
  });

  it('sends a call no rule takes on as it came', async () => {
    setPageRules([mockRule('one')]);
    const init = { method: 'POST', body: 'page' };
    await window.fetch('/elsewhere', init);
    await window.fetch('/elsewhere');
    expect(page.server.mock.calls).toEqual([['/elsewhere', init], ['/elsewhere']]);
    expect(page.server.mock.calls[0]?.[1]).toBe(init);
  });

  it('keeps a page’s own subclass of WebSocket what it is', () => {
    setPageRules([socketRule('one')]);
    class PageSocket extends streamWindow.WebSocket {
      hello = 'page';
    }
    const ws = new PageSocket('wss://stream.openheaders.io/feed');
    expect(ws).toBeInstanceOf(PageSocket);
    expect(ws.hello).toBe('page');
  });

  it('another version’s script stands down for this one', async () => {
    setPageRules([mockRule('old')]);
    const old = (window as unknown as Record<string, { format: number }>)[PAGE_RULES_SLOT]!;
    Object.defineProperty(window, PAGE_RULES_SLOT, { value: { ...old, format: 0 }, configurable: true });

    setPageRules([mockRule('new')]);

    expect(await textOf(window.fetch(URL_))).toBe('new');
    expect(page.fired()).toEqual(['mck00088']);
  });
});
