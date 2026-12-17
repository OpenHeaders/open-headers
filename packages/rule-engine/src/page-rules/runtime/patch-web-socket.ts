/**
 * The page's `WebSocket`, looking up the standing rules when one is opened. A
 * socket keeps the rules it was opened under.
 *
 * What the server sends is met by a listener added before the page has the
 * socket, so its `stopImmediatePropagation()` runs ahead of every listener of
 * the page's. Each action also reports the side of it the network never saw.
 */

import type { PageRuleList, WsPageRule } from '../types';
import { absoluteUrl, compileGate, type RequestTest } from './gates';
import { compileMessageTest, deliver, isMadeHere, textOnly, watchConstructor } from './messages';
import type { PageTools } from './request-actions';

/** A relative endpoint resolves to the page's http(s) scheme; the wire, and a
 *  rule's conditions, are ws(s). */
function socketUrl(url: string): string {
  return absoluteUrl(url).replace(/^http/, 'ws');
}

function attach(rule: WsPageRule, ws: WebSocket, url: string, { reports }: PageTools): void {
  const { uid, operation, direction, payload } = rule;
  const actsOn = compileMessageTest(rule.filter);
  const fire = (): void => reports.fire(uid, url, 'ws');
  const report = (op: 'replaced' | 'dropped' | 'injected', sides: { original?: string; delivered?: string }): void =>
    reports.captureMessage({ ruleUid: uid, url: socketUrl(url), t: Date.now(), direction, op, ...sides });

  if (operation === 'inject') {
    // A tick later: what the rule adds lands after the message that caused it.
    const injectSoon = (): void => {
      setTimeout(() => {
        fire();
        if (direction === 'receive') {
          report('injected', { delivered: payload });
          deliver(ws, 'message', { data: payload, origin: new URL(socketUrl(url)).origin });
        } else if (ws.readyState === WebSocket.OPEN) {
          report('injected', { delivered: payload });
          ws.send(payload);
        }
      }, 0);
    };
    if (rule.injectTrigger === 'open') ws.addEventListener('open', injectSoon);
    else {
      ws.addEventListener('message', (event) => {
        if (!isMadeHere(event) && actsOn(event.data)) injectSoon();
      });
    }
    return;
  }

  if (direction === 'send') {
    const send = ws.send.bind(ws);
    ws.send = (data) => {
      if (!actsOn(data)) {
        send(data);
        return;
      }
      fire();
      if (operation === 'drop') {
        report('dropped', textOnly(data));
        return;
      }
      report('replaced', { ...textOnly(data), delivered: payload });
      send(payload);
    };
    return;
  }

  ws.addEventListener('message', (event) => {
    if (isMadeHere(event) || !actsOn(event.data)) return;
    fire();
    event.stopImmediatePropagation();
    if (operation === 'drop') {
      report('dropped', textOnly(event.data));
      return;
    }
    report('replaced', { ...textOnly(event.data), delivered: payload });
    deliver(ws, 'message', { data: payload, origin: event.origin });
  });
}

export interface StreamRules {
  replace(list: PageRuleList): void;
  any(): boolean;
  patch(): void;
}

export function createSocketRules(tools: PageTools): StreamRules {
  let standing: readonly { rule: WsPageRule; takes: RequestTest }[] = [];
  return {
    replace(list) {
      standing = list.rules
        .filter((rule): rule is WsPageRule => rule.kind === 'ws')
        .map((rule) => ({ rule, takes: compileGate(rule.gate) }));
    },
    any: () => standing.length > 0,
    patch() {
      window.WebSocket = watchConstructor(window.WebSocket, (ws, url) => {
        if (standing.length === 0) return;
        const absolute = socketUrl(url);
        for (const { rule, takes } of standing) if (takes(absolute, 'GET')) attach(rule, ws, url, tools);
      });
    },
  };
}
