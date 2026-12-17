/**
 * What a page asks for before its rules are there. The script runs before the
 * page's own code and the rules come a moment later, by the relay: until then a
 * call is held, then goes on as if it had just been made, and what the page
 * wishes of it meanwhile holds. A rule that is only announced on disk is waited
 * for by its own requests, and by no other. Nothing waits for good.
 */

import type {
  DelayRule,
  RequestBodyRule,
  ResponseRule,
  Rule,
  RuleCondition,
  SseRule,
  WsRule,
} from '@openheaders/core/types';
import {
  compileAwaited,
  compilePageRuleList,
  PAGE_RULES_COPY_KEY,
  type PageRuleList,
} from '@openheaders/rule-engine/page-rules';
import { PORT_OFFERED, RELAY_HERE, WHOLE_RULES_WANTED } from '@openheaders/rule-engine/page-rules/relay';
import { HOLD_LIMIT_MS } from '@openheaders/rule-engine/page-rules/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { relayPageRules } from '@/background/page-rules-relay';
import { deliverList, openPage, startScript, streamWindow, type TestPage } from '../helpers/page-rules';

const base = { schemaVersion: 5 as const, path: 'rules/r', name: 'R', enabled: true };
const URL_ = 'https://api.openheaders.io/quote';
const on = (pattern: string): RuleCondition[] => [{ uid: 'c0', type: 'url-filter', values: [pattern] }];

const bodyRule: RequestBodyRule = {
  ...base,
  uid: 'body',
  type: 'request-body',
  conditions: on('/quote'),
  action: {
    bodyType: 'dynamic',
    requestBody: 'function modifyRequestBody(args) { return args.body + ">ran"; }',
    resourceType: 'rest',
  },
};
const mockRule: ResponseRule = {
  ...base,
  uid: 'mock',
  type: 'response',
  conditions: on('/mocked'),
  action: {
    responseSource: 'mock',
    bodyType: 'static',
    responseBody: 'mocked',
    statusCode: 200,
    contentType: '',
    responseHeaders: {},
  },
};
const slowRule = (delayMs: number): DelayRule => ({
  ...base,
  uid: 'slow',
  type: 'delay',
  conditions: on('/quote'),
  action: { delayMs },
});
const socketRule = (action: Partial<WsRule['action']> = {}): WsRule => ({
  ...base,
  uid: 'socket',
  type: 'ws',
  conditions: on('wss://stream.openheaders.io/*'),
  action: { operation: 'modify', direction: 'receive', payload: 'ran', ...action },
});
const streamRule: SseRule = {
  ...base,
  uid: 'stream',
  type: 'sse',
  conditions: on('/events'),
  action: { operation: 'modify', payload: 'ran', eventName: 'tick' },
};
const RULES: Rule[] = [bodyRule, mockRule, socketRule(), streamRule];

/** Where the copy is read from; the test says when, and whether, it is there. */
interface Disk {
  promise: Promise<Record<string, unknown>>;
  resolve(items: Record<string, unknown>): void;
  reject(error: Error): void;
}
let disk: Disk;

function diskNotReadYet(): Disk {
  let resolve: Disk['resolve'] = () => undefined;
  let reject: Disk['reject'] = () => undefined;
  const promise: Disk['promise'] = new Promise((onRead, onFail) => {
    resolve = onRead;
    reject = onFail;
  });
  return { promise, resolve, reject };
}

let page: TestPage;

/** `announced`: the rules the list on disk lacks. */
const onDisk = (rules: readonly Rule[], announced: readonly Rule[] = []): Record<string, unknown> => ({
  [PAGE_RULES_COPY_KEY]: JSON.stringify(
    compilePageRuleList(rules, { awaited: announced.flatMap((rule) => compileAwaited(rule, false)) }),
  ),
});
const listOf = (...rules: Rule[]) => compilePageRuleList(rules);

beforeEach(() => {
  page = openPage(undefined, { hasRelay: false });
  disk = diskNotReadYet();
  vi.mocked(chrome.storage.local.get).mockImplementation((() => disk.promise) as never);
});

afterEach(() => {
  vi.useRealTimers();
  page.close();
});

/** The relay and the script, as at the start of a page. */
function openBefore(): void {
  relayPageRules({ isAtStart: true });
  startScript();
}

function sent(at = 0): Request {
  const [input, init] = page.server.mock.calls[at]!;
  return new Request(input, init);
}

/** Longer than any answer by a port takes. */
const aMoment = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('a page’s first `fetch`', () => {
  it('waits for the rules and meets them, in the order it was called', async () => {
    openBefore();
    const first = window.fetch(URL_, { method: 'POST', body: '1' });
    const second = window.fetch(URL_, { method: 'POST', body: '2' });
    const mocked = window.fetch('https://api.openheaders.io/mocked');
    await aMoment();
    expect(page.server).not.toHaveBeenCalled();

    disk.resolve(onDisk(RULES));
    await Promise.all([first, second]);
    expect(await (await mocked).text()).toBe('mocked');
    expect(page.server).toHaveBeenCalledTimes(2);
    expect([await sent(0).text(), await sent(1).text()]).toEqual(['1>ran', '2>ran']);
    expect(page.fired()).toEqual(['body', 'body', 'mock']);
  });

  it('goes on as it came where no rule takes it', async () => {
    openBefore();
    const body = new Blob(['page']);
    const call = window.fetch('/other', { method: 'POST', body, headers: { 'X-Kept': 'kept' } });
    disk.resolve(onDisk(RULES));
    await call;
    expect(page.server.mock.calls[0]).toEqual(['/other', { method: 'POST', body, headers: { 'X-Kept': 'kept' } }]);
    expect(page.server.mock.calls[0]![1]!.body).toBe(body);
  });

  it('is what it was when it was made, whatever the page changes after', async () => {
    openBefore();
    const headers = new Headers({ 'X-Sent': 'before' });
    const body = new URLSearchParams({ sent: 'before' });
    const bytes = new TextEncoder().encode('before');
    const init: RequestInit = { method: 'POST', headers, body };
    const calls = [window.fetch('/a', init), window.fetch('/b', { method: 'POST', body: bytes })];
    headers.set('X-Sent', 'after');
    body.set('sent', 'after');
    bytes.fill(0);
    init.method = 'PUT';
    disk.resolve(onDisk(RULES));
    await Promise.all(calls);
    const [a, b] = page.server.mock.calls.map(([, options]) => options!);
    expect([a!.method, new Headers(a!.headers).get('X-Sent'), String(a!.body)]).toEqual([
      'POST',
      'before',
      'sent=before',
    ]);
    expect(new TextDecoder().decode(b!.body as Uint8Array<ArrayBuffer>)).toBe('before');
  });

  it('starts from the address the page had then', async () => {
    openBefore();
    const there = new URL('data.json', document.baseURI).href;
    const call = window.fetch('data.json');
    const moved = document.createElement('base');
    moved.href = 'https://elsewhere.openheaders.io/deep/';
    document.head.append(moved);
    disk.resolve(onDisk(RULES));
    await call;
    moved.remove();
    expect(page.server.mock.calls[0]![0]).toBe(there);
  });

  it('spends the page’s `Request` at once, and a spent one is refused', async () => {
    openBefore();
    const request = new Request(URL_, { method: 'POST', body: 'page' });
    const call = window.fetch(request);
    expect(request.bodyUsed).toBe(true);
    await expect(window.fetch(request)).rejects.toThrow(TypeError);
    disk.resolve(onDisk(RULES));
    await call;
    expect(await sent().text()).toBe('page>ran');
  });

  it('is refused at once when the page gives it up, and never sent', async () => {
    openBefore();
    const controller = new AbortController();
    const call = window.fetch('https://api.openheaders.io/mocked', { signal: controller.signal });
    const byRequest = window.fetch(new Request(URL_, { signal: controller.signal }));
    controller.abort(new Error('mine'));
    await expect(call).rejects.toThrow('mine');
    await expect(byRequest).rejects.toThrow('mine');
    disk.resolve(onDisk(RULES));
    await aMoment();
    expect(page.server).not.toHaveBeenCalled();
    expect(page.fired()).toEqual([]);
  });

  it('goes out when the page goes, its rules there or not', async () => {
    openBefore();
    void window.fetch('/log', { method: 'POST', body: 'bye', keepalive: true });
    window.dispatchEvent(new Event('pagehide'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(page.server).toHaveBeenCalledWith('/log', { method: 'POST', body: 'bye', keepalive: true });
  });
});

describe('a page’s first XHR', () => {
  it('waits for the rules, after the `fetch` before it, with its headers', async () => {
    openBefore();
    void window.fetch('/first');
    const xhr = new XMLHttpRequest();
    xhr.open('POST', URL_);
    xhr.setRequestHeader('X-Sent', 'page');
    xhr.send('page');
    expect([page.xhrSent(), xhr.readyState]).toEqual([[], 1]);

    const merge: Rule = {
      ...base,
      uid: 'merge',
      type: 'header',
      conditions: on('/quote'),
      action: {
        requestHeaders: [{ uid: 'm', operation: 'merge', headerName: 'X-Sent', value: 'ran' }],
        responseHeaders: [],
      },
    };
    disk.resolve(onDisk([bodyRule, merge]));
    await expect.poll(() => page.xhrSent()).toEqual(['page>ran']);
    expect(page.xhrHeaders()).toEqual({ 'X-Sent': 'page, ran' });
    expect(page.server).toHaveBeenCalledTimes(1);
  });

  it('is on its way to the page: it takes no other header and is not sent again', () => {
    openBefore();
    const xhr = new XMLHttpRequest();
    xhr.open('POST', URL_);
    xhr.send('page');
    expect(() => xhr.send('again')).toThrow(expect.objectContaining({ name: 'InvalidStateError' }));
    expect(() => xhr.setRequestHeader('X-Late', '1')).toThrow(expect.objectContaining({ name: 'InvalidStateError' }));
  });

  it('a synchronous one goes at once: the page waits inside it', () => {
    openBefore();
    const xhr = new XMLHttpRequest();
    xhr.open('POST', URL_, false);
    xhr.send('page');
    expect(page.xhrSent()).toEqual(['page']);
  });

  it('opened for another address is sent once, there', async () => {
    openBefore();
    const xhr = new XMLHttpRequest();
    xhr.open('POST', URL_);
    xhr.send('first');
    xhr.open('POST', 'https://api.openheaders.io/other');
    xhr.send('second');
    disk.resolve(onDisk(RULES));
    await expect.poll(() => page.xhrSent()).toEqual(['second']);
    await aMoment();
    expect(page.xhrSent()).toEqual(['second']);
  });
});

describe('an XHR given up while it is held', () => {
  const EVENTS = ['readystatechange', 'loadstart', 'load', 'loadend', 'error', 'abort'] as const;

  function listen(): { xhr: XMLHttpRequest; heard: string[] } {
    const xhr = new XMLHttpRequest();
    const heard: string[] = [];
    for (const type of EVENTS) {
      xhr.addEventListener(type, () => heard.push(type === 'readystatechange' ? `${xhr.readyState}` : type));
    }
    return { xhr, heard };
  }

  it.each(['the rules', 'a delay rule'])(
    'by %s: the page hears what the browser says, and it is never sent',
    async (by) => {
      openBefore();
      if (by === 'a delay rule') {
        disk.resolve(onDisk([slowRule(40)]));
        await aMoment();
      }
      const { xhr, heard } = listen();
      xhr.open('POST', URL_);
      xhr.send('page');
      xhr.abort();
      expect(heard).toEqual(['1', 'loadstart', '4', 'abort', 'loadend']);
      expect([xhr.readyState, xhr.status, xhr.responseText]).toEqual([0, 0, '']);
      expect(() => xhr.send('again')).toThrow(expect.objectContaining({ name: 'InvalidStateError' }));

      disk.resolve(onDisk(RULES));
      await new Promise((resolve) => setTimeout(resolve, 60));
      expect(page.xhrSent()).toEqual([]);
      expect(heard).toHaveLength(5);

      xhr.open('POST', 'https://api.openheaders.io/other');
      expect(xhr.readyState).toBe(1);
      xhr.send('other');
      await expect.poll(() => page.xhrSent()).toEqual(['other']);
    },
  );

  it('a `fetch` a delay rule holds is refused at once too', async () => {
    openBefore();
    disk.resolve(onDisk([slowRule(40)]));
    await aMoment();
    const controller = new AbortController();
    const call = window.fetch(URL_, { signal: controller.signal });
    controller.abort();
    await expect(call).rejects.toThrow(expect.objectContaining({ name: 'AbortError' }));
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(page.server).not.toHaveBeenCalled();
  });
});

describe('a page’s first socket and stream', () => {
  /** A socket or a stream the page listens to at once, in each way it may. */
  function listenTo(target: EventTarget, ...types: string[]): string[] {
    const heard: string[] = [];
    for (const type of types) {
      target.addEventListener(type, (event) => {
        heard.push(event instanceof MessageEvent ? `${type} ${event.data}` : type);
      });
    }
    return heard;
  }

  it('open at once; what they say is told when the rules are there, in order, the rules first', async () => {
    openBefore();
    const ws = new streamWindow.WebSocket('wss://stream.openheaders.io/feed');
    const es = new streamWindow.EventSource('https://api.openheaders.io/events');
    const fromSocket = listenTo(ws, 'open', 'message', 'close');
    const fromStream = listenTo(es, 'message', 'tick');
    ws.dispatchEvent(new Event('open'));
    ws.dispatchEvent(new MessageEvent('message', { data: 'server' }));
    ws.dispatchEvent(new CloseEvent('close', { code: 1001 }));
    es.dispatchEvent(new MessageEvent('message', { data: 'plain' }));
    es.dispatchEvent(new MessageEvent('tick', { data: 'server', lastEventId: '7' }));
    expect([fromSocket, fromStream]).toEqual([[], []]);

    disk.resolve(onDisk(RULES));
    await expect.poll(() => fromSocket).toEqual(['open', 'message ran', 'close']);
    expect(fromStream).toEqual(['message plain', 'tick ran']);
    expect(page.fired()).toEqual(['socket', 'stream']);

    // From here on as ever: told at once, the page's own methods its own.
    ws.dispatchEvent(new MessageEvent('message', { data: 'server' }));
    expect(fromSocket).toHaveLength(4);
    expect(Object.hasOwn(ws, 'addEventListener')).toBe(false);
  });

  it('what the page sends on being told its socket is open meets the rules', async () => {
    openBefore();
    const ws = new streamWindow.WebSocket('wss://stream.openheaders.io/feed');
    ws.addEventListener('open', () => ws.send('page'));
    ws.dispatchEvent(new Event('open'));
    disk.resolve(onDisk([socketRule({ direction: 'send' })]));
    await expect.poll(() => ws.sent).toEqual(['ran']);
  });

  it('one no rule takes is told everything, each event as it was', async () => {
    openBefore();
    const ws = new streamWindow.WebSocket('wss://other.openheaders.io/feed');
    const told: Event[] = [];
    ws.addEventListener('message', (event) => told.push(event));
    ws.addEventListener('close', (event) => told.push(event));
    ws.dispatchEvent(new MessageEvent('message', { data: 'a', origin: 'wss://other.openheaders.io' }));
    ws.dispatchEvent(new CloseEvent('close', { code: 4001, reason: 'mine', wasClean: true }));
    disk.resolve(onDisk(RULES));
    await expect.poll(() => told.length).toBe(2);
    expect(told[0]).toMatchObject({ data: 'a', origin: 'wss://other.openheaders.io' });
    expect(told[1]).toMatchObject({ code: 4001, reason: 'mine', wasClean: true });
  });
});

describe('the wait ends', () => {
  it.each<[string, () => void]>([
    ['the copy cannot be read', () => disk.reject(new Error('gone'))],
    ['there is none', () => disk.resolve({})],
    ['it is no copy', () => disk.resolve({ [PAGE_RULES_COPY_KEY]: '{' })],
    [
      'it is another version’s',
      () => disk.resolve({ [PAGE_RULES_COPY_KEY]: JSON.stringify({ format: 0, rules: [{}] }) }),
    ],
  ])('when %s: the call goes on as it came', async (_why, answer) => {
    openBefore();
    const call = window.fetch(URL_, { method: 'POST', body: 'page' });
    answer();
    await call;
    expect(await sent().text()).toBe('page');
  });

  it('when nothing answers, after its longest', async () => {
    vi.useFakeTimers();
    startScript();
    void window.fetch('/x');
    await vi.advanceTimersByTimeAsync(HOLD_LIMIT_MS - 1);
    expect(page.server).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(page.server).toHaveBeenCalledTimes(1);
    void window.fetch('/y');
    expect(page.server).toHaveBeenCalledTimes(2);
    // The script still waits for a relay: not for the next test's.
    window.dispatchEvent(new Event(RELAY_HERE));
  });

  it('when the background’s own list is there, and the copy changes nothing after it', async () => {
    openBefore();
    const call = window.fetch(URL_, { method: 'POST', body: 'page' });
    deliverList(listOf(mockRule));
    await call;
    expect(await sent().text()).toBe('page');
    disk.resolve(onDisk(RULES));
    await aMoment();
    await window.fetch(URL_, { method: 'POST', body: 'page' });
    expect(await sent(1).text()).toBe('page');
  });
});

describe('a rule that is only announced on disk', () => {
  /** What the background answers the relay's question by. */
  let answer: (whole: PageRuleList | undefined) => void;
  const send = vi.mocked(chrome.runtime.sendMessage) as unknown as ReturnType<typeof vi.fn>;
  const asked = (): number => send.mock.calls.filter(([message]) => message.type === WHOLE_RULES_WANTED).length;

  beforeEach(() => {
    send.mockReset();
    send.mockImplementation(({ type }: { type: string }) =>
      type === WHOLE_RULES_WANTED ? new Promise((resolve) => (answer = resolve)) : Promise.resolve(),
    );
  });
  afterEach(() => send.mockReset());

  it('is waited for by the requests it takes, and by no other', async () => {
    openBefore();
    const waits = window.fetch(URL_, { method: 'POST', body: 'page' });
    const mocked = window.fetch('https://api.openheaders.io/mocked');
    const other = window.fetch('/other');
    disk.resolve(onDisk([mockRule], [bodyRule]));
    expect(await (await mocked).text()).toBe('mocked');
    await other;
    const later = window.fetch(URL_, { method: 'POST', body: 'later' });
    await window.fetch('/another');
    expect(page.server.mock.calls.map(([url]) => url)).toEqual(['/other', '/another']);

    answer(listOf(bodyRule, mockRule));
    await Promise.all([waits, later]);
    expect([await sent(2).text(), await sent(3).text()]).toEqual(['page>ran', 'later>ran']);
    expect(asked()).toBe(1);
  });

  it('holds an XHR, a socket and a stream of its own alike', async () => {
    openBefore();
    disk.resolve(onDisk([], [bodyRule, socketRule(), streamRule]));
    await aMoment();
    const [xhr, free] = [new XMLHttpRequest(), new XMLHttpRequest()];
    xhr.open('POST', URL_);
    xhr.send('page');
    free.open('POST', '/other');
    free.send('free');
    expect(page.xhrSent()).toEqual(['free']);
    const heard: unknown[] = [];
    const ws = new streamWindow.WebSocket('wss://stream.openheaders.io/feed');
    const es = new streamWindow.EventSource('https://api.openheaders.io/events');
    const own = new streamWindow.WebSocket('wss://other.openheaders.io/feed');
    for (const [target, type] of [
      [ws, 'message'],
      [es, 'tick'],
      [own, 'message'],
    ] as const) {
      target.addEventListener(type, (event) => heard.push((event as MessageEvent).data));
      target.dispatchEvent(new MessageEvent(type, { data: `server ${type}` }));
    }
    expect(heard).toEqual(['server message']);

    answer(listOf(bodyRule, socketRule(), streamRule));
    await expect.poll(() => page.xhrSent()).toEqual(['free', 'page>ran']);
    expect(heard).toEqual(['server message', 'ran', 'ran']);
  });

  it('is not waited for past the longest, and acts from when it comes', async () => {
    openBefore();
    disk.resolve(onDisk([], [bodyRule]));
    const startedAt = performance.now();
    await window.fetch(URL_, { method: 'POST', body: 'page' });
    expect(performance.now() - startedAt).toBeGreaterThan(HOLD_LIMIT_MS - 50);
    expect(await sent().text()).toBe('page');
    await window.fetch(URL_, { method: 'POST', body: 'page' });

    answer(listOf(bodyRule));
    await aMoment();
    await window.fetch(URL_, { method: 'POST', body: 'page' });
    expect([await sent(1).text(), await sent(2).text()]).toEqual(['page', 'page>ran']);
  });

  it.each([
    ['answers nothing', () => answer(undefined)],
    ['has it no longer', () => answer(listOf())],
  ])('is waited for no more where the background %s', async (_what, say) => {
    openBefore();
    disk.resolve(onDisk([mockRule], [bodyRule]));
    const call = window.fetch(URL_, { method: 'POST', body: 'page' });
    await aMoment();
    say();
    await call;
    expect(await sent().text()).toBe('page');
  });

  it('a list the background hands the page meanwhile stands, and its answer changes nothing', async () => {
    openBefore();
    disk.resolve(onDisk([], [bodyRule]));
    const call = window.fetch(URL_, { method: 'POST', body: 'page' });
    await aMoment();
    deliverList(listOf(mockRule));
    await call;
    answer(listOf(bodyRule));
    await aMoment();
    await window.fetch(URL_, { method: 'POST', body: 'page' });
    expect([await sent(0).text(), await sent(1).text()]).toEqual(['page', 'page']);
  });

  it('is asked for only where one is, and for no page that is open already', async () => {
    openBefore();
    disk.resolve(onDisk([bodyRule]));
    await window.fetch('/other');
    expect(asked()).toBe(0);

    page.close();
    page = openPage(undefined, { hasRelay: false });
    vi.mocked(chrome.storage.local.get).mockClear();
    relayPageRules({ isAtStart: false });
    startScript();
    await aMoment();
    // The page's own code may be who asks here.
    expect(chrome.storage.local.get).not.toHaveBeenCalled();
    expect(asked()).toBe(0);
  });

  it('whose address itself may not be said is waited for by every request', async () => {
    expect(compileAwaited(bodyRule, true)).toEqual([{ part: 'requests', gate: { regexSources: [''] } }]);
    expect(compileAwaited({ ...bodyRule, conditions: [] }, true)).toEqual([]);
  });
});

describe('the copy', () => {
  it('is had whichever of the relay and the script comes first', async () => {
    startScript();
    relayPageRules({ isAtStart: true });
    const call = window.fetch(URL_, { method: 'POST', body: 'page' });
    disk.resolve(onDisk(RULES));
    await call;
    expect(await sent().text()).toBe('page>ran');
  });

  it('has for a page only the rules that may act there', async () => {
    const { hostname } = new URL(document.baseURI);
    for (const [type, host, expected] of [
      ['initiator-domains', 'app.openheaders.io', 'page'],
      ['initiator-domains', hostname, 'page>ran'],
      ['exclude-initiator-domains', hostname, 'page'],
    ] as const) {
      const rule = { ...bodyRule, conditions: [...bodyRule.conditions, { uid: 'i', type, values: [host] }] };
      page.close();
      page = openPage(undefined, { hasRelay: false });
      vi.mocked(chrome.storage.local.get).mockImplementation((async () => onDisk([rule])) as never);
      openBefore();
      await window.fetch(URL_, { method: 'POST', body: 'page' });
      expect(await sent().text()).toBe(expected);
    }
  });

  it('is asked for and given out of the page’s sight, and once', async () => {
    const seen: string[] = [];
    relayPageRules({ isAtStart: true });
    // A page that has been open for long can be listening when the script comes.
    const listening = [PORT_OFFERED, RELAY_HERE, 'message'].map((type) => {
      const see = (): void => void seen.push(type);
      window.addEventListener(type, see, true);
      return () => window.removeEventListener(type, see, true);
    });
    startScript();
    const call = window.fetch(URL_, { method: 'POST', body: 'page' });
    disk.resolve(onDisk(RULES));
    await call;
    expect(page.fired()).toEqual(['body']);
    expect(seen).toEqual([]);
    for (const stop of listening) stop();
    const { port1, port2 } = new MessageChannel();
    const told = vi.fn();
    port1.onmessage = told;
    window.dispatchEvent(new MessageEvent(PORT_OFFERED, { data: true, ports: [port2] }));
    await aMoment();
    expect(told).not.toHaveBeenCalled();
  });

  it('is not read on a page the script is not in', () => {
    vi.mocked(chrome.storage.local.get).mockClear();
    relayPageRules({ isAtStart: true });
    expect(chrome.storage.local.get).not.toHaveBeenCalled();
  });

  it('on a tab in the debugger is not asked for: the list is there already', () => {
    vi.mocked(chrome.storage.local.get).mockClear();
    deliverList({ ...listOf(), debugged: true });
    openBefore();
    expect(chrome.storage.local.get).not.toHaveBeenCalled();
    expect(window.fetch).toBe(page.server);
  });
});
