/**
 * A page for the rules that act inside one: this jsdom window with a server of
 * the test's own behind `fetch` and XHR, sockets and streams it can drive, the
 * browser's script injection run here, and a relay that hears what the rules did.
 */

import type { Rule } from '@openheaders/core/types';
import {
  buildRuleDelivery,
  compilePageRuleList,
  type DeliveryResult,
  PAGE_RULES_SLOT,
  type PageRuleList,
  type PageRuleListOptions,
  partsOf,
} from '@openheaders/rule-engine/page-rules';
import { PAGE_REPORT, type PageReport, PORT_OFFERED } from '@openheaders/rule-engine/page-rules/relay';
import { startPageRules } from '@openheaders/rule-engine/page-rules/runtime';
import { joinRequestRules } from '@openheaders/rule-engine/page-rules/runtime/requests';
import { joinSocketRules } from '@openheaders/rule-engine/page-rules/runtime/sockets';
import { joinStreamRules } from '@openheaders/rule-engine/page-rules/runtime/streams';
import { vi } from 'vitest';
import { PAGE_RULES_FILES } from '@/background/page-rules-script';
import { putSharedPorts } from './shared-port';

/** The packed files, as what each runs in the page. The relay is this page's own listener, or the test's. */
const FILES: Record<string, () => void> = {
  [PAGE_RULES_FILES.relay]: () => undefined,
  [PAGE_RULES_FILES.lateRelay]: () => undefined,
  [PAGE_RULES_FILES.list]: startPageRules,
  [PAGE_RULES_FILES.requests]: joinRequestRules,
  [PAGE_RULES_FILES.sockets]: joinSocketRules,
  [PAGE_RULES_FILES.streams]: joinStreamRules,
};

/** The page's script with all its parts, as at the start of a page. */
export function startScript(): void {
  for (const run of Object.values(FILES)) run();
}

/** jsdom ships neither WebSocket nor EventSource. */
export class FakeWebSocket extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  readonly url: string;
  readyState = FakeWebSocket.OPEN;
  readonly sent: unknown[] = [];
  constructor(url: string | URL, _protocols?: string | string[]) {
    super();
    this.url = String(url);
  }
  send(data: unknown): void {
    this.sent.push(data);
  }
  close(): void {
    this.readyState = FakeWebSocket.CLOSED;
  }
}

export class FakeEventSource extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  readonly url: string;
  readyState = FakeEventSource.OPEN;
  constructor(url: string | URL, _init?: EventSourceInit) {
    super();
    this.url = String(url);
  }
  close(): void {
    this.readyState = FakeEventSource.CLOSED;
  }
}

interface StreamWindow {
  WebSocket: typeof FakeWebSocket;
  EventSource: typeof FakeEventSource;
}

/** The page's own view of its sockets and streams, as the fakes they are. */
export const streamWindow = window as unknown as StreamWindow;

export interface TestPage {
  /** The server behind `fetch`, as the page's first `fetch`. */
  readonly server: ReturnType<typeof vi.fn<typeof fetch>>;
  /** Bodies handed to the browser's own XHR `send`. */
  xhrSent(): unknown[];
  /** The headers the last XHR goes out with: the browser adds a value to the
   *  one a header has, and opening the XHR clears them. */
  xhrHeaders(): Record<string, string>;
  /** What the rules told the relay, in order. */
  reports(): PageReport[];
  /** The rules that reported they acted, in order. */
  fired(): string[];
  close(): void;
}

/** `hasRelay: false`: the test brings the extension's own. */
export function openPage(
  answer: typeof fetch = async () => new Response('server'),
  { hasRelay = true }: { hasRelay?: boolean } = {},
): TestPage {
  const pristine = {
    fetch: window.fetch,
    open: XMLHttpRequest.prototype.open,
    send: XMLHttpRequest.prototype.send,
    setHeader: XMLHttpRequest.prototype.setRequestHeader,
    abort: XMLHttpRequest.prototype.abort,
  };
  const server = vi.fn<typeof fetch>(answer);
  const xhrSent: unknown[] = [];
  let xhrHeaders: Record<string, string> = {};
  const reports: PageReport[] = [];
  window.fetch = server;
  XMLHttpRequest.prototype.send = (sent?: unknown) => {
    xhrSent.push(sent);
  };
  XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, ...args: unknown[]) {
    xhrHeaders = {};
    Reflect.apply(pristine.open, this, args);
  };
  XMLHttpRequest.prototype.setRequestHeader = (name: string, value: string) => {
    xhrHeaders[name] = name in xhrHeaders ? `${xhrHeaders[name]}, ${value}` : value;
  };
  streamWindow.WebSocket = FakeWebSocket;
  streamWindow.EventSource = FakeEventSource;
  const takeSharedPortsAway = putSharedPorts();
  const onOffer = (event: Event): void => {
    const [port] = (event as MessageEvent).ports;
    port?.addEventListener(PAGE_REPORT, (told) => reports.push((told as MessageEvent<PageReport>).data));
    if (hasRelay) event.preventDefault();
  };
  window.addEventListener(PORT_OFFERED, onOffer, true);
  // jsdom runs a script tag in a window of its own, not in this one.
  const { appendChild } = document.head;
  const append = vi.spyOn(document.head, 'appendChild').mockImplementation(<T extends Node>(node: T): T => {
    if (!(node instanceof HTMLScriptElement)) return appendChild.call(document.head, node) as T;
    new Function(node.textContent ?? '')();
    return node;
  });
  const inject = vi.mocked(chrome.scripting.executeScript);
  inject.mockImplementation((async (injection: {
    files?: string[];
    func?: (...args: unknown[]) => unknown;
    args?: unknown[];
  }) => {
    for (const file of injection.files ?? []) FILES[file]!();
    return [{ result: injection.func?.(...(injection.args ?? [])) }];
  }) as never);

  return {
    server,
    xhrSent: () => xhrSent,
    xhrHeaders: () => xhrHeaders,
    reports: () => reports,
    fired: () => reports.filter(({ type }) => type === 'tabFire').map(({ ruleUid }) => ruleUid),
    close() {
      window.removeEventListener(PORT_OFFERED, onOffer, true);
      takeSharedPortsAway();
      append.mockRestore();
      inject.mockImplementation((() => Promise.resolve([])) as never);
      window.fetch = pristine.fetch;
      XMLHttpRequest.prototype.open = pristine.open;
      XMLHttpRequest.prototype.send = pristine.send;
      XMLHttpRequest.prototype.setRequestHeader = pristine.setHeader;
      XMLHttpRequest.prototype.abort = pristine.abort;
      Reflect.deleteProperty(window, PAGE_RULES_SLOT);
      Reflect.deleteProperty(window, 'ohHasRelay');
    },
  };
}

/** Hand this page a list, as the background's delivery does; what it had for it. */
export function deliverList(list: PageRuleList): DeliveryResult {
  const { func, args } = buildRuleDelivery(list);
  return (func as unknown as (cfg: unknown) => DeliveryResult)(args[0]);
}

/** The page's script, and these rules as all it acts on — the first time and at every edit. */
export function setPageRules(rules: readonly Rule[], options: PageRuleListOptions = {}): void {
  const list = compilePageRuleList(rules, options);
  if (!deliverList(list).isTaken) putScript(list);
}

/** The script with the parts a list asks for, as the background puts it there. */
export function putScript(list: PageRuleList): void {
  FILES[PAGE_RULES_FILES.list]!();
  for (const part of partsOf(list)) FILES[PAGE_RULES_FILES[part]]!();
}
