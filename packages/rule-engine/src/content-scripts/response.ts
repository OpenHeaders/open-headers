/**
 * Response wrapper — "Modify Response" across the source×bodyType matrix.
 * Static cells use a self-contained func injection (mock synthesizes a reply;
 * network swaps the real response body). Dynamic cells embed the user's
 * `buildResponse()` / `modifyResponse()` in a string-template inline script.
 */

import type { ResponseRule } from '@openheaders/core/types';
import { compilePageReplyGate, compilePageRequestGate, type PageRequestGate } from '@openheaders/core/utils';
import type { Injection } from '../builders/types';
import { GRAPHQL_MATCHER_CODE, requestMatcherCode } from './inline-helpers';
import { gateBeforeSend } from './request-gate';
import type { GraphqlFilter, OhCaptureSnapshot, OhOriginals, PageContext, StaticResponseConfig } from './types';

/** A network-source rule waits for the real reply, so it may ask something of
 *  it; a mock answers before there is one. */
export function buildResponseInjection(rule: ResponseRule, page: PageContext = {}): Injection | null {
  const gate =
    rule.action.responseSource === 'network'
      ? compilePageRequestGate(rule, 'xmlhttprequest', page.url)
      : gateBeforeSend(rule, 'xmlhttprequest', page);
  if (gate === null) return null;
  const terminals = page.terminals ?? [];
  const bodyType = rule.action.bodyType || 'static';
  if (bodyType === 'dynamic') {
    return { kind: 'inline-script', code: generateDynamicResponseScript(rule, gate, terminals) };
  }
  const { responseSource, statusCode, responseBody, contentType, responseHeaders } = rule.action;
  const config: StaticResponseConfig = {
    ruleUid: rule.uid,
    gate,
    terminals: [...terminals],
    reply: compilePageReplyGate(rule) ?? undefined,
    source: responseSource,
    statusCode,
    body: responseBody,
    contentType,
    responseHeaders,
    graphqlFilter:
      rule.action.resourceType === 'graphql' && rule.action.graphqlFilter?.key ? rule.action.graphqlFilter : undefined,
  };
  return {
    kind: 'func',
    func: staticResponseInjectionFunc as unknown as (cfg: never) => void,
    args: [config],
  };
}

function staticResponseInjectionFunc(cfg: StaticResponseConfig): void {
  const oh = (window as unknown as { __ohOrig?: OhOriginals }).__ohOrig;
  if (!oh) return;
  // Standing down for a block rule is critical for mock: it never touches the
  // network, so it would silently defeat the block.
  const takes = oh.matcher(cfg.gate, cfg.terminals);

  function matchesGraphQL(bodyStr: unknown, filter: GraphqlFilter | undefined): boolean {
    if (!filter?.key) return true;
    if (typeof bodyStr !== 'string' || bodyStr.length === 0) return false;
    try {
      const parsed: unknown = JSON.parse(bodyStr);
      if (parsed == null || typeof parsed !== 'object') return false;
      const v = (parsed as Record<string, unknown>)[filter.key];
      if (typeof v !== 'string') return false;
      return filter.operator === 'Contains' ? v.indexOf(filter.value) !== -1 : v === filter.value;
    } catch {
      return false;
    }
  }

  function fire(url: string): void {
    oh?.fire(cfg.ruleUid, url, 'response');
  }

  /** Whether the real reply is one the rule replaces; a rule that asked
   *  something of it only acts — and reports — from here. */
  function replacesReply(url: string, header: (name: string) => string | null): boolean {
    if (!cfg.reply) return true;
    if (!oh?.replyMatches(cfg.reply, url, header)) return false;
    fire(url);
    return true;
  }

  function headerPairs(h: Headers): { name: string; value: string }[] {
    const out: { name: string; value: string }[] = [];
    h.forEach((value, name) => {
      out.push({ name, value });
    });
    return out;
  }

  function absoluteUrl(url: string): string {
    try {
      return new URL(url, document.baseURI).href;
    } catch {
      return url;
    }
  }

  function parseXhrHeaders(raw: string): { name: string; value: string }[] {
    const out: { name: string; value: string }[] = [];
    for (const line of (raw || '').trim().split(/\r?\n/)) {
      const i = line.indexOf(':');
      if (i > 0) out.push({ name: line.slice(0, i).trim(), value: line.slice(i + 1).trim() });
    }
    return out;
  }

  // Relay the two-sided capture for a network-source match: the `served` body
  // the page receives (the static override) plus the real server `original`,
  // read off a CLONE in the background so the page's served Response is never
  // blocked. A clone-read failure (binary / already-consumed) relays
  // served-only. The inspector joins this to the request by (url, method,
  // start) — `startedAt` is the request's start instant.
  function captureNetwork(
    real: Response,
    servedHeaders: Headers,
    url: string,
    method: string,
    startedAt: number,
  ): void {
    const served: OhCaptureSnapshot = {
      statusCode: cfg.statusCode || real.status,
      statusText: real.statusText,
      headers: headerPairs(servedHeaders),
      body: { content: cfg.body, encoding: '' },
    };
    const relay = (original?: OhCaptureSnapshot): void => {
      oh?.captureResponse({
        ruleUid: cfg.ruleUid,
        url: absoluteUrl(url),
        method,
        startedAt,
        served,
        ...(original ? { original } : {}),
      });
    };
    try {
      real
        .clone()
        .text()
        .then(
          (text) =>
            relay({
              statusCode: real.status,
              statusText: real.statusText,
              headers: headerPairs(real.headers),
              body: { content: text, encoding: '' },
            }),
          () => relay(),
        );
    } catch {
      relay();
    }
  }

  // mock: build headers from scratch (CT defaults to JSON). network: start
  // from the real response and layer the override on top (empty CT = no
  // override, empty map = keep the server's headers). The real body-framing
  // headers describe the original bytes, so drop them before the substituted
  // body lands — the attached fulfill path strips the same set, and a user
  // override (applied after) can still re-set one.
  function buildHeaders(real?: Headers): Headers {
    const h = real ? new Headers(real) : new Headers();
    if (real) for (const k of ['content-encoding', 'content-length', 'transfer-encoding']) h.delete(k);
    const ct = cfg.contentType || (cfg.source === 'mock' ? 'application/json' : '');
    if (ct) h.set('Content-Type', ct);
    for (const k in cfg.responseHeaders) h.set(k, cfg.responseHeaders[k]!);
    return h;
  }

  const origFetch = window.fetch;
  window.fetch = function (this: typeof window, ...args: Parameters<typeof fetch>): ReturnType<typeof fetch> {
    const { url, method } = oh.requestOf(args);
    if (takes(url, method)) {
      const reqBody = (args[1] as RequestInit | undefined)?.body;
      const bodyStr = typeof reqBody === 'string' ? reqBody : reqBody == null ? '' : String(reqBody);
      if (!matchesGraphQL(bodyStr, cfg.graphqlFilter)) return origFetch.apply(this, args);
      if (!cfg.reply) fire(url);
      if (cfg.source === 'mock') {
        return Promise.resolve(new Response(cfg.body, { status: cfg.statusCode || 200, headers: buildHeaders() }));
      }
      const startedAt = Date.now();
      return origFetch.apply(this, args).then((real) => {
        if (!replacesReply(url, (name) => real.headers.get(name))) return real;
        const servedHeaders = buildHeaders(real.headers);
        captureNetwork(real, servedHeaders, url, method, startedAt);
        return new Response(cfg.body, {
          status: cfg.statusCode || real.status,
          statusText: real.statusText,
          headers: servedHeaders,
        });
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
      const reqBody = args[0];
      const bodyStr = typeof reqBody === 'string' ? reqBody : reqBody == null ? '' : String(reqBody);
      if (!matchesGraphQL(bodyStr, cfg.graphqlFilter)) {
        origXHRSend.apply(this, args);
        return;
      }
      if (!cfg.reply) fire(url);
      if (cfg.source === 'mock') {
        // Synthetic: never call the real send, fabricate readyState 4.
        Object.defineProperty(this, 'status', { get: () => cfg.statusCode || 200 });
        Object.defineProperty(this, 'statusText', { get: () => 'OK' });
        Object.defineProperty(this, 'responseText', { get: () => cfg.body });
        Object.defineProperty(this, 'response', { get: () => cfg.body });
        Object.defineProperty(this, 'readyState', { writable: true, value: 4 });
        setTimeout(() => {
          (this as XMLHttpRequest & { readyState: number }).readyState = 4;
          if (this.onreadystatechange) this.onreadystatechange.call(this, new Event('readystatechange'));
          if (this.onload) this.onload.call(this, new ProgressEvent('load'));
        }, 10);
        return;
      }
      // network: send for real, swap the body once the response lands.
      // `status === 0` keeps the real status. Header overrides are
      // fetch-only — XHR exposes no writable response-header surface.
      const origOnLoad = this.onload;
      const origOnRSC = this.onreadystatechange;
      const startedAt = Date.now();
      const method = this.__ohMethod ?? 'GET';
      this.onload = null;
      this.onreadystatechange = null;
      this.addEventListener(
        'load',
        () => {
          if (!replacesReply(url, (name) => this.getResponseHeader(name))) {
            if (origOnRSC) origOnRSC.call(this, new Event('readystatechange'));
            if (origOnLoad) origOnLoad.call(this, new ProgressEvent('load'));
            return;
          }
          // Capture the real reply (the `original`) before overriding the
          // getters, then relay both sides for the Served | Original view.
          const originalText = this.responseText;
          const originalStatus = this.status;
          const originalStatusText = this.statusText;
          const headers = parseXhrHeaders(this.getAllResponseHeaders());
          Object.defineProperty(this, 'responseText', { get: () => cfg.body, configurable: true });
          Object.defineProperty(this, 'response', { get: () => cfg.body, configurable: true });
          if (cfg.statusCode !== 0) {
            Object.defineProperty(this, 'status', { get: () => cfg.statusCode, configurable: true });
          }
          oh.captureResponse({
            ruleUid: cfg.ruleUid,
            url: absoluteUrl(url),
            method,
            startedAt,
            served: {
              statusCode: cfg.statusCode || originalStatus,
              statusText: originalStatusText,
              headers,
              body: { content: cfg.body, encoding: '' },
            },
            original: {
              statusCode: originalStatus,
              statusText: originalStatusText,
              headers,
              body: { content: originalText, encoding: '' },
            },
          });
          if (origOnRSC) origOnRSC.call(this, new Event('readystatechange'));
          if (origOnLoad) origOnLoad.call(this, new ProgressEvent('load'));
        },
        { once: true },
      );
      origXHRSend.apply(this, args);
      return;
    }
    origXHRSend.apply(this, args);
  };
}

// ── Dynamic Response (inline script — user JS embedded) ─────────────
//
// Both dynamic cells embed arbitrary user JS, so they take the
// inline-<script> path (CSP-bound). The source axis picks the contract:
//   - network → user defines `modifyResponse(args)`; the real request is
//               sent and its response transformed.
//   - mock    → user defines `buildResponse({method,url,requestBody})`;
//               nothing is fetched and a synthetic reply is built from the
//               return value.

function generateDynamicResponseScript(
  rule: ResponseRule,
  gate: PageRequestGate,
  terminals: readonly PageRequestGate[],
): string {
  return rule.action.responseSource === 'mock'
    ? dynamicMockResponseScript(rule, gate, terminals)
    : dynamicNetworkResponseScript(rule, gate, terminals);
}

/**
 * network + dynamic — send the REAL request, then hand the response to the
 * user's modifyResponse(). CT/header overrides are merged onto the real
 * response headers (fetch only; XHR exposes no writable header surface).
 */
function dynamicNetworkResponseScript(
  rule: ResponseRule,
  gate: PageRequestGate,
  terminals: readonly PageRequestGate[],
): string {
  const { statusCode, responseBody, contentType, responseHeaders } = rule.action;
  const replyGateJSON = JSON.stringify(compilePageReplyGate(rule));
  const overrideStatus = statusCode || 0;
  const ruleUidLit = JSON.stringify(rule.uid);
  const contentTypeLit = JSON.stringify(contentType || '');
  const headersJSON = JSON.stringify(responseHeaders || {});
  const graphqlFilter =
    rule.action.resourceType === 'graphql' && rule.action.graphqlFilter?.key ? rule.action.graphqlFilter : null;
  const graphqlFilterJSON = JSON.stringify(graphqlFilter);

  return `(function(){
${requestMatcherCode(gate, terminals)}
${GRAPHQL_MATCHER_CODE}
var RULE_UID = ${ruleUidLit};
var REPLY_GATE = ${replyGateJSON};
var OVERRIDE_STATUS = ${overrideStatus};
var CONTENT_TYPE = ${contentTypeLit};
var EXTRA_HEADERS = ${headersJSON};
var GRAPHQL_FILTER = ${graphqlFilterJSON};

function __ohMergeHeaders(real) {
  var h = new Headers(real);
  h.delete('content-encoding'); h.delete('content-length'); h.delete('transfer-encoding');
  if (CONTENT_TYPE) h.set('Content-Type', CONTENT_TYPE);
  for (var k in EXTRA_HEADERS) h.set(k, EXTRA_HEADERS[k]);
  return h;
}

function __ohHeaderPairs(h) { var out = []; h.forEach(function(v, n) { out.push({ name: n, value: v }); }); return out; }
function __ohAbs(u) { try { return new URL(u, document.baseURI).href; } catch (e) { return u; } }
// Relay the two-sided capture (served / original) for the heuristic inspector
// — page-invisible, never blocks the page. Mirrors the static path's capture.
function __ohCaptureResponse(cap) {
  try { __oh.captureResponse(cap); } catch (e) {}
}
// Whether the real reply is one the rule replaces; a rule that asked something
// of it only acts — and reports — from here.
function __ohReplaces(url, header) {
  if (!REPLY_GATE) return true;
  if (!__oh.replyMatches(REPLY_GATE, url, header)) return false;
  __oh.fire(RULE_UID, url, 'response');
  return true;
}
function __ohParseXhrHeaders(raw) {
  var out = [];
  (raw || '').trim().split(/\\r?\\n/).forEach(function(line) {
    var i = line.indexOf(':');
    if (i > 0) out.push({ name: line.slice(0, i).trim(), value: line.slice(i + 1).trim() });
  });
  return out;
}

${responseBody}

var origFetch = window.fetch;
window.fetch = function() {
  var args = arguments;
  var self = this;
  var request = __oh.requestOf(args), url = request.url, requestMethod = request.method;
  if (!__ohTakes(url, requestMethod)) return origFetch.apply(self, args);
  var __reqBody = (args[1] && args[1].body) || '';
  var __reqBodyStr = typeof __reqBody === 'string' ? __reqBody : (__reqBody == null ? '' : String(__reqBody));
  if (!__ohMatchesGraphQL(__reqBodyStr, GRAPHQL_FILTER)) return origFetch.apply(self, args);
  if (!REPLY_GATE) __oh.fire(RULE_UID, url, 'response');

  var requestHeaders = (args[1] && args[1].headers) || {};
  var requestData = (args[1] && args[1].body) || null;
  var __ohStart = Date.now();

  return origFetch.apply(self, args).then(function(response) {
    if (!__ohReplaces(url, function(name) { return response.headers.get(name); })) return response;
    return response.clone().text().then(function(responseText) {
      var responseJSON = null;
      try { responseJSON = JSON.parse(responseText); } catch(e) {}

      var modifyArgs = {
        method: requestMethod,
        url: url,
        response: responseText,
        responseType: response.headers.get('content-type') || '',
        requestHeaders: requestHeaders instanceof Headers ? Object.fromEntries(requestHeaders.entries()) : requestHeaders,
        requestData: requestData,
        responseJSON: responseJSON,
      };

      try {
        var modified = modifyResponse(modifyArgs);
        var body = typeof modified === 'object' ? JSON.stringify(modified) : String(modified);
        var status = OVERRIDE_STATUS || response.status;
        var servedHeaders = __ohMergeHeaders(response.headers);
        __ohCaptureResponse({
          ruleUid: RULE_UID, url: __ohAbs(url), method: requestMethod, startedAt: __ohStart,
          served: { statusCode: status, statusText: response.statusText, headers: __ohHeaderPairs(servedHeaders), body: { content: body, encoding: '' } },
          original: { statusCode: response.status, statusText: response.statusText, headers: __ohHeaderPairs(response.headers), body: { content: responseText, encoding: '' } },
        });
        return new Response(body, { status: status, statusText: response.statusText, headers: servedHeaders });
      } catch(err) {
        console.error('[Open Headers] modifyResponse() error:', err);
        return response;
      }
    });
  });
};

var origXHROpen = XMLHttpRequest.prototype.open;
var origXHRSend = XMLHttpRequest.prototype.send;
XMLHttpRequest.prototype.open = function() {
  this.__ohUrl = String(arguments[1] || '');
  this.__ohMethod = arguments[0] || 'GET';
  return origXHROpen.apply(this, arguments);
};
XMLHttpRequest.prototype.send = function(body) {
  var self = this;
  if (!this.__ohUrl || !__ohTakes(this.__ohUrl, this.__ohMethod)) {
    return origXHRSend.apply(this, arguments);
  }
  var __xhrBodyStr = typeof body === 'string' ? body : (body == null ? '' : String(body));
  if (!__ohMatchesGraphQL(__xhrBodyStr, GRAPHQL_FILTER)) {
    return origXHRSend.apply(this, arguments);
  }
  if (!REPLY_GATE) __oh.fire(RULE_UID, this.__ohUrl, 'response');

  var xhrUrl = this.__ohUrl;
  var xhrMethod = this.__ohMethod;
  var origOnReadyStateChange = this.onreadystatechange;
  var origOnLoad = this.onload;

  this.onreadystatechange = null;
  this.onload = null;

  var __ohStart = Date.now();
  var realOnLoad = function() {
    if (!__ohReplaces(xhrUrl, function(name) { return self.getResponseHeader(name); })) {
      if (origOnReadyStateChange) origOnReadyStateChange.call(self);
      if (origOnLoad) origOnLoad.call(self);
      return;
    }
    var responseText = self.responseText;
    var __ohStatus = self.status;
    var __ohStatusText = self.statusText;
    var __ohHeaders = __ohParseXhrHeaders(self.getAllResponseHeaders());
    var responseJSON = null;
    try { responseJSON = JSON.parse(responseText); } catch(e) {}

    var modifyArgs = {
      method: xhrMethod,
      url: xhrUrl,
      response: responseText,
      responseType: self.getResponseHeader('content-type') || '',
      requestHeaders: {},
      requestData: body,
      responseJSON: responseJSON,
    };

    try {
      var modified = modifyResponse(modifyArgs);
      var modifiedBody = typeof modified === 'object' ? JSON.stringify(modified) : String(modified);
      Object.defineProperty(self, 'responseText', { get: function() { return modifiedBody; }, configurable: true });
      Object.defineProperty(self, 'response', { get: function() { return modifiedBody; }, configurable: true });
      if (OVERRIDE_STATUS) {
        Object.defineProperty(self, 'status', { get: function() { return OVERRIDE_STATUS; }, configurable: true });
      }
      __ohCaptureResponse({
        ruleUid: RULE_UID, url: __ohAbs(xhrUrl), method: xhrMethod, startedAt: __ohStart,
        served: { statusCode: OVERRIDE_STATUS || __ohStatus, statusText: __ohStatusText, headers: __ohHeaders, body: { content: modifiedBody, encoding: '' } },
        original: { statusCode: __ohStatus, statusText: __ohStatusText, headers: __ohHeaders, body: { content: responseText, encoding: '' } },
      });
    } catch(err) {
      console.error('[Open Headers] modifyResponse() error:', err);
    }

    if (origOnReadyStateChange) origOnReadyStateChange.call(self);
    if (origOnLoad) origOnLoad.call(self);
  };

  this.addEventListener('load', realOnLoad, { once: true });
  return origXHRSend.call(this, body);
};
})();`;
}

/**
 * mock + dynamic — never touch the network. The user's buildResponse()
 * returns the body for a synthetic reply; status/CT/headers come from the
 * rule's static fields (statusCode falls back to 200, CT to JSON).
 */
function dynamicMockResponseScript(
  rule: ResponseRule,
  gate: PageRequestGate,
  terminals: readonly PageRequestGate[],
): string {
  const { statusCode, responseBody, contentType, responseHeaders } = rule.action;
  const status = statusCode || 200;
  const ruleUidLit = JSON.stringify(rule.uid);
  const contentTypeLit = JSON.stringify(contentType || 'application/json');
  const headersJSON = JSON.stringify(responseHeaders || {});
  const graphqlFilter =
    rule.action.resourceType === 'graphql' && rule.action.graphqlFilter?.key ? rule.action.graphqlFilter : null;
  const graphqlFilterJSON = JSON.stringify(graphqlFilter);

  return `(function(){
${requestMatcherCode(gate, terminals)}
${GRAPHQL_MATCHER_CODE}
var RULE_UID = ${ruleUidLit};
var STATUS = ${status};
var CONTENT_TYPE = ${contentTypeLit};
var EXTRA_HEADERS = ${headersJSON};
var GRAPHQL_FILTER = ${graphqlFilterJSON};

function __ohBuildHeaders() {
  var h = {};
  h['Content-Type'] = CONTENT_TYPE;
  for (var k in EXTRA_HEADERS) h[k] = EXTRA_HEADERS[k];
  return h;
}

${responseBody}

var origFetch = window.fetch;
window.fetch = function() {
  var args = arguments;
  var self = this;
  var request = __oh.requestOf(args), url = request.url, requestMethod = request.method;
  if (!__ohTakes(url, requestMethod)) return origFetch.apply(self, args);
  var __reqBody = (args[1] && args[1].body) || '';
  var __reqBodyStr = typeof __reqBody === 'string' ? __reqBody : (__reqBody == null ? '' : String(__reqBody));
  if (!__ohMatchesGraphQL(__reqBodyStr, GRAPHQL_FILTER)) return origFetch.apply(self, args);
  __oh.fire(RULE_UID, url, 'response');
  try {
    var built = buildResponse({ method: requestMethod, url: url, requestBody: __reqBodyStr });
    var body = typeof built === 'object' ? JSON.stringify(built) : String(built);
    return Promise.resolve(new Response(body, { status: STATUS, headers: __ohBuildHeaders() }));
  } catch(err) {
    console.error('[Open Headers] buildResponse() error:', err);
    return origFetch.apply(self, args);
  }
};

var origXHROpen = XMLHttpRequest.prototype.open;
var origXHRSend = XMLHttpRequest.prototype.send;
XMLHttpRequest.prototype.open = function() {
  this.__ohUrl = String(arguments[1] || '');
  this.__ohMethod = arguments[0] || 'GET';
  return origXHROpen.apply(this, arguments);
};
XMLHttpRequest.prototype.send = function(body) {
  var self = this;
  if (!this.__ohUrl || !__ohTakes(this.__ohUrl, this.__ohMethod)) {
    return origXHRSend.apply(this, arguments);
  }
  var __xhrBodyStr = typeof body === 'string' ? body : (body == null ? '' : String(body));
  if (!__ohMatchesGraphQL(__xhrBodyStr, GRAPHQL_FILTER)) {
    return origXHRSend.apply(this, arguments);
  }
  __oh.fire(RULE_UID, this.__ohUrl, 'response');
  try {
    var built = buildResponse({ method: this.__ohMethod, url: this.__ohUrl, requestBody: __xhrBodyStr });
    var out = typeof built === 'object' ? JSON.stringify(built) : String(built);
    Object.defineProperty(this, 'status', { get: function() { return STATUS; }, configurable: true });
    Object.defineProperty(this, 'statusText', { get: function() { return 'OK'; }, configurable: true });
    Object.defineProperty(this, 'responseText', { get: function() { return out; }, configurable: true });
    Object.defineProperty(this, 'response', { get: function() { return out; }, configurable: true });
    Object.defineProperty(this, 'readyState', { writable: true, value: 4 });
    setTimeout(function() {
      self.readyState = 4;
      if (self.onreadystatechange) self.onreadystatechange.call(self, new Event('readystatechange'));
      if (self.onload) self.onload.call(self, new ProgressEvent('load'));
    }, 10);
  } catch(err) {
    console.error('[Open Headers] buildResponse() error:', err);
    return origXHRSend.apply(this, arguments);
  }
};
})();`;
}
