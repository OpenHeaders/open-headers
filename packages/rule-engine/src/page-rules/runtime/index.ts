/**
 * The page's side of the rules: ONE script, put into a page once. It stands in
 * front of `fetch`, XHR, `WebSocket` and `EventSource` and looks up, at each
 * call, the rules that stand at that moment. A rule edit replaces the list and
 * nothing else, so a reference the page kept stays right and what the page put
 * around `fetch` itself is left alone.
 *
 * Nothing is put in front of what no rule has asked about: a page with rules on
 * requests alone keeps the browser's own `WebSocket`.
 *
 * It runs in every page a rule may act in. What it costs there is the point:
 * nothing at all while the page loads but the list, and one address against the
 * rules' conditions per request.
 */

import { PAGE_RULES_FORMAT, PAGE_RULES_SLOT, type PageRulesHandle, type WaitingPageRules } from '../types';
import { createStreamRules } from './patch-event-source';
import { patchFetch } from './patch-fetch';
import { createSocketRules } from './patch-web-socket';
import { patchXhr } from './patch-xhr';
import { createReports } from './reports';
import { createRequestRules } from './request-rules';
import { createPageScripts } from './scripts';

type Slot = Partial<PageRulesHandle> & Partial<WaitingPageRules>;

/** Runs `act` the first time it is asked to. */
function once(act: () => void): () => void {
  let done = false;
  return () => {
    if (done) return;
    done = true;
    act();
  };
}

export function startPageRules(): void {
  const page = window as unknown as Record<string, Slot | undefined>;
  const before = page[PAGE_RULES_SLOT];
  if (before?.format === PAGE_RULES_FORMAT) return;

  const tools = { reports: createReports(), scripts: createPageScripts() };
  const requests = createRequestRules(tools);
  const sockets = createSocketRules(tools);
  const streams = createStreamRules(tools);
  const patchRequests = once(() => {
    patchFetch(requests);
    patchXhr(requests);
  });
  const patchSockets = once(sockets.patch);
  const patchStreams = once(streams.patch);

  const handle: PageRulesHandle = {
    format: PAGE_RULES_FORMAT,
    setRules(list) {
      // A list in another shape is for another version's script, on its way.
      const own = list.format === PAGE_RULES_FORMAT ? list : { ...list, rules: [], blocks: [] };
      tools.reports.setDebugged(own.debugged);
      requests.replace(own);
      sockets.replace(own);
      streams.replace(own);
      if (requests.any()) patchRequests();
      if (sockets.any()) patchSockets();
      if (streams.any()) patchStreams();
    },
    learn: tools.scripts.learn,
  };
  Object.defineProperty(window, PAGE_RULES_SLOT, { value: handle, configurable: true });
  if (before?.waiting) handle.setRules(before.waiting);
}
