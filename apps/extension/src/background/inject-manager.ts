/**
 * Inject Manager — applies rules that require chrome.scripting API.
 *
 * Handles the rule types that can't use declarativeNetRequest:
 *   - inject: user-authored JS/CSS injection
 *   - delay, request-body, response, header (merge), ws, sse: the rules that
 *     act inside a page, on what the page itself sends and receives
 *     (`@openheaders/rule-engine/page-rules`)
 *
 * The second kind is ONE script per page and one list of rules as data, with a
 * relay beside it that hears what the rules did. While such a rule stands the
 * browser itself puts both into a page before the page's own code, and the
 * script starts from a copy of the rules on disk (`page-rules-keeper`). A page that opens is given here what the copy does not
 * have — or script and list, where the browser could not — and a rule edit
 * gives the open pages another list. A page no rule may act in is given nothing.
 *
 * Debug mode: on a tab in the debugger the network layer has the rules it can
 * realize there, and the page's list leaves them out, so a rule acts once. A
 * script the debugger runs before the page's own code brings the page's script
 * and the rules no page condition holds back; the list given here on commit is
 * the whole one and stands in for it.
 */

declare const browser: typeof chrome | undefined;

import type { InjectRule, Rule } from '@openheaders/core/types';
import {
  actsAtNetworkLayer,
  doesUrlMatchRule,
  isResponseGatedRule,
  type PageRequestGate,
} from '@openheaders/core/utils';
import {
  canExecuteCspExempt,
  injectCSS,
  injectCSSUrl,
  injectScript,
  injectScriptCspExempt,
  injectScriptUrl,
  installPageRules,
  updatePageRules,
} from '@openheaders/rule-engine/inject';
import {
  actsOnHost,
  compileBlockGates,
  compilePageRuleList,
  compilePageRulesCopy,
  extractHeaderMerges,
  type PageRuleList,
  type RuleOnPages,
} from '@openheaders/rule-engine/page-rules';
import { logger } from '@utils/logger';
import { keepPageRules, startedFromCopy } from './page-rules-keeper';
import { PAGE_RULES_FILES } from './page-rules-script';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

/**
 * A rule that acts inside a page (response, request-body, delay, header merge,
 * ws, sse). Its request conditions are judged in the page, per request; only
 * the initiator-domain rows legitimately gate WHICH pages have it — for
 * fetch/XHR/WebSocket/EventSource issued by a page, the initiator IS the page
 * origin.
 */
interface PageRuleEntry extends RuleOnPages {
  /** Its values may not be written to disk, or only the page it is for can judge
   *  it: a page has it from the worker alone. */
  waitsForWorker: boolean;
}

let activeInjectRules: InjectRule[] = [];
let activePageRules: PageRuleEntry[] = [];
// Gates of the live block rules: a page's rules stand down on requests a block
// rule owns, as the browser's own priority ladder has it.
let activeBlocks: PageRequestGate[] = [];
/** A block rule carries a secret manager's value: no copy on disk has its gate. */
let isABlockSecret = false;

// Signature of the rules that act inside pages (NOT inject, which is
// navigation-only). When it changes after the first load, the open tabs are
// given the new list, so rule edits and deletes apply without a page reload.
// `null` until the first `updateScriptableRules`: then what the pages started
// from decides (see `refreshPagesFromBefore`).
let lastPageRulesSignature: string | null = null;

/**
 * Whether CDP `Fetch` is the live owner of a tab's realizable debug-tier
 * rules. Injected by the lifecycle pipeline as
 * `(tabId) => router.ownerOf(tabId) === 'cdp'`; defaults to "never" for a host
 * without CDP (or before the pipeline wires it).
 *
 * When it returns true for a tab, that tab's `response`/`request-body` rules
 * that CDP can judge and realize (`actsAtNetworkLayer`) are realized by
 * CDP EXCLUSIVELY: the page is not given them, so the request reaches the
 * network where CDP fulfils / rewrites it — which makes the modification
 * visible in the Network panel — and the rule fires exactly once, never on both
 * planes. The decision is derived from tier + ownership; nothing is stored on
 * the rule.
 */
let cdpOwnsRealizableRules: (tabId: number) => boolean = () => false;

/** Wire the CDP-ownership query (see {@link cdpOwnsRealizableRules}). */
export function setCdpControlQuery(query: (tabId: number) => boolean): void {
  cdpOwnsRealizableRules = query;
}

/** Whether the tab is in the debugger, which has {@link actsAtNetworkLayer} rules there. */
export function isInDebugger(tabId: number): boolean {
  return cdpOwnsRealizableRules(tabId);
}

/** Pair a rule with the pages it may act in (see PageRuleEntry). */
function pageRuleEntry(rule: Rule, isSecret: boolean): PageRuleEntry {
  const hostsOf = (type: 'initiator-domains' | 'exclude-initiator-domains'): string[] | undefined => {
    const hosts = rule.conditions.flatMap((c) =>
      c.type === type ? c.values.map((v) => v.trim()).filter(Boolean) : [],
    );
    return hosts.length > 0 ? hosts : undefined;
  };
  return {
    rule,
    initiators: hostsOf('initiator-domains'),
    excludedInitiators: hostsOf('exclude-initiator-domains'),
    waitsForWorker: isSecret || rule.conditions.some((c) => c.type === 'domain-type' && c.values.length > 0),
  };
}

/** A rule that asks something of the reply but acts before there is one can
 *  never prove itself, in the page or at the network layer: it is not active. */
function asksReplyTooLate(rule: Rule): boolean {
  return isResponseGatedRule(rule) && !(rule.type === 'response' && rule.action.responseSource === 'network');
}

// ── Public API ───────────────────────────────────────────────────

/**
 * Update the set of active scriptable rules. Called by dnr-manager whenever
 * rules change. Accepts every rule with any in-page side effect (inject,
 * delay, body, response, header, ws, sse); a header rule counts only by its
 * merges, so dnr-manager doesn't have to know about them.
 *
 * `blockRules` carries the LIVE block rules alongside — compiled into the
 * gates a page consults so a request a block owns is never delayed / rewritten
 * / mocked first. `secretUids` names the rules that carry a secret manager's
 * value: those are never written to disk.
 *
 * Returns the uids that act somewhere in a page — a header rule without merge
 * operations does not. dnr-manager folds the set into its effective-fire-uid
 * snapshot.
 */
export function updateScriptableRules(
  rules: Rule[],
  blockRules: readonly Rule[] = [],
  secretUids: ReadonlySet<string> = new Set(),
): ReadonlySet<string> {
  const injectRules: InjectRule[] = [];
  const pageRules: PageRuleEntry[] = [];
  for (const rule of rules) {
    if (rule.type === 'inject') injectRules.push(rule);
    else if (actsInPage(rule)) pageRules.push(pageRuleEntry(rule, secretUids.has(rule.uid)));
  }
  activeInjectRules = injectRules;
  activePageRules = pageRules;
  activeBlocks = compileBlockGates(blockRules);
  isABlockSecret = blockRules.some((rule) => secretUids.has(rule.uid));
  const names = [...injectRules, ...pageRules.map((e) => e.rule)].map((r) => `${r.type}:${r.name}`);
  if (names.length > 0) {
    logger.info('InjectManager', `Updated scriptable rules: ${names.length} active (${names.join(', ')})`);
  } else {
    logger.debug('InjectManager', 'Updated scriptable rules: 0 active');
  }

  const signature = pageRulesSignature(activePageRules, activeBlocks);
  if (signature !== lastPageRulesSignature) {
    const isFirst = lastPageRulesSignature === null;
    lastPageRulesSignature = signature;
    const onDisk = compilePageRulesCopy(
      pageRules.filter((entry) => !entry.waitsForWorker).map(({ waitsForWorker: _, ...entry }) => entry),
      compileBlockGates(blockRules.filter((rule) => !secretUids.has(rule.uid))),
    );
    const kept = keepPageRules(onDisk, pageRules);
    if (!isFirst) void pushPageRules();
    else void refreshPagesFromBefore(kept);
  }

  return new Set([...injectRules, ...pageRules.map((e) => e.rule)].map((rule) => rule.uid));
}

/**
 * The worker's first rules of its life. The pages open by then started from the
 * copy, also those the browser opened with; they are given a list only where the
 * copy was another, or could not have all of it.
 */
async function refreshPagesFromBefore(kept: Promise<boolean>): Promise<void> {
  const haveThem = await kept;
  if (!haveThem || activePageRules.some(lacksInCopy)) await pushPageRules();
}

/** Whether a page that started from the copy is still without something of the rule's. */
function lacksInCopy(entry: PageRuleEntry): boolean {
  return entry.waitsForWorker || isABlockSecret;
}

function actsInPage(rule: Rule): boolean {
  switch (rule.type) {
    case 'delay':
    case 'request-body':
    case 'response':
    case 'ws':
    case 'sse':
      return !asksReplyTooLate(rule);
    case 'header':
      return extractHeaderMerges(rule) !== null;
    default:
      return false;
  }
}

/**
 * Content-shaped fingerprint of the rules that act inside pages. Two rebuilds
 * with identical content produce the same string, so a DNR-only change (or a
 * no-op rebuild) never reaches a page.
 */
function pageRulesSignature(entries: readonly PageRuleEntry[], blocks: readonly PageRequestGate[]): string {
  return JSON.stringify({
    w: entries.map(({ rule, waitsForWorker }) => ({
      u: rule.uid,
      // The same value may have moved into a secret manager: off the disk with it.
      d: waitsForWorker,
      c: rule.conditions,
      // A header rule's other operations are pure DNR.
      a: rule.type === 'header' ? extractHeaderMerges(rule) : rule.action,
    })),
    t: blocks,
    s: isABlockSecret,
  });
}

/**
 * Set up the navigation listener that triggers injection.
 * Call once during extension initialization.
 */
export function setupInjectListener(): void {
  if (!browserAPI.webNavigation?.onCommitted) {
    logger.info('InjectManager', 'webNavigation API not available — inject rules disabled');
    return;
  }

  browserAPI.webNavigation.onCommitted.addListener(
    (details: chrome.webNavigation.WebNavigationTransitionCallbackDetails) => {
      // Main frame only
      if (details.frameId !== 0) return;
      // A page brought back from the back/forward cache comes with the list it
      // left with: it is given the current one, even where that is empty.
      const mayHaveList = details.transitionQualifiers?.includes('forward_back') ?? false;
      if (activeInjectRules.length === 0 && activePageRules.length === 0 && !mayHaveList) return;

      void injectForUrl(details.tabId, details.url, {
        mayHaveList,
        hasCopy: !mayHaveList && startedFromCopy(details.timeStamp),
      });
    },
  );

  logger.info('InjectManager', 'Navigation listener registered');
}

// ── Helpers ──────────────────────────────────────────────────────

/**
 * Whether a rule may act in a page. A rule's URL conditions target REQUEST /
 * connection urls and are judged in the page — they say nothing about which
 * pages can originate a matching request. The only page-level conditions judged
 * here are the initiator-domain rows: a page's
 * fetch/XHR/WebSocket/EventSource requests carry its origin as initiator, so
 * gating on the page host mirrors Chrome's initiatorDomains semantics exactly.
 */
function mayActInPage(entry: PageRuleEntry, pageUrl: string): boolean {
  let host = '';
  try {
    host = new URL(pageUrl).hostname;
  } catch {
    // No page of the web: no named one either.
  }
  return actsOnHost(entry, host);
}

/**
 * Everything a tab's page at `url` acts on, whatever it had before. On a tab in
 * the debugger it leaves out what the network layer has: the rules CDP `Fetch`
 * realizes there, where it can evaluate their conditions. One gated on the
 * initiator or the document's party it cannot, so that one stays with the page
 * rather than act nowhere.
 */
function listForPage(tabId: number, url: string): PageRuleList {
  const debugged = isInDebugger(tabId);
  const rules = activePageRules
    .filter((entry) => mayActInPage(entry, url))
    .map((entry) => entry.rule)
    .filter((rule) => !(debugged && actsAtNetworkLayer(rule)));
  return compilePageRuleList(rules, { pageUrl: url, blocks: activeBlocks, debugged });
}

/** Test-only handle for the list a page is given. */
export const __testListForPage = listForPage;

// ── Injection logic ──────────────────────────────────────────────

/**
 * Log an injection failure, swallowing the benign "tab closed / not yet
 * accessible" races that fire when a navigation outruns the inject.
 */
function logInjectFailure(what: string, tabId: number, error: unknown): void {
  const msg = (error as Error).message;
  if (!msg?.includes('Cannot access') && !msg?.includes('No tab')) {
    logger.info('InjectManager', `Failed to inject ${what} into tab ${tabId}: ${msg}`);
  }
}

interface OpenedPage {
  /** It can come with the script and a list already. */
  mayHaveList?: boolean;
  /** It started from the rules that stand now, as far as the copy has them. */
  hasCopy?: boolean;
}

/** A page that has just been opened. */
async function injectForUrl(
  tabId: number,
  url: string,
  { mayHaveList = false, hasCopy = false }: OpenedPage = {},
): Promise<void> {
  const list = listForPage(tabId, url);
  const isWaiting = activePageRules.some((entry) => lacksInCopy(entry) && mayActInPage(entry, url));
  let givingRules: Promise<void> | undefined;
  if (hasCopy && !list.debugged) {
    if (isWaiting) givingRules = updatePageRules(tabId, list, PAGE_RULES_FILES);
  }
  // In the debugger the script is there before the page's own code.
  else if (list.rules.length > 0 && !list.debugged) givingRules = installPageRules(tabId, list, PAGE_RULES_FILES);
  else if (list.debugged || mayHaveList) givingRules = updatePageRules(tabId, list, PAGE_RULES_FILES);
  givingRules = givingRules?.catch((error: unknown) => logInjectFailure('the page’s rules', tabId, error));

  // Inject rules target the PAGE itself (page-url match, one-shot DOM
  // injection). Navigation-only: re-running them would double-inject, so
  // they are deliberately excluded from the live-update push.
  for (const rule of activeInjectRules) {
    if (!doesUrlMatchRule(url, rule)) continue;

    try {
      if (rule.action.source === 'url' && rule.action.sourceUrl) {
        if (rule.action.injectType === 'css') {
          await injectCSSUrl(tabId, rule.action.sourceUrl);
        } else {
          await injectScriptUrl(tabId, rule.action.sourceUrl);
        }
      } else if (rule.action.injectType === 'css') {
        // insertCSS is a privileged extension API, not a <style> tag —
        // already CSP-exempt, so bypassCSP needs nothing extra for CSS.
        await injectCSS(tabId, rule);
      } else if (rule.action.bypassCSP && canExecuteCspExempt()) {
        // bypassCSP JS: run via chrome.userScripts so a strict page CSP
        // (header OR <meta>) can't block it. Falls through to the
        // <script>-tag path when the API is unavailable — the rule's DNR
        // header-strip still clears header CSP there; only meta CSP is
        // then out of reach.
        await injectScriptCspExempt(tabId, rule.action.code, rule.action.position);
      } else {
        await injectScript(tabId, rule.action.code, rule.action.position);
      }
    } catch (error) {
      logInjectFailure(`"${rule.name}"`, tabId, error);
    }
  }

  await givingRules;
}

/** Give every open tab the rules that stand now. No tab waits for another: one
 *  the browser has frozen answers only when it is shown again. */
async function pushPageRules(): Promise<void> {
  let tabs: chrome.tabs.Tab[];
  try {
    tabs = await browserAPI.tabs.query({});
  } catch {
    return;
  }
  if (!Array.isArray(tabs)) return;
  await Promise.all(tabs.map(({ id }) => (typeof id === 'number' ? refreshPageRulesForTab(id) : undefined)));
}

/**
 * Give one tab's page the rules that stand now — after an edit, and when the
 * tab enters or leaves the debugger, where what the network layer has and how
 * the page reports both change. Its address is read here, at its turn. A
 * closed or inaccessible tab is a benign no-op.
 */
export async function refreshPageRulesForTab(tabId: number): Promise<void> {
  let tab: chrome.tabs.Tab | undefined;
  try {
    tab = await browserAPI.tabs.get(tabId);
  } catch {
    return;
  }
  if (!tab?.url || !/^https?:/.test(tab.url)) return;
  try {
    await updatePageRules(tabId, listForPage(tabId, tab.url), PAGE_RULES_FILES);
  } catch (error) {
    logInjectFailure('the page’s rules', tabId, error);
  }
}

/** Test-only handles for the ways a page is given its rules. */
export const __testInjectForUrl = injectForUrl;
export const __testPushPageRules = pushPageRules;
