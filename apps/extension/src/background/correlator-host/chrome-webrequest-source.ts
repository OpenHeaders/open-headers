/**
 * Chrome adapter implementing `WebRequestEventSource` (the oracle seam).
 *
 * Sole responsibility: subscribe to all six `chrome.webRequest.*` events
 * the heuristic correlator consumes, normalize each callback's `details`
 * into the oracle-shaped {@link WebRequestEvent}, and fan out to
 * subscribers.
 *
 * This is the only place in the codebase that calls
 * `chrome.webRequest.*.addListener` for the lifecycle pipeline
 * (invariant 7) — the sole webRequest subscriber across the extension.
 *
 * Three fan-out channels share the one set of chrome listeners:
 * `subscribe` carries tab-bound traffic to the lifecycle pipeline;
 * `subscribeExtensionTraffic` carries the extension's own SW fetches
 * (`tabId === -1`, own-origin initiator) to the request executor's
 * wire capture; `subscribeSiteRequests` tells of the start of a request
 * a site made with no tab behind it (`tabId === -1`, a web origin as
 * initiator), which is how its service worker asks the network. All
 * other tab-less traffic is dropped.
 *
 * The headers Chromium keeps from a listener (`Cookie`, `Referer`,
 * `Origin`, `Accept-Encoding`, `Accept-Language`, `Set-Cookie`) and the
 * preflights it sends come only to a listener that opts in with
 * `extraHeaders`, and one such listener makes every frame of a page's own
 * site start later, in every tab, whatever its filter. So the six
 * listeners registered here ask for no opt-in; a second pair that does is
 * registered beside them only while {@link headerOptIn} is held (see
 * `header-opt-in-controller.ts`).
 *
 * Cross-browser: uses `getBrowserAPI()` for Firefox/Chrome/Safari/Edge.
 * The polyfill exposes the chrome-shaped API everywhere.
 */

import type {
  OnBeforeRedirectEvent,
  OnBeforeRequestEvent,
  OnCompletedEvent,
  OnErrorOccurredEvent,
  OnHeadersReceivedEvent,
  OnSendHeadersEvent,
  WebRequestEvent,
  WebRequestEventSource,
  WebRequestHeader,
} from '@openheaders/oracle/correlator-heuristic';
import { isChrome, isEdge, isFirefox } from '@utils/browser-api';
import { logger } from '@utils/logger';
import { getBrowserAPI } from '@/types/browser';
import { HeaderOptInController, type HeaderOptInRegistrar } from './header-opt-in-controller';
import { HeaderOptInDemand } from './header-opt-in-demand';
import { createSessionHeaderOptInLedger, type HeaderOptInLedger } from './header-opt-in-ledger';
import type { HeaderEvent, HeaderListener } from './header-opt-in-switch';

type Listener = (event: WebRequestEvent) => void;

/** Told of a site's request with no tab behind it: the site's origin, and when it started. */
export type SiteRequestListener = (origin: string, startedAtMs: number) => void;

const WEB_ORIGIN = /^https?:\/\//;

/** Filter for every listener — every URL, every tab. The correlator gates per-tab. */
const ALL_URLS_FILTER: chrome.webRequest.RequestFilter = { urls: ['<all_urls>'] };

/**
 * How a host takes the `extraHeaders` opt-in.
 *
 *   - `on-demand` — only while {@link ChromeWebRequestEventSource.headerOptIn}
 *     is held. Chromium, where the opt-in's cost and the way a worker
 *     reaches the listeners of the worker before it were measured.
 *   - `always` — on the two header events, for the worker's whole life.
 *   - `unsupported` — Firefox rejects the `'extraHeaders'` value with a
 *     TypeError that stops the extension's start, and gives those headers
 *     without it.
 */
export type HeaderOptInPolicy = 'on-demand' | 'always' | 'unsupported';

function hostHeaderOptInPolicy(): HeaderOptInPolicy {
  if (isFirefox) return 'unsupported';
  return isChrome || isEdge ? 'on-demand' : 'always';
}

export interface ChromeWebRequestEventSourceOptions {
  readonly headerOptIn?: HeaderOptInPolicy;
  readonly headerOptInLedger?: HeaderOptInLedger;
}

/** What every webRequest callback's `details` carries. */
interface DeliveredDetails {
  readonly tabId?: number;
  readonly requestId: string;
  readonly timeStamp: number;
  readonly initiator?: string;
}

type ChromeWebRequestEvent<D> = chrome.webRequest.WebRequestEvent<(details: D) => void, string[]>;

/** What a delivery tells the opt-in's controller: a request's start, its end, or one of the two events it judges. */
type RequestMoment = 'started' | 'ended' | HeaderEvent;

export class ChromeWebRequestEventSource implements WebRequestEventSource {
  /**
   * Held by whoever reads the headers only the opt-in gives. Where the
   * host does not take the opt-in on demand a hold changes nothing.
   */
  readonly headerOptIn = new HeaderOptInDemand();

  private readonly listeners = new Set<Listener>();
  private readonly extensionTrafficListeners = new Set<Listener>();
  private readonly siteRequestListeners = new Set<SiteRequestListener>();
  private readonly unsubscribes: Array<() => void> = [];
  private readonly headerOptInPolicy: HeaderOptInPolicy;
  private readonly headerOptInLedger: HeaderOptInLedger | undefined;
  private headerOptInController: HeaderOptInController | undefined;
  /** Registrations made in this worker's life. The browser counts them the same way, and never back. */
  private registrations = 0;
  private installed = false;
  private isWorkerStartOver = false;
  private ownOrigin: string | undefined;

  constructor(options: ChromeWebRequestEventSourceOptions = {}) {
    this.headerOptInPolicy = options.headerOptIn ?? hostHeaderOptInPolicy();
    this.headerOptInLedger = options.headerOptInLedger;
  }

  /**
   * Subscribe to normalized webRequest events. The chrome listeners
   * are installed lazily on first subscribe; they remain installed for
   * the SW lifetime (re-disposing on every unsubscribe would thrash the
   * webRequest dispatcher).
   */
  subscribe(listener: Listener): () => void {
    if (!this.installed) this.install();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Second channel: the extension's OWN traffic — events with
   * `tabId === -1` whose initiator is the extension origin, i.e. the
   * SW's own fetches (the request executor's sends). These never enter
   * the lifecycle pipeline (`subscribe` still sees only tab-bound
   * events); the request executor's wire capture consumes this channel
   * for facts `fetch()` withholds (Set-Cookie, remote IP).
   */
  subscribeExtensionTraffic(listener: Listener): () => void {
    if (!this.installed) this.install();
    this.extensionTrafficListeners.add(listener);
    return () => {
      this.extensionTrafficListeners.delete(listener);
    };
  }

  /**
   * Third channel: the start of a request a site made with no tab behind
   * it — `tabId === -1` with a web origin as initiator, which is how a
   * site's service worker asks the network. Its start alone, and nothing
   * of what it carries. With no listener such a request is dropped as it
   * always was.
   */
  subscribeSiteRequests(listener: SiteRequestListener): () => void {
    if (!this.installed) this.install();
    this.siteRequestListeners.add(listener);
    return () => {
      this.siteRequestListeners.delete(listener);
    };
  }

  /**
   * Settles once a hold taken on {@link headerOptIn} is in force: the
   * browser gives the headers to every request that starts from then on.
   */
  whenHeaderOptInReady(): Promise<void> {
    if (!this.installed) this.install();
    return this.headerOptInController?.whenInForce() ?? Promise.resolve();
  }

  /**
   * Told once the worker's start is over. The opt-in pair the worker
   * before this one left is kept until then, for the readers that come
   * back during the start, and given back if none of them holds it.
   */
  workerStartIsOver(): void {
    this.isWorkerStartOver = true;
    this.headerOptInController?.startIsOver();
  }

  /** Tear down all chrome listeners. Intended for tests / SW shutdown only. */
  dispose(): void {
    for (const off of this.unsubscribes) off();
    this.unsubscribes.length = 0;
    this.listeners.clear();
    this.extensionTrafficListeners.clear();
    this.siteRequestListeners.clear();
    this.installed = false;
  }

  private install(): void {
    const browserAPI = getBrowserAPI();
    try {
      // Built from protocol + host, not `.origin` — WHATWG URL yields the
      // literal string "null" as the origin of non-special schemes like
      // chrome-extension:// in some engines.
      const base = new URL(browserAPI.runtime.getURL(''));
      this.ownOrigin = `${base.protocol}//${base.host}`;
    } catch {
      this.ownOrigin = undefined;
    }
    const wr = browserAPI.webRequest;
    if (!wr) {
      logger.info('LifecycleHost', 'webRequest API unavailable; correlator inert');
      this.installed = true;
      return;
    }

    // `onBeforeRedirect` never takes the opt-in: what it would add is
    // overwritten on the next hop's `onSendHeaders`.
    const optIn = this.headerOptInPolicy === 'always' ? ['extraHeaders'] : [];
    this.bind(wr.onBeforeRequest, this.deliver(mapOnBeforeRequest, 'started'));
    this.bind(wr.onSendHeaders, this.deliver(mapOnSendHeaders, 'sendHeaders'), ['requestHeaders', ...optIn]);
    this.bind(wr.onHeadersReceived, this.deliver(mapOnHeadersReceived, 'headersReceived'), [
      'responseHeaders',
      ...optIn,
    ]);
    this.bind(wr.onBeforeRedirect, this.deliver(mapOnBeforeRedirect), ['responseHeaders']);
    this.bind(wr.onCompleted, this.deliver(mapOnCompleted, 'ended'));
    this.bind(wr.onErrorOccurred, this.deliver(mapOnErrorOccurred, 'ended'));
    if (this.headerOptInPolicy === 'on-demand') this.followHeaderOptInDemand(wr, browserAPI.runtime);

    this.installed = true;
  }

  /**
   * Hand the opt-in pair to its controller. Left out where the host lacks
   * one of the events the pair and its bookkeeping are registered on.
   */
  private followHeaderOptInDemand(wr: typeof chrome.webRequest, runtime: typeof chrome.runtime): void {
    const { onBeforeRequest, onSendHeaders, onHeadersReceived } = wr;
    if (!onBeforeRequest || !onSendHeaders || !onHeadersReceived) return;
    const sendHeaders = this.deliver(mapOnSendHeaders, 'sendHeaders', 'opt-in');
    const headersReceived = this.deliver(mapOnHeadersReceived, 'headersReceived', 'opt-in');
    let removePair: Array<() => void> = [];
    const registrationsSoFar = (): number => this.registrations;
    const registrar: HeaderOptInRegistrar = {
      get registrations() {
        return registrationsSoFar();
      },
      addPair: () => {
        removePair = [
          this.register(onSendHeaders, sendHeaders, ['requestHeaders', 'extraHeaders']),
          this.register(onHeadersReceived, headersReceived, ['responseHeaders', 'extraHeaders']),
        ];
      },
      removePair: () => {
        for (const off of removePair) off();
        removePair = [];
      },
      skip: () => this.register(onBeforeRequest, () => {})(),
      whenTaken: async () => {
        await runtime.getPlatformInfo();
      },
    };
    const controller = new HeaderOptInController({
      registrar,
      ledger: this.headerOptInLedger ?? createSessionHeaderOptInLedger(),
      demand: this.headerOptIn,
    });
    if (this.isWorkerStartOver) controller.startIsOver();
    this.headerOptInController = controller;
    this.unsubscribes.push(() => {
      controller.dispose();
      this.headerOptInController = undefined;
    });
  }

  private bind<D>(
    event: ChromeWebRequestEvent<D> | undefined,
    listener: (details: D) => void,
    extraInfoSpec: string[] = [],
  ): void {
    if (!event) return;
    this.unsubscribes.push(this.register(event, listener, extraInfoSpec));
  }

  /** Every webRequest registration of the extension is made here. Returns its removal. */
  private register<D>(
    event: ChromeWebRequestEvent<D>,
    listener: (details: D) => void,
    extraInfoSpec: string[] = [],
  ): () => void {
    // Firefox rejects an explicit `extraInfoSpec` arg on events that don't
    // accept one (e.g. `onErrorOccurred`) — even an empty array throws
    // "Incorrect argument types". Pass the third arg only when the caller
    // actually opted into something.
    if (extraInfoSpec.length > 0) {
      event.addListener(listener, ALL_URLS_FILTER, extraInfoSpec);
    } else {
      event.addListener(listener, ALL_URLS_FILTER);
    }
    this.registrations++;
    return () => event.removeListener(listener);
  }

  /**
   * The callback for one listener: tells the opt-in's controller of the
   * moment, lets the delivery through where the event has two listeners
   * and this one speaks, then routes it by tab.
   */
  private deliver<D extends DeliveredDetails>(
    map: (details: D) => WebRequestEvent,
    moment?: RequestMoment,
    headerListener: HeaderListener = 'plain',
  ): (details: D) => void {
    return (details) => {
      if (moment !== undefined && !this.passesHeaderOptIn(moment, headerListener, details)) return;
      const tabId = details.tabId;
      if (tabId === undefined) return;
      // Events not bound to a real tab never enter the lifecycle
      // pipeline. The extension's OWN fetches (SW-initiated, own-origin
      // initiator) route to the extension-traffic channel instead, and
      // the start of a site's is told to whoever listens for those; all
      // other tab-less traffic (other extensions, browser internals) is
      // dropped as before.
      if (tabId === -1) {
        if (moment === 'started' && this.siteRequestListeners.size > 0) this.tellOfSiteRequest(details);
        if (this.extensionTrafficListeners.size === 0) return;
        if (this.ownOrigin === undefined) return;
        if (details.initiator !== this.ownOrigin) return;
        this.fanExtensionTraffic(map(details));
        return;
      }
      this.fan(map(details));
    };
  }

  /** Every request is told to the controller, whatever its tab: the browser hands the pair all of them. */
  private passesHeaderOptIn(moment: RequestMoment, listener: HeaderListener, details: DeliveredDetails): boolean {
    const controller = this.headerOptInController;
    if (controller === undefined) return true;
    if (moment === 'started') {
      controller.requestStarted(details.requestId, details.timeStamp);
      return true;
    }
    if (moment === 'ended') {
      controller.requestEnded(details.requestId);
      return true;
    }
    return controller.admit(moment, listener, details.requestId, details.timeStamp);
  }

  private fan(event: WebRequestEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  private fanExtensionTraffic(event: WebRequestEvent): void {
    for (const listener of this.extensionTrafficListeners) listener(event);
  }

  private tellOfSiteRequest({ initiator, timeStamp }: DeliveredDetails): void {
    if (initiator === undefined || !WEB_ORIGIN.test(initiator)) return;
    for (const listener of this.siteRequestListeners) listener(initiator, timeStamp);
  }
}

// ---- chrome.webRequest details → oracle event mappers --------------------

function mapOnBeforeRequest(d: chrome.webRequest.OnBeforeRequestDetails): OnBeforeRequestEvent {
  return {
    method_kind: 'onBeforeRequest',
    tabId: d.tabId,
    requestId: d.requestId,
    url: d.url,
    method: d.method,
    type: d.type,
    timeStamp: d.timeStamp,
    initiator: readInitiator(d),
    frameId: d.frameId,
    ...(d.documentId !== undefined ? { documentId: d.documentId } : {}),
    ...(d.frameType !== undefined ? { frameType: d.frameType } : {}),
  };
}

function mapOnSendHeaders(d: chrome.webRequest.OnSendHeadersDetails): OnSendHeadersEvent {
  return {
    method_kind: 'onSendHeaders',
    tabId: d.tabId,
    requestId: d.requestId,
    url: d.url,
    method: d.method,
    type: d.type,
    timeStamp: d.timeStamp,
    initiator: readInitiator(d),
    frameId: d.frameId,
    ...(d.documentId !== undefined ? { documentId: d.documentId } : {}),
    ...(d.frameType !== undefined ? { frameType: d.frameType } : {}),
    requestHeaders: normalizeHeaders(d.requestHeaders),
  };
}

function mapOnHeadersReceived(d: chrome.webRequest.OnHeadersReceivedDetails): OnHeadersReceivedEvent {
  return {
    method_kind: 'onHeadersReceived',
    tabId: d.tabId,
    requestId: d.requestId,
    url: d.url,
    method: d.method,
    type: d.type,
    timeStamp: d.timeStamp,
    initiator: readInitiator(d),
    frameId: d.frameId,
    ...(d.documentId !== undefined ? { documentId: d.documentId } : {}),
    ...(d.frameType !== undefined ? { frameType: d.frameType } : {}),
    statusCode: d.statusCode,
    statusLine: d.statusLine,
    responseHeaders: normalizeHeaders(d.responseHeaders),
  };
}

function mapOnBeforeRedirect(d: chrome.webRequest.OnBeforeRedirectDetails): OnBeforeRedirectEvent {
  return {
    method_kind: 'onBeforeRedirect',
    tabId: d.tabId,
    requestId: d.requestId,
    url: d.url,
    method: d.method,
    type: d.type,
    timeStamp: d.timeStamp,
    initiator: readInitiator(d),
    frameId: d.frameId,
    ...(d.documentId !== undefined ? { documentId: d.documentId } : {}),
    ...(d.frameType !== undefined ? { frameType: d.frameType } : {}),
    statusCode: d.statusCode,
    redirectUrl: d.redirectUrl,
    responseHeaders: normalizeHeaders(d.responseHeaders),
    fromCache: d.fromCache,
    ...(d.ip !== undefined ? { ip: d.ip } : {}),
  };
}

function mapOnCompleted(d: chrome.webRequest.OnCompletedDetails): OnCompletedEvent {
  return {
    method_kind: 'onCompleted',
    tabId: d.tabId,
    requestId: d.requestId,
    url: d.url,
    method: d.method,
    type: d.type,
    timeStamp: d.timeStamp,
    initiator: readInitiator(d),
    frameId: d.frameId,
    ...(d.documentId !== undefined ? { documentId: d.documentId } : {}),
    ...(d.frameType !== undefined ? { frameType: d.frameType } : {}),
    statusCode: d.statusCode,
    statusLine: d.statusLine,
    fromCache: d.fromCache,
    ...(d.ip !== undefined ? { ip: d.ip } : {}),
  };
}

function mapOnErrorOccurred(d: chrome.webRequest.OnErrorOccurredDetails): OnErrorOccurredEvent {
  return {
    method_kind: 'onErrorOccurred',
    tabId: d.tabId,
    requestId: d.requestId,
    url: d.url,
    method: d.method,
    type: d.type,
    timeStamp: d.timeStamp,
    initiator: readInitiator(d),
    frameId: d.frameId,
    ...(d.documentId !== undefined ? { documentId: d.documentId } : {}),
    ...(d.frameType !== undefined ? { frameType: d.frameType } : {}),
    error: d.error,
    fromCache: d.fromCache,
    ...(d.ip !== undefined ? { ip: d.ip } : {}),
  };
}

function normalizeHeaders(
  headers: chrome.webRequest.HttpHeader[] | undefined,
): readonly WebRequestHeader[] | undefined {
  if (headers === undefined) return undefined;
  return headers.map((h) => ({ name: h.name, value: h.value }));
}

/** `initiator` exists in MV3 webRequest but is not in older `@types/chrome`. */
function readInitiator(d: { initiator?: string }): string | undefined {
  return d.initiator;
}
