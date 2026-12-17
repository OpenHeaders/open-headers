/**
 * The page's side of the rules: ONE script, put into a page once, before the
 * page's own code where the browser does it. Its parts stand in front of `fetch`
 * and XHR, of `WebSocket` and of `EventSource`, and look up, at each call, the
 * rules that stand at that moment. A rule edit replaces the list and nothing
 * else, so a reference the page kept stays right and what the page put around
 * `fetch` itself is left alone.
 *
 * This file keeps the list. Nothing is put in front of what no rule has asked
 * about: a page with rules on requests alone keeps the browser's own
 * `WebSocket`. Only until the first list is there, a part that is in the page
 * stands in front all the same and holds what is asked of it ({@link ./hold}).
 *
 * A list is the same for every page. What of it is for this one, by the hosts a
 * rule names, is told apart here, as is each request's party.
 *
 * It runs in every page a rule may act in. What it costs there is the point:
 * nothing at all while the page loads but the list, and one address against the
 * rules' conditions per request.
 */

import { listForHost } from '../copy';
import {
  PAGE_RULES_FORMAT,
  PAGE_RULES_SLOT,
  type PagePart,
  type PageRuleList,
  type PageRulesHandle,
  type WaitingPageRules,
} from '../types';
import { createHold } from './hold';
import type { JoinPageRules, RulePart } from './part';
import { createRelay } from './relay';
import { createReports } from './reports';
import { readThisPage } from './request-test';
import { createPageScripts } from './scripts';

export { HOLD_LIMIT_MS } from './hold';

type Slot = Partial<PageRulesHandle> & Partial<WaitingPageRules>;

export function startPageRules(): void {
  const page = window as unknown as Record<string, Slot | undefined>;
  const before = page[PAGE_RULES_SLOT];
  if (before?.format === PAGE_RULES_FORMAT) return;

  const hold = createHold();
  const relay = createRelay();
  const { host, testOf } = readThisPage();
  const tools = { reports: createReports(relay), scripts: createPageScripts(), hold, testOf };
  const parts = new Map<PagePart, RulePart>();
  let standing: PageRuleList | undefined;

  const give = (part: RulePart, list: PageRuleList): void => {
    part.replace(list);
    if (part.any()) part.patch();
  };

  const stand = (list: PageRuleList): void => {
    // One in another shape is for another version's script, on its way: of it, nothing.
    const own = listForHost(list, host);
    standing = own;
    tools.reports.setDebugged(own.debugged);
    for (const part of parts.values()) give(part, own);
    hold.narrow(own.awaited.map(({ part, gate }) => ({ part, takes: testOf(gate) })));
  };

  /** The background has handed the page a list itself: what comes by the relay
   *  was said before it, and is no news. */
  let isGiven = false;

  const handle: PageRulesHandle & { join: JoinPageRules } = {
    format: PAGE_RULES_FORMAT,
    setRules(list) {
      isGiven = true;
      stand(list);
    },
    learn: tools.scripts.learn,
    has: (name) => parts.has(name),
    isHeard: relay.isThere,
    join(name, make) {
      if (parts.has(name)) return;
      const part = make(tools);
      parts.set(name, part);
      if (standing) give(part, standing);
      else part.patch();
    },
  };
  Object.defineProperty(window, PAGE_RULES_SLOT, { value: handle, configurable: true });

  if (before?.waiting) handle.setRules(before.waiting);
  relay.meet(
    () => !isGiven,
    (list) => {
      if (!isGiven) stand(list);
    },
  );
}
