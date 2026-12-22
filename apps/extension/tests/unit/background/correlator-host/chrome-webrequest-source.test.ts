/**
 * `ChromeWebRequestEventSource` — two fan-out channels over one set of
 * chrome listeners.
 *
 * Coverage:
 *   - tab-bound events reach only the lifecycle channel (`subscribe`);
 *   - `tabId === -1` + own-origin initiator events reach only the
 *     extension-traffic channel (`subscribeExtensionTraffic`);
 *   - `tabId === -1` events from foreign initiators (other extensions,
 *     browser internals) are dropped on both channels;
 *   - with no extension-traffic subscriber, `tabId === -1` events are
 *     dropped exactly as before (lifecycle channel byte-identical);
 *   - the extension-traffic channel carries the mapped oracle shape
 *     (responseHeaders / ip pass-through);
 *   - the start of a `tabId === -1` request a site made reaches the
 *     site-request channel alone, and only while something listens there.
 */

import type {
  OnCompletedEvent,
  OnHeadersReceivedEvent,
  WebRequestEvent,
} from '@openheaders/oracle/correlator-heuristic';
import { beforeEach, describe, expect, it, type vi } from 'vitest';
import { ChromeWebRequestEventSource } from '@/background/correlator-host/chrome-webrequest-source';
import { chrome as chromeMock } from '../../../__mocks__/chrome';

const OWN_INITIATOR = 'chrome-extension://test-id';

function completedDetails(overrides: Record<string, unknown> = {}): object {
  return {
    tabId: 7,
    requestId: '41',
    url: 'https://api.openheaders.io/v1/users',
    method: 'GET',
    type: 'xmlhttprequest',
    timeStamp: 1_700_000_000_000,
    frameId: 0,
    statusCode: 200,
    statusLine: 'HTTP/1.1 200 OK',
    fromCache: false,
    ip: '203.0.113.10',
    ...overrides,
  };
}

function headersReceivedDetails(overrides: Record<string, unknown> = {}): object {
  return {
    tabId: -1,
    initiator: OWN_INITIATOR,
    requestId: '42',
    url: 'https://api.openheaders.io/v1/login',
    method: 'POST',
    type: 'xmlhttprequest',
    timeStamp: 1_700_000_000_100,
    frameId: 0,
    statusCode: 200,
    statusLine: 'HTTP/1.1 200 OK',
    responseHeaders: [{ name: 'Set-Cookie', value: 'session=abc; Path=/; HttpOnly' }],
    ...overrides,
  };
}

type ChromeListener = (details: object) => void;

function boundListener(event: { addListener: ReturnType<typeof vi.fn> }): ChromeListener {
  expect(event.addListener).toHaveBeenCalled();
  return event.addListener.mock.calls[0][0] as ChromeListener;
}

describe('ChromeWebRequestEventSource channels', () => {
  let source: ChromeWebRequestEventSource;
  let lifecycleEvents: WebRequestEvent[];
  let extensionEvents: WebRequestEvent[];

  beforeEach(() => {
    for (const event of Object.values(chromeMock.webRequest)) {
      (event.addListener as ReturnType<typeof vi.fn>).mockClear();
      (event.removeListener as ReturnType<typeof vi.fn>).mockClear();
    }
    source = new ChromeWebRequestEventSource();
    lifecycleEvents = [];
    extensionEvents = [];
  });

  it('routes tab-bound events to the lifecycle channel only', () => {
    source.subscribe((e) => lifecycleEvents.push(e));
    source.subscribeExtensionTraffic((e) => extensionEvents.push(e));
    boundListener(chromeMock.webRequest.onCompleted)(completedDetails());

    expect(lifecycleEvents).toHaveLength(1);
    expect(extensionEvents).toHaveLength(0);
    const event = lifecycleEvents[0] as OnCompletedEvent;
    expect(event.method_kind).toBe('onCompleted');
    expect(event.tabId).toBe(7);
    expect(event.ip).toBe('203.0.113.10');
  });

  it('routes own-origin tabId -1 events to the extension-traffic channel only', () => {
    source.subscribe((e) => lifecycleEvents.push(e));
    source.subscribeExtensionTraffic((e) => extensionEvents.push(e));
    boundListener(chromeMock.webRequest.onCompleted)(completedDetails({ tabId: -1, initiator: OWN_INITIATOR }));

    expect(lifecycleEvents).toHaveLength(0);
    expect(extensionEvents).toHaveLength(1);
    const event = extensionEvents[0] as OnCompletedEvent;
    expect(event.method_kind).toBe('onCompleted');
    expect(event.ip).toBe('203.0.113.10');
  });

  it('drops foreign-initiator tabId -1 events on both channels', () => {
    source.subscribe((e) => lifecycleEvents.push(e));
    source.subscribeExtensionTraffic((e) => extensionEvents.push(e));
    boundListener(chromeMock.webRequest.onCompleted)(
      completedDetails({ tabId: -1, initiator: 'chrome-extension://other-extension' }),
    );
    boundListener(chromeMock.webRequest.onCompleted)(completedDetails({ tabId: -1, initiator: undefined }));

    expect(lifecycleEvents).toHaveLength(0);
    expect(extensionEvents).toHaveLength(0);
  });

  it('drops tabId -1 events entirely when nothing subscribed to extension traffic', () => {
    source.subscribe((e) => lifecycleEvents.push(e));
    boundListener(chromeMock.webRequest.onCompleted)(completedDetails({ tabId: -1, initiator: OWN_INITIATOR }));

    expect(lifecycleEvents).toHaveLength(0);
  });

  it('carries the mapped oracle shape on the extension-traffic channel', () => {
    source.subscribeExtensionTraffic((e) => extensionEvents.push(e));
    boundListener(chromeMock.webRequest.onHeadersReceived)(headersReceivedDetails());

    expect(extensionEvents).toHaveLength(1);
    const event = extensionEvents[0] as OnHeadersReceivedEvent;
    expect(event.method_kind).toBe('onHeadersReceived');
    expect(event.responseHeaders).toEqual([{ name: 'Set-Cookie', value: 'session=abc; Path=/; HttpOnly' }]);
  });

  it('unsubscribe detaches the extension-traffic listener', () => {
    const unsubscribe = source.subscribeExtensionTraffic((e) => extensionEvents.push(e));
    unsubscribe();
    boundListener(chromeMock.webRequest.onCompleted)(completedDetails({ tabId: -1, initiator: OWN_INITIATOR }));

    expect(extensionEvents).toHaveLength(0);
  });
});

describe('ChromeWebRequestEventSource site requests', () => {
  const SITE = 'https://app.openheaders.io';
  let source: ChromeWebRequestEventSource;
  let lifecycleEvents: WebRequestEvent[];
  let extensionEvents: WebRequestEvent[];
  let siteRequests: Array<[string, number]>;

  /** A request with no tab behind it, as a site's service worker makes one. */
  const fromSite = (overrides: Record<string, unknown> = {}): object =>
    completedDetails({ tabId: -1, initiator: SITE, timeStamp: 1_700_000_000_250.5, ...overrides });

  beforeEach(() => {
    for (const event of Object.values(chromeMock.webRequest)) {
      (event.addListener as ReturnType<typeof vi.fn>).mockClear();
    }
    source = new ChromeWebRequestEventSource();
    lifecycleEvents = [];
    extensionEvents = [];
    siteRequests = [];
    source.subscribe((e) => lifecycleEvents.push(e));
    source.subscribeExtensionTraffic((e) => extensionEvents.push(e));
  });

  it('tells of the start of a site’s request with no tab, by its origin and its time, on that channel alone', () => {
    source.subscribeSiteRequests((origin, at) => siteRequests.push([origin, at]));
    boundListener(chromeMock.webRequest.onBeforeRequest)(fromSite());

    expect(siteRequests).toEqual([[SITE, 1_700_000_000_250.5]]);
    expect(lifecycleEvents).toHaveLength(0);
    expect(extensionEvents).toHaveLength(0);
  });

  it('tells of its start only: nothing of what it sends, is given or ends with', () => {
    source.subscribeSiteRequests((origin, at) => siteRequests.push([origin, at]));
    for (const event of ['onSendHeaders', 'onHeadersReceived', 'onBeforeRedirect', 'onCompleted', 'onErrorOccurred']) {
      boundListener(chromeMock.webRequest[event as 'onCompleted'])(fromSite());
    }

    expect(siteRequests).toHaveLength(0);
    expect(lifecycleEvents).toHaveLength(0);
  });

  it.each([
    ['a tab', { tabId: 7 }],
    ['another extension', { initiator: 'chrome-extension://other-extension' }],
    ['the extension itself', { initiator: OWN_INITIATOR }],
    ['the browser, with no initiator', { initiator: undefined }],
    ['a page with no origin', { initiator: 'null' }],
  ])('tells of none made by %s', (_who, overrides) => {
    source.subscribeSiteRequests((origin, at) => siteRequests.push([origin, at]));
    boundListener(chromeMock.webRequest.onBeforeRequest)(fromSite(overrides));

    expect(siteRequests).toHaveLength(0);
  });

  it('drops it as before where nothing listens, and once the listener is gone', () => {
    boundListener(chromeMock.webRequest.onBeforeRequest)(fromSite());
    const unsubscribe = source.subscribeSiteRequests((origin, at) => siteRequests.push([origin, at]));
    unsubscribe();
    boundListener(chromeMock.webRequest.onBeforeRequest)(fromSite());

    expect(siteRequests).toHaveLength(0);
    expect(lifecycleEvents).toHaveLength(0);
    expect(extensionEvents).toHaveLength(0);
  });
});
