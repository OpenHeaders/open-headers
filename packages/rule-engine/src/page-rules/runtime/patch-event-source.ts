/**
 * The page's `EventSource`, looking up the standing rules when one is opened; a
 * stream keeps the rules it was opened under. As with a socket, the rule's
 * listener for its event type is added before the page has the stream.
 */

import type { SsePageRule } from '../types';
import { absoluteUrl, compileGate, type RequestTest } from './gates';
import { compileMessageTest, deliver, isMadeHere, textOnly, watchConstructor } from './messages';
import type { StreamRules } from './patch-web-socket';
import type { PageTools } from './request-actions';

function attach(rule: SsePageRule, stream: EventSource, url: string, { reports }: PageTools): void {
  const { uid, operation, eventName, payload } = rule;
  const actsOn = compileMessageTest(rule.filter);
  const fire = (): void => reports.fire(uid, url, 'sse');
  const report = (op: 'replaced' | 'dropped' | 'injected', sides: { original?: string; delivered?: string }): void =>
    reports.captureMessage({
      ruleUid: uid,
      url: absoluteUrl(url),
      t: Date.now(),
      direction: 'receive',
      op,
      eventName,
      ...sides,
    });

  if (operation === 'inject') {
    // A tick later: what the rule adds lands after the event that caused it.
    const injectSoon = (): void => {
      setTimeout(() => {
        fire();
        report('injected', { delivered: payload });
        deliver(stream, eventName, { data: payload, origin: new URL(absoluteUrl(url)).origin, lastEventId: '' });
      }, 0);
    };
    if (rule.injectTrigger === 'open') stream.addEventListener('open', injectSoon);
    else {
      stream.addEventListener(eventName, (event: MessageEvent) => {
        if (!isMadeHere(event) && actsOn(event.data)) injectSoon();
      });
    }
    return;
  }

  stream.addEventListener(eventName, (event: MessageEvent) => {
    if (isMadeHere(event) || !actsOn(event.data)) return;
    fire();
    event.stopImmediatePropagation();
    if (operation === 'drop') {
      report('dropped', textOnly(event.data));
      return;
    }
    report('replaced', { ...textOnly(event.data), delivered: payload });
    deliver(stream, eventName, { data: payload, origin: event.origin, lastEventId: event.lastEventId });
  });
}

export function createStreamRules(tools: PageTools): StreamRules {
  let standing: readonly { rule: SsePageRule; takes: RequestTest }[] = [];
  return {
    replace(list) {
      standing = list.rules
        .filter((rule): rule is SsePageRule => rule.kind === 'sse')
        .map((rule) => ({ rule, takes: compileGate(rule.gate) }));
    },
    any: () => standing.length > 0,
    patch() {
      window.EventSource = watchConstructor(window.EventSource, (stream, url) => {
        if (standing.length === 0) return;
        const absolute = absoluteUrl(url);
        for (const { rule, takes } of standing) if (takes(absolute, 'GET')) attach(rule, stream, url, tools);
      });
    },
  };
}
