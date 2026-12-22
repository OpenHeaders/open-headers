/**
 * On a tab not under the debugger, an answer a site's service worker makes
 * itself leaves a rule nothing to act on and the extension no copy to clear.
 * It can only be said, with the one act left: the page loaded once without
 * its worker.
 *
 * A page's own list reads the same for an answer its worker made and for one
 * the worker asked the network for, where a rule did run. They part in what
 * the worker asked meanwhile: nothing, for the one it made. Where that is not
 * known, nothing is said.
 *
 * One responsibility: which addresses of a tab's page a worker made the
 * answer to, and what the tab's line says of it.
 */

import type { Rule, SiteWorkerState } from '@openheaders/core/types';
import { matchRuleUrl } from '@openheaders/core/utils';
import { normalizeUrlForTracking } from '../url-utils';
import { isCarriedOutAtTheNetwork } from './network-only-rules';
import { askedBySiteBetween, listenForSiteWorkerRequests } from './site-worker-requests';
import { tellSiteWorkerStateChanged } from './site-worker-told';

export interface SiteWorkerAnswersDeps {
  /** The rules in force, as the browser has them. */
  liveRules: () => Rule[];
  /** A tab under the debugger goes past its worker instead. */
  isUnderDebugger: (tabId: number) => boolean;
}

/**
 * An answer a page's list says its worker handed back with not a byte over the
 * wire and not from a kept copy, to no request of the tab's own.
 */
export interface WorkerAnswer {
  url: string;
  /** The page's own origin, which is its worker's. */
  site: string;
  /** When it was asked for and when it was there, on the wall clock. */
  from: number;
  to: number;
}

/**
 * A request this near an answer counts as inside it. The page tells the time by
 * its own clock and the browser by the wall clock: they are read a moment
 * apart, and drift apart by a little more for each millisecond since.
 */
export const SLACK_MS = 2;
export const SLACK_PER_MS_SINCE = 0.0005;

/** Enough to say which; a page can ask for thousands. */
const MAX_ADDRESSES = 50;

let deps: SiteWorkerAnswersDeps | null = null;
/**
 * When the rules last came into force. An answer from before it was given
 * under other rules: a request of the tab's own for it may have gone unnoted.
 */
let rulesInForceSince = Number.POSITIVE_INFINITY;
/** By tab: each address whose answer the worker made, with when that answer was asked for. */
const madeByTab = new Map<number, Map<string, number>>();

export function startSiteWorkerAnswers(given: SiteWorkerAnswersDeps): void {
  deps = given;
}

function networkRules(): Rule[] {
  return deps?.liveRules().filter(isCarriedOutAtTheNetwork) ?? [];
}

function isHeldBack(url: string, rules: readonly Rule[]): boolean {
  const normalized = normalizeUrlForTracking(url);
  return rules.some((rule) => matchRuleUrl(normalized, rule) !== null);
}

function slackFor(from: number): number {
  return SLACK_MS + Math.max(0, Date.now() - from) * SLACK_PER_MS_SINCE;
}

/** Whether the site asked the network for nothing while the answer was made; not known is no. */
function wasMadeByWorker({ site, from, to }: WorkerAnswer): boolean {
  const slack = slackFor(from);
  return askedBySiteBetween(site, from - slack, to + slack) === 'nothing';
}

function keep(tabId: number, made: Map<string, number>): void {
  const before = madeByTab.get(tabId);
  const isSame = made.size === (before?.size ?? 0) && [...made.keys()].every((url) => before?.has(url));
  if (made.size === 0) madeByTab.delete(tabId);
  else madeByTab.set(tabId, made);
  if (!isSame) tellSiteWorkerStateChanged(tabId);
}

/**
 * What the tab's page lists now. An answer is the worker's own making where a
 * rule the network carries out matches its address, it was given under the
 * rules now in force, and the site asked the network for nothing while it was
 * made. One judged so before stays so while the page lists it: what the worker
 * asked then is not kept for good.
 */
export function noteWorkerAnswers(tabId: number, answers: readonly WorkerAnswer[]): void {
  if (!deps) return;
  const made = new Map<string, number>();
  if (answers.length > 0 && !deps.isUnderDebugger(tabId)) {
    const rules = networkRules();
    const before = madeByTab.get(tabId);
    for (const answer of answers) {
      if (!isHeldBack(answer.url, rules)) continue;
      // The same answer is told a hair apart at each look: its time is how long ago it was.
      const judged = before?.get(answer.url);
      const isJudged = judged !== undefined && Math.abs(judged - answer.from) <= slackFor(judged);
      if (isJudged) made.set(answer.url, judged);
      else if (answer.from > rulesInForceSince && wasMadeByWorker(answer)) made.set(answer.url, answer.from);
    }
  }
  keep(tabId, made);
}

/**
 * The browser has the rules: an answer given from now on is given under them.
 * A worker's requests are listened for only while one of the rules could be
 * held back by a worker, and an address no rule matches any more is no longer
 * said.
 */
export function judgeWorkerAnswersForRulesInForce(): void {
  if (!deps) return;
  rulesInForceSince = Date.now();
  const rules = networkRules();
  listenForSiteWorkerRequests(rules.length > 0);
  for (const [tabId, made] of [...madeByTab]) {
    keep(tabId, new Map([...made].filter(([url]) => isHeldBack(url, rules))));
  }
}

export function getSiteWorkerAnswersState(tabId: number): SiteWorkerState {
  const made = madeByTab.get(tabId);
  if (!made || deps?.isUnderDebugger(tabId)) return { handling: 'none', addresses: [] };
  return { handling: 'made', addresses: [...made.keys()].slice(0, MAX_ADDRESSES), count: made.size };
}

/** The addresses whose answer the tab's worker made itself: no rule ran on them. */
export function getMadeSiteWorkerAddresses(tabId: number): readonly string[] {
  const made = madeByTab.get(tabId);
  return made && !deps?.isUnderDebugger(tabId) ? [...made.keys()] : [];
}

/** The tab has another page, or is gone: its worker's answers were the page before's. */
export function forgetSiteWorkerAnswersForTab(tabId: number): void {
  if (madeByTab.delete(tabId)) tellSiteWorkerStateChanged(tabId);
}

/** Test-only. */
export function __resetSiteWorkerAnswersForTests(): void {
  deps = null;
  rulesInForceSince = Number.POSITIVE_INFINITY;
  madeByTab.clear();
}
