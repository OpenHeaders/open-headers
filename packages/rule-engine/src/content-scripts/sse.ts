/**
 * Server-sent events wrapper — wraps the EventSource constructor to
 * modify / inject / drop events on matching streams. Self-contained func
 * injection (serialized into the page MAIN world).
 */

import type { SseRule } from '@openheaders/core/types';
import type { FuncInjection } from '../builders/types';
import { gateBeforeSend } from './request-gate';
import type { OhOriginals, PageContext, SseConfig } from './types';

export function buildSseInjection(rule: SseRule, page: PageContext = {}): FuncInjection | null {
  const gate = gateBeforeSend(rule, 'xmlhttprequest', page);
  if (gate === null) return null;
  const config: SseConfig = {
    ruleUid: rule.uid,
    gate,
    operation: rule.action.operation,
    eventName: rule.action.eventName,
    filter: rule.action.messageFilter,
    payload: rule.action.payload ?? '',
    injectTrigger: rule.action.injectTrigger ?? 'open',
  };
  return {
    kind: 'func',
    func: sseInjectionFunc as unknown as (cfg: never) => void,
    args: [config],
  };
}

/**
 * Wraps the EventSource constructor to modify / inject / drop events on
 * matching streams. The interceptor pre-registers for the configured
 * event type (`eventName`, or the default 'message') at construction —
 * before any page listener or `onmessage` assignment — so
 * `stopImmediatePropagation()` always wins. Same `__ohSynthetic`
 * re-dispatch tagging as the WebSocket wrapper.
 */
function sseInjectionFunc(cfg: SseConfig): void {
  const oh = (window as unknown as { __ohOrig?: OhOriginals }).__ohOrig;
  if (!oh) return;
  const takes = oh.matcher(cfg.gate);
  // A stream outlives a reset of the page's wrappers: it reports through the
  // capture that stands when it acts, not the one it was opened under.
  const current = (): OhOriginals => (window as unknown as { __ohOrig?: OhOriginals }).__ohOrig ?? oh;

  function matchesMessage(data: unknown): boolean {
    if (!cfg.filter) return true;
    if (typeof data !== 'string') return false;
    if (cfg.filter.matchType === 'regex') {
      try {
        return new RegExp(cfg.filter.value, 'i').test(data);
      } catch {
        return false;
      }
    }
    return data.indexOf(cfg.filter.value) !== -1;
  }

  function fire(url: string): void {
    current().fire(cfg.ruleUid, url, 'sse');
  }

  // Relay the wire-invisible side of the action (see OhMessageCapture).
  // SSE is receive-only: modify/drop act after wire capture (the wire
  // holds the original) and injected events never cross the wire, so
  // every capture is `receive` + the event type acted on.
  function report(
    url: string,
    op: 'replaced' | 'dropped' | 'injected',
    sides: { original?: unknown; delivered?: string },
  ): void {
    let abs = url;
    try {
      abs = new URL(url, document.baseURI).href;
    } catch {
      /* not resolvable — relay the raw value */
    }
    current().captureMessage({
      ruleUid: cfg.ruleUid,
      url: abs,
      t: Date.now(),
      direction: 'receive',
      op,
      eventName: cfg.eventName || 'message',
      ...(typeof sides.original === 'string' ? { original: sides.original } : {}),
      ...(sides.delivered !== undefined ? { delivered: sides.delivered } : {}),
    });
  }

  function originOf(url: string): string {
    // A real event's MessageEvent.origin is the stream's origin, not the
    // full endpoint URL — resolve relative endpoints against the page base
    // (as the match does), then take the origin.
    try {
      return new URL(url, document.baseURI).origin;
    } catch {
      return url;
    }
  }

  type SyntheticMessageEvent = MessageEvent & { __ohSynthetic?: boolean };

  const eventType = cfg.eventName || 'message';

  function deliver(es: EventSource, data: string, origin: string, lastEventId: string): void {
    const ev = new MessageEvent(eventType, { data, origin, lastEventId }) as SyntheticMessageEvent;
    ev.__ohSynthetic = true;
    es.dispatchEvent(ev);
  }

  const OrigEventSource = window.EventSource;

  function WrappedEventSource(this: unknown, url: string | URL, init?: EventSourceInit): EventSource {
    const es = init === undefined ? new OrigEventSource(url) : new OrigEventSource(url, init);
    const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.href : String(url);
    if (!takes(urlStr)) return es;

    if (cfg.operation === 'modify' || cfg.operation === 'drop') {
      es.addEventListener(eventType, (ev: MessageEvent) => {
        if ((ev as SyntheticMessageEvent).__ohSynthetic) return;
        if (!matchesMessage(ev.data)) return;
        fire(urlStr);
        if (cfg.operation === 'modify') {
          report(urlStr, 'replaced', { original: ev.data, delivered: cfg.payload });
        } else {
          report(urlStr, 'dropped', { original: ev.data });
        }
        ev.stopImmediatePropagation();
        if (cfg.operation === 'modify') deliver(es, cfg.payload, ev.origin, ev.lastEventId);
      });
    } else {
      // Deferred a tick — same reasoning as the WebSocket wrapper: the
      // synthetic event must land after its trigger finishes dispatching.
      const injectSoon = (): void => {
        setTimeout(() => {
          fire(urlStr);
          report(urlStr, 'injected', { delivered: cfg.payload });
          deliver(es, cfg.payload, originOf(urlStr), '');
        }, 0);
      };
      if (cfg.injectTrigger === 'message') {
        es.addEventListener(eventType, (ev: MessageEvent) => {
          if ((ev as SyntheticMessageEvent).__ohSynthetic) return;
          if (!matchesMessage(ev.data)) return;
          injectSoon();
        });
      } else {
        es.addEventListener('open', () => injectSoon());
      }
    }

    return es;
  }

  WrappedEventSource.prototype = OrigEventSource.prototype;
  const statics = WrappedEventSource as unknown as Record<string, number>;
  statics.CONNECTING = OrigEventSource.CONNECTING;
  statics.OPEN = OrigEventSource.OPEN;
  statics.CLOSED = OrigEventSource.CLOSED;
  window.EventSource = WrappedEventSource as unknown as typeof EventSource;
}
