/**
 * Interceptor setup / reset + the page-invisible fire channel name.
 *
 * `oh-setup` captures the page's pristine fetch/XHR/WebSocket/EventSource once,
 * at document_start before any interceptor patches them, AND installs what every
 * wrapper shares: the one test of a rule's request and reply conditions
 * (`matcher`, `requestOf`, `replyMatches`) and the one fire dispatcher (`fire`),
 * which picks the private Runtime binding when present (a CDP-attached tab),
 * else `window.postMessage`. A wrapper without it does nothing. `oh-reset` restores the pristine references so a rule
 * edit/delete goes live without a page reload (the background re-injects the
 * current set fresh over clean originals).
 */

import type { PageHeaderTest, PageRequestGate } from '@openheaders/core/utils';
import type { FuncInjection } from '../builders/types';
import type { OhMessageCapture, OhOriginals, OhRequestCapture, OhResponseCapture } from './types';

/**
 * Name of the page-invisible fire channel. On a CDP-attached (in-scope) tab the
 * SW installs a global of this name via `Runtime.addBinding`; calling it emits a
 * `Runtime.bindingCalled` event straight to the debugger, bypassing the DOM. The
 * SW (`addBinding`) and `oh-setup` (which feature-detects the global) share this
 * one constant. Un-armed tabs have no such global, so the dispatcher falls back
 * to `window.postMessage`. Short + unobtrusive; a fixed name is page-guessable
 * (a page could fabricate a fire) but cannot OBSERVE a real one — a randomized
 * per-attach nonce is the deferred fabrication-hardening follow-up.
 */
export const OH_BINDING = '__ohb';

/** Capture the page's pristine fetch/XHR/WebSocket/EventSource once, at
 *  document_start, before any interceptor patches them, and install the fire
 *  dispatcher every wrapper reports through. */
export function buildSetupInjection(): FuncInjection {
  return { kind: 'func', func: ohSetupFunc as unknown as (cfg: never) => void, args: [OH_BINDING] };
}

function ohSetupFunc(bindingName: string): void {
  const w = window as unknown as { __ohOrig?: OhOriginals } & Record<string, unknown>;
  if (w.__ohOrig) return; // pristine originals already captured this page
  // Capture the private fire binding the SW installed on a CDP-attached tab
  // (absent on un-armed tabs). Held in this closure — NOT re-read from
  // window[bindingName] at fire time — so a real fire still reaches the
  // debugger even if the page later overwrites the global. The page can see
  // the global exists, but bindingCalled never touches the DOM.
  const bound = w[bindingName];
  const fireBinding = typeof bound === 'function' ? (bound as unknown as (payload: string) => void) : undefined;
  w.__ohOrig = {
    fetch: window.fetch,
    xhrOpen: XMLHttpRequest.prototype.open,
    xhrSend: XMLHttpRequest.prototype.send,
    xhrSetHeader: XMLHttpRequest.prototype.setRequestHeader,
    WebSocket: window.WebSocket,
    EventSource: window.EventSource,
    matcher(gate, terminals) {
      const compile = (g: PageRequestGate): ((url: string, method: string) => boolean) => {
        const regexes = g.regexSources.map((source) => new RegExp(source, 'i'));
        return (url, method) =>
          (!g.methods || g.methods.includes(method)) &&
          !g.excludedMethods?.includes(method) &&
          regexes.some((regex) => regex.test(url));
      };
      const own = compile(gate);
      const blocks = (terminals ?? []).map(compile);
      return (url, method = 'GET') => {
        // The gates are compiled from absolute patterns, which is also what the
        // network layer sees: resolve `fetch('/api/x')` against the page base.
        let abs = url;
        try {
          abs = new URL(url, document.baseURI).href;
        } catch {
          /* not resolvable — match against the raw value */
        }
        const verb = method.toUpperCase();
        return own(abs, verb) && !blocks.some((takes) => takes(abs, verb));
      };
    },
    requestOf(args) {
      const input = args[0] as Partial<Request> | string | URL | undefined;
      const init = args[1] as RequestInit | undefined;
      const request = typeof input === 'object' && input !== null && 'url' in input ? input : undefined;
      return { url: String(request?.url ?? input ?? ''), method: String(init?.method ?? request?.method ?? 'GET') };
    },
    replyMatches(gate, url, header) {
      if (!gate) return true;
      let crossOrigin = false;
      try {
        crossOrigin = new URL(url, document.baseURI).origin !== window.location.origin;
      } catch {
        /* not resolvable — the page's own */
      }
      // The headers a page may always read from a cross-origin reply.
      const readable = 'cache-control content-language content-length content-type expires last-modified pragma';
      const carries = (test: PageHeaderTest): boolean => {
        const value = header(test.name);
        if (value === null) return false;
        if (test.valueSources.length === 0) return true;
        const items = test.itemSource ? (value.match(new RegExp(test.itemSource, 'g')) ?? ['']) : [value];
        return test.valueSources.some((s) => items.some((item) => new RegExp(s, 'i').test(item.trim())));
      };
      const hidden = (test: PageHeaderTest): boolean =>
        crossOrigin && header(test.name) === null && !readable.split(' ').includes(test.name.toLowerCase());
      return (
        (gate.include.length === 0 || gate.include.some(carries)) &&
        !gate.exclude.some((test) => carries(test) || hidden(test))
      );
    },
    fire(ruleUid: string, url: string, kind: string): void {
      try {
        // Resolve relative fetch/XHR/stream inputs against the page base —
        // the SW dedups a scriptable fire against its observed network twin
        // (and adopts its requestId) by URL, and the network layer only
        // ever reports absolute URLs. A raw relative URL here would make
        // the same action count twice.
        let abs = url;
        try {
          abs = new URL(url, document.baseURI).href;
        } catch {
          /* not resolvable — report the raw value */
        }
        if (fireBinding) {
          fireBinding(JSON.stringify({ ruleUid, url: abs, kind, t: Date.now() }));
          return;
        }
        window.postMessage({ __ohFire: true, ruleUid, url: abs, kind, t: Date.now() }, '*');
      } catch {
        /* swallow */
      }
    },
    captureResponse(capture: OhResponseCapture): void {
      // Standard-mode only — the fire bridge forwards this to the heuristic
      // correlator. (A CDP-armed tab suppresses injection and captures via the
      // Fetch interceptor instead, so this never double-reports.)
      try {
        window.postMessage({ __ohResponseCapture: true, ...capture }, '*');
      } catch {
        /* swallow */
      }
    },
    captureRequest(capture: OhRequestCapture): void {
      try {
        window.postMessage({ __ohRequestCapture: true, ...capture }, '*');
      } catch {
        /* swallow */
      }
    },
    captureMessage(capture: OhMessageCapture): void {
      try {
        window.postMessage({ __ohMessageCapture: true, ...capture }, '*');
      } catch {
        /* swallow */
      }
    },
  };
}

/** Restore the pristine references, dropping every chained OH patch, and
 *  clear `__ohOrig` so the follow-up `oh-setup` re-captures — pristine refs
 *  AND a fresh dispatcher. The dispatcher's binding-vs-postMessage choice is
 *  closure-captured at setup time, so a tab armed after its page loaded keeps
 *  a stale page-visible postMessage dispatcher until re-captured; the reset
 *  path (which always re-runs `oh-setup` before the wrappers) is that
 *  re-capture. Re-injecting the current interceptor set afterwards rebuilds a
 *  clean chain — this is how a rule edit goes live without a reload. */
export function buildResetInjection(): FuncInjection {
  return { kind: 'func', func: ohResetFunc as unknown as (cfg: never) => void, args: [null] };
}

function ohResetFunc(): void {
  const w = window as unknown as { __ohOrig?: OhOriginals };
  const o = w.__ohOrig;
  if (!o) return;
  window.fetch = o.fetch;
  XMLHttpRequest.prototype.open = o.xhrOpen;
  XMLHttpRequest.prototype.send = o.xhrSend;
  XMLHttpRequest.prototype.setRequestHeader = o.xhrSetHeader;
  window.WebSocket = o.WebSocket;
  window.EventSource = o.EventSource;
  delete w.__ohOrig;
}
