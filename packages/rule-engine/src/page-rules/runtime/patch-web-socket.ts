/**
 * The page's `WebSocket`, looking up the standing rules when one is opened. A
 * socket keeps the rules it was opened under.
 *
 * What the server sends is met by a listener ahead of every listener of the
 * page's ({@link ./stand-ahead}). Each action also reports the side of it the
 * network never saw.
 *
 * While the rules are awaited the page is not told that its socket is open, so
 * it has nothing to send yet: what it sends on being told meets the rules.
 */

import type { WsPageRule } from '../types';
import { absoluteUrl } from './gates';
import { compileMessageTest, deliver, isMadeHere, textOnly, watchConstructor } from './messages';
import { once, type RulePart } from './part';
import type { PageTools } from './request-actions';
import type { RequestTest } from './request-test';
import { type ListenAhead, standAhead } from './stand-ahead';

/** A relative endpoint resolves to the page's http(s) scheme; the wire, and a
 *  rule's conditions, are ws(s). */
function socketUrl(url: string): string {
  return absoluteUrl(url).replace(/^http/, 'ws');
}

const SAID = ['open', 'message', 'error', 'close'];

function attach(rule: WsPageRule, ws: WebSocket, url: string, listen: ListenAhead, { reports }: PageTools): void {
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
    if (rule.injectTrigger === 'open') listen('open', injectSoon);
    else {
      listen('message', (event) => {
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

  listen('message', (event) => {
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

export function createSocketRules(tools: PageTools): RulePart {
  let standing: readonly { rule: WsPageRule; takes: RequestTest }[] = [];
  return {
    replace(list) {
      standing = list.rules
        .filter((rule): rule is WsPageRule => rule.kind === 'ws')
        .map((rule) => ({ rule, takes: tools.testOf(rule.gate) }));
    },
    any: () => standing.length > 0,
    patch: once(() => {
      window.WebSocket = watchConstructor(window.WebSocket, (ws, url) => {
        if (standing.length === 0 && !tools.hold.isOn()) return;
        const absolute = socketUrl(url);
        const wait = tools.hold.waitFor('sockets', absolute, 'GET');
        standAhead(ws, SAID, wait, (listen) => {
          for (const { rule, takes } of standing) if (takes(absolute, 'GET')) attach(rule, ws, url, listen, tools);
        });
      });
    }),
  };
}
