/**
 * The request headers only the wire holds, for the capture with a devtools
 * feed — end-to-end through `HeuristicCorrelator` → `RequestLifecycleStore`
 * → the send-again judge.
 *
 * The devtools entry holds the wire's request headers; the browser's request
 * events, which come before the network stack writes its own, hold every
 * header the page set. A page that asks with a cache mode has the browser
 * write `Cache-Control: max-age=0` on the wire; handed back to the page as
 * its own, that header makes a plain request to another site one the browser
 * first asks leave for. So the joined entry names what only the wire holds,
 * and the request is made again without it.
 */

import { judgeSendAgain, type RequestLifecycleUpdate } from '@openheaders/core/request-lifecycle';
import type { InspectorHarEntry } from '@openheaders/core/types';
import { describe, expect, it, vi } from 'vitest';

import { HeuristicCorrelator } from '../../src/correlator-heuristic/correlator';
import type { WebRequestEvent, WebRequestEventSource, WebRequestHeader } from '../../src/correlator-heuristic/events';
import type { HarEvent, HarEventSource } from '../../src/correlator-heuristic/har-events';
import { RequestLifecycleStore } from '../../src/request-lifecycle-store';

class TestWebRequestSource implements WebRequestEventSource {
  private readonly listeners = new Set<(event: WebRequestEvent) => void>();

  subscribe(listener: (event: WebRequestEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: WebRequestEvent): void {
    for (const fn of this.listeners) fn(event);
  }
}

class TestHarSource implements HarEventSource {
  private readonly listeners = new Set<(event: HarEvent) => void>();

  subscribe(listener: (event: HarEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: HarEvent): void {
    for (const fn of this.listeners) fn(event);
  }
}

const TAB = 7;
const REQUEST_ID = 'wr-collect';
const URL = 'https://collect.openheaders.io/v1/interact?requestId=1';
const T0 = 1_700_000_000_000;
const BODY = '{"name":"John Doe"}';
const NO_RULE: ReadonlySet<string> = new Set();

/** What the request events hand for the page's POST: its own content type, and what the browser adds before them. */
const HANDED: readonly WebRequestHeader[] = [
  { name: 'Content-Type', value: 'text/plain; charset=UTF-8' },
  { name: 'Accept', value: '*/*' },
  { name: 'Origin', value: 'https://app.openheaders.io' },
  { name: 'Accept-Encoding', value: 'gzip, deflate, br, zstd' },
  { name: 'Accept-Language', value: 'en-US,en;q=0.9' },
  { name: 'User-Agent', value: 'Browser' },
];

/** The same request on the wire: the cache mode's header, the length and the host are the network stack's. */
const WIRE = [
  { name: 'Accept', value: '*/*' },
  { name: 'Accept-Encoding', value: 'gzip, deflate, br, zstd' },
  { name: 'Accept-Language', value: 'en-US,en;q=0.9' },
  { name: 'Cache-Control', value: 'max-age=0' },
  { name: 'Connection', value: 'keep-alive' },
  { name: 'Content-Length', value: String(BODY.length) },
  { name: 'Content-Type', value: 'text/plain; charset=UTF-8' },
  { name: 'Host', value: 'collect.openheaders.io' },
  { name: 'Origin', value: 'https://app.openheaders.io' },
  { name: 'User-Agent', value: 'Browser' },
];

function harness() {
  const webRequest = new TestWebRequestSource();
  const har = new TestHarSource();
  const correlator = new HeuristicCorrelator({ webRequest, har });
  const onReject = vi.fn();
  const store = new RequestLifecycleStore({ onReject });
  correlator.subscribe((update: RequestLifecycleUpdate) => store.apply(update));
  correlator.attachTab(TAB);
  return { webRequest, har, correlator, store, onReject };
}

const base = { tabId: TAB, requestId: REQUEST_ID, url: URL, method: 'POST', type: 'xmlhttprequest' } as const;

function trace(handed: readonly WebRequestHeader[] | undefined): readonly WebRequestEvent[] {
  return [
    { ...base, method_kind: 'onBeforeRequest', timeStamp: T0, frameType: 'outermost_frame', documentId: 'DOC-1' },
    {
      ...base,
      method_kind: 'onSendHeaders',
      timeStamp: T0 + 1,
      ...(handed !== undefined ? { requestHeaders: handed } : {}),
    },
    {
      ...base,
      method_kind: 'onHeadersReceived',
      timeStamp: T0 + 180,
      statusCode: 200,
      statusLine: 'HTTP/1.1 200 OK',
      responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
    },
    { ...base, method_kind: 'onCompleted', timeStamp: T0 + 183, statusCode: 200, statusLine: 'HTTP/1.1 200 OK' },
  ];
}

function devtoolsEntry(): InspectorHarEntry {
  return {
    startedDateTime: new Date(T0).toISOString(),
    time: 183,
    _resourceType: 'fetch',
    request: {
      method: 'POST',
      url: URL,
      headers: WIRE,
      queryString: [{ name: 'requestId', value: '1' }],
      postData: { mimeType: 'text/plain; charset=UTF-8', text: BODY },
    },
    response: {
      status: 200,
      statusText: 'OK',
      headers: [{ name: 'Content-Type', value: 'application/json' }],
      content: { size: 2, mimeType: 'application/json' },
    },
  };
}

describe('the capture with a devtools feed — the request headers only the wire holds', () => {
  it('names them on the joined entry, and the request is made again with the page’s own alone', () => {
    const { webRequest, har, correlator, store, onReject } = harness();
    for (const event of trace(HANDED)) webRequest.emit(event);
    har.emit({ kind: 'har-entry', tabId: TAB, entry: devtoolsEntry() });

    const row = store.get(TAB, REQUEST_ID);
    expect(row?.har[0]?._ohEntrySource).toBe('devtools');
    expect(row?.har[0]?._ohWireOnlyRequestHeaders).toEqual(['cache-control', 'connection', 'content-length', 'host']);
    if (!row) throw new Error('the row is listed');
    expect(judgeSendAgain(row, NO_RULE)).toEqual({
      kind: 'send',
      safeMethod: false,
      request: {
        url: URL,
        method: 'POST',
        headers: [
          ['Accept', '*/*'],
          ['Accept-Language', 'en-US,en;q=0.9'],
          ['Content-Type', 'text/plain; charset=UTF-8'],
        ],
        body: { content: BODY, encoding: '' },
        credentials: 'same-origin',
        cache: 'no-cache',
      },
    });
    expect(onReject).not.toHaveBeenCalled();
    correlator.dispose();
  });

  it('names them where the entry joins while the request is still in flight', () => {
    const { webRequest, har, correlator, store } = harness();
    const [start, send, headers, end] = trace(HANDED);
    if (!start || !send || !headers || !end) throw new Error('trace shape');
    webRequest.emit(start);
    webRequest.emit(send);
    webRequest.emit(headers);
    har.emit({ kind: 'har-entry', tabId: TAB, entry: devtoolsEntry() });
    webRequest.emit(end);

    expect(store.get(TAB, REQUEST_ID)?.har[0]?._ohWireOnlyRequestHeaders).toEqual([
      'cache-control',
      'connection',
      'content-length',
      'host',
    ]);
    correlator.dispose();
  });

  it('names none where the request events handed no headers: the entry is taken as it was before', () => {
    const { webRequest, har, correlator, store } = harness();
    for (const event of trace(undefined)) webRequest.emit(event);
    har.emit({ kind: 'har-entry', tabId: TAB, entry: devtoolsEntry() });

    const row = store.get(TAB, REQUEST_ID);
    expect(row?.har[0]?._ohEntrySource).toBe('devtools');
    expect(row?.har[0]).not.toHaveProperty('_ohWireOnlyRequestHeaders');
    correlator.dispose();
  });

  it('gives the entry built from the request events alone no names: it never held the wire’s headers', () => {
    const { webRequest, correlator, store } = harness();
    for (const event of trace(HANDED)) webRequest.emit(event);

    const row = store.get(TAB, REQUEST_ID);
    expect(row?.har[0]?._ohEntrySource).toBe('webrequest-partial');
    expect(row?.har[0]).not.toHaveProperty('_ohWireOnlyRequestHeaders');
    expect(row?.har[0]?.request?.headers?.map((header) => header.name)).not.toContain('Cache-Control');
    correlator.dispose();
  });
});
