/**
 * Inject Manager — applies rules that require chrome.scripting API.
 *
 * Handles the rule types that can't use declarativeNetRequest:
 *   - inject: user-authored JS/CSS injection
 *   - delay, request-body, response, header (merge), ws, sse: the rules that
 *     act inside a page, on what the page itself sends and receives
 *     (`@openheaders/rule-engine/page-rules`)
 *
 * The second kind is ONE script per page and one list of rules as data, the same
 * for every page, with a relay beside it that hears what the rules did. While
 * such a rule stands the browser itself puts both into a page before the page's
 * own code, and the script starts from the rules kept for it
 * (`page-rules-keeper`). Where the browser could not, a page that opens is given
 * script and list here; a rule edit gives the open pages another list. A page no
 * rule may act in is given nothing.
 *
 * Debug mode: on a tab in the debugger the network layer has the rules it can
 * realize there, and the page's list leaves them out, so a rule acts once. A
 * source the debugger runs before the page's own code brings the page's script
 * and that list; the one given here on commit stands in for it.
 */

declare const browser: typeof chrome | undefined;

import type { InjectRule, Rule } from '@openheaders/core/types';
import {
  actsAtNetworkLayer,
  doesResourceTypeMatchRule,
  doesUrlMatchRule,
  isResponseGatedRule,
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
  compileAwaited,
  compilePageBlocks,
  compilePageRuleList,
  extractHeaderMerges,
  listForHost,
  type PageRuleList,
} from '@openheaders/rule-engine/page-rules';
import { logger } from '@utils/logger';
import type { SecretPlace } from './modules/secret-manager/compile-secret-scope';
import { keepPageRules, startedFromKept } from './page-rules-keeper';
import { PAGE_RULES_FILES } from './page-rules-script';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

const NO_RULES = compilePageRuleList([]);

let activeInjectRules: InjectRule[] = [];
/** What the pages act on: on a tab of its own, and on one in the debugger, whose
 *  network layer has the {@link actsAtNetworkLayer} rules. */
let activePageRules = { plain: NO_RULES, debugged: NO_RULES };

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
 * `blockRules` carries the LIVE block rules alongside, so a request a block owns
 * is never delayed / rewritten / mocked first. `secrets` names the rules that
 * carry a secret manager's value, and where: that is never written to disk.
 *
 * Returns the uids that act somewhere in a page — a header rule without merge
 * operations does not. dnr-manager folds the set into its effective-fire-uid
 * snapshot.
 */
export function updateScriptableRules(
  rules: Rule[],
  blockRules: readonly Rule[] = [],
  secrets: ReadonlyMap<string, SecretPlace> = new Map(),
): ReadonlySet<string> {
  const injectRules = rules.filter((rule): rule is InjectRule => rule.type === 'inject');
  const pageRules = rules.filter(actsInPage);
  activeInjectRules = injectRules;
  const names = [...injectRules, ...pageRules].map((r) => `${r.type}:${r.name}`);
  if (names.length > 0) {
    logger.info('InjectManager', `Updated scriptable rules: ${names.length} active (${names.join(', ')})`);
  } else {
    logger.debug('InjectManager', 'Updated scriptable rules: 0 active');
  }

  const blocks = compilePageBlocks(blockRules);
  activePageRules = {
    plain: compilePageRuleList(pageRules, { blocks }),
    debugged: compilePageRuleList(
      pageRules.filter((rule) => !actsAtNetworkLayer(rule)),
      { blocks, debugged: true },
    ),
  };
  const onDisk = listOnDisk(pageRules, blockRules, secrets);

  // Two rebuilds with the same content make the same text, so a DNR-only change
  // (or a no-op rebuild) never reaches a page.
  const signature = JSON.stringify([activePageRules, onDisk]);
  if (signature !== lastPageRulesSignature) {
    const isFirst = lastPageRulesSignature === null;
    lastPageRulesSignature = signature;
    const kept = keepPageRules(onDisk, activePageRules.plain);
    if (!isFirst) void pushPageRules();
    else void refreshPagesFromBefore(kept, onDisk);
  }

  return new Set([...injectRules, ...pageRules].map((rule) => rule.uid));
}

/** The list without a secret manager's value: a rule with one is only announced. */
function listOnDisk(
  pageRules: readonly Rule[],
  blockRules: readonly Rule[],
  secrets: ReadonlyMap<string, SecretPlace>,
): PageRuleList {
  if (pageRules.length === 0) return NO_RULES;
  const isOpen = (rule: Rule): boolean => !secrets.has(rule.uid);
  return compilePageRuleList(pageRules.filter(isOpen), {
    blocks: compilePageBlocks(blockRules.filter(isOpen)),
    awaited: [...pageRules, ...blockRules].flatMap((rule) =>
      isOpen(rule) ? [] : compileAwaited(rule, secrets.get(rule.uid) === 'conditions'),
    ),
  });
}

/**
 * The worker's first rules of its life. The pages open by then started from the
 * list on disk, also those the browser opened with; they are given one only where
 * that was another, or lacked a rule whose value may have changed since.
 */
async function refreshPagesFromBefore(kept: Promise<boolean>, { awaited }: PageRuleList): Promise<void> {
  if (!(await kept) || awaited.length > 0) await pushPageRules();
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
      if (activeInjectRules.length === 0 && activePageRules.plain.rules.length === 0 && !mayHaveList) return;

      void injectForUrl(details.tabId, details.url, {
        mayHaveList,
        hasRules: !mayHaveList && startedFromKept(details.timeStamp),
      });
    },
  );

  logger.info('InjectManager', 'Navigation listener registered');
}

// ── Helpers ──────────────────────────────────────────────────────

/** Everything a tab's page at `url` acts on, whatever it had before. */
function listForPage(tabId: number, url: string): PageRuleList {
  let host = '';
  try {
    host = new URL(url).hostname;
  } catch {
    // No page of the web: no named one either.
  }
  return listForHost(isInDebugger(tabId) ? activePageRules.debugged : activePageRules.plain, host);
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
  /** It started from the rules that stand now; one they lack on disk it asks for itself. */
  hasRules?: boolean;
}

/** A page that has just been opened. */
async function injectForUrl(
  tabId: number,
  url: string,
  { mayHaveList = false, hasRules = false }: OpenedPage = {},
): Promise<void> {
  const list = listForPage(tabId, url);
  let givingRules: Promise<void> | undefined;
  // In the debugger the script is there before the page's own code.
  if (list.debugged || (mayHaveList && list.rules.length === 0)) {
    givingRules = updatePageRules(tabId, list, PAGE_RULES_FILES);
  } else if (list.rules.length > 0 && !hasRules) {
    givingRules = installPageRules(tabId, list, PAGE_RULES_FILES);
  }
  givingRules = givingRules?.catch((error: unknown) => logInjectFailure('the page’s rules', tabId, error));

  // Inject rules target the PAGE itself (page-url match, one-shot DOM
  // injection). Navigation-only: re-running them would double-inject, so
  // they are deliberately excluded from the live-update push.
  for (const rule of activeInjectRules) {
    // The page is what the rule is asked of: one kept to other resource types is not about it.
    if (!doesUrlMatchRule(url, rule) || !doesResourceTypeMatchRule('main_frame', rule)) continue;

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
