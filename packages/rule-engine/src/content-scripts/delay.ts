/**
 * Static Delay wrapper — monkey-patches fetch/XHR to delay requests matching
 * the rule's request conditions. The injected func is self-contained (serialized
 * via Function.prototype.toString, re-parsed in the page MAIN world).
 */

import type { DelayRule } from '@openheaders/core/types';
import type { FuncInjection } from '../builders/types';
import { gateBeforeSend } from './request-gate';
import type { DelayConfig, OhOriginals, PageContext } from './types';

export function buildDelayInjection(rule: DelayRule, page: PageContext = {}): FuncInjection | null {
  const gate = gateBeforeSend(rule, 'xmlhttprequest', page);
  if (gate === null) return null;
  const config: DelayConfig = {
    ruleUid: rule.uid,
    gate,
    terminals: [...(page.terminals ?? [])],
    delayMs: Math.max(0, Math.min(rule.action.delayMs, 5000)),
  };
  return {
    kind: 'func',
    func: delayInjectionFunc as unknown as (cfg: never) => void,
    args: [config],
  };
}

/**
 * Monkey-patches fetch/XHR to delay the requests the configured gate takes.
 * MUST be self-contained — no closures, no outer refs. Serialized via
 * Function.prototype.toString and re-parsed in the page's MAIN world.
 */
function delayInjectionFunc(cfg: DelayConfig): void {
  const oh = (window as unknown as { __ohOrig?: OhOriginals }).__ohOrig;
  if (!oh) return;
  const takes = oh.matcher(cfg.gate, cfg.terminals);

  const origFetch = window.fetch;
  window.fetch = function (this: typeof window, ...args: Parameters<typeof fetch>): ReturnType<typeof fetch> {
    const { url, method } = oh.requestOf(args);
    if (takes(url, method)) {
      oh.fire(cfg.ruleUid, url, 'delay');
      return new Promise((resolve) => {
        setTimeout(() => resolve(origFetch.apply(this, args)), cfg.delayMs);
      });
    }
    return origFetch.apply(this, args);
  };

  const origXHROpen = XMLHttpRequest.prototype.open;
  const origXHRSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (
    this: XMLHttpRequest & { __ohUrl?: string; __ohMethod?: string },
    method: string,
    url: string | URL,
    async: boolean = true,
    username?: string | null,
    password?: string | null,
  ): void {
    this.__ohUrl = String(url);
    this.__ohMethod = method;
    origXHROpen.call(this, method, url, async, username, password);
  } as typeof XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.send = function (
    this: XMLHttpRequest & { __ohUrl?: string; __ohMethod?: string },
    ...args: Parameters<XMLHttpRequest['send']>
  ): void {
    const url = this.__ohUrl ?? '';
    if (url && takes(url, this.__ohMethod)) {
      oh.fire(cfg.ruleUid, url, 'delay');
      setTimeout(() => origXHRSend.apply(this, args), cfg.delayMs);
    } else {
      origXHRSend.apply(this, args);
    }
  };
}
