/**
 * Inject Manager — applies rules that require chrome.scripting API.
 *
 * Handles the rule types that can't use declarativeNetRequest:
 *   - inject: user-authored JS/CSS injection
 *   - delay: monkey-patches fetch/XHR with setTimeout
 *   - request-body: monkey-patches fetch/XHR to rewrite request bodies
 *   - response: monkey-patches fetch/XHR to synthesize or rewrite responses
 *   - header (merge): monkey-patches fetch/XHR to merge into request/response headers
 *   - ws: wraps the WebSocket constructor to modify/inject/drop frames
 *   - sse: wraps the EventSource constructor to modify/inject/drop events
 *
 * Architecture:
 * - Keeps the current set of scriptable rules in memory
 * - Listens to webNavigation.onCommitted for main frame navigations
 * - For each navigation, checks URL matches and injects appropriate scripts
 * - the interceptor wrappers inject at document_start (before page JS runs)
 * - inject rules respect their configured position
 *
 * CDP delivery precedence (Phase D4a / E1b): when a tab is under CDP control,
 * its Fetch-realizable rules are realized at the network layer (no in-page
 * wrapper) and its residual wrappers ({@link isBootstrapEligible}) are delivered
 * before page scripts via a document-bootstrap script. The `onCommitted` path
 * suppresses both on the FRESH document so a rule is never delivered twice; the
 * current-document refresh paths keep installing them (bootstrap reaches only
 * future documents) so an arming tab never loses its wrappers mid-page.
 *
 * One pass at a time per tab: wrappers install one by one, and a pass that a
 * newer one overtook (Debug mode reaching a page mid-load, a rule edit) stops
 * there — see {@link InstallPass}.
 */

declare const browser: typeof chrome | undefined;

import type { HeaderRule, InjectRule, Rule } from '@openheaders/core/types';
import {
  doesHostMatchDomains,
  doesUrlMatchRule,
  hasUrlScope,
  isBootstrapEligible,
  isCdpEvaluable,
  isFetchRealizableNow,
  isResponseGatedRule,
  type PageRequestGate,
} from '@openheaders/core/utils';
import {
  buildPageInjection,
  buildResetInjection,
  buildSetupInjection,
  compileTerminalGates,
  extractHeaderMerges,
  type Injection,
} from '@openheaders/rule-engine/content-scripts';
import {
  applyInjection,
  canExecuteCspExempt,
  injectCSS,
  injectCSSUrl,
  injectScript,
  injectScriptCspExempt,
  injectScriptUrl,
} from '@openheaders/rule-engine/inject';
import { logger } from '@utils/logger';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

/**
 * A rule whose wrapper stands in a page (response, request-body, delay, header
 * merge, ws, sse). Its request conditions are judged in the page, per request;
 * only the initiator-domain rows legitimately gate WHERE it installs — for
 * fetch/XHR/WebSocket/EventSource issued by a page, the initiator IS the page
 * origin.
 */
interface WrapperEntry {
  rule: Rule;
  initiatorDomains: string[];
  excludedInitiatorDomains: string[];
}

let activeInjectRules: InjectRule[] = [];
/** In install order: response/request-body/delay, then header merges, then
 *  ws/sse. */
let activeWrappers: WrapperEntry[] = [];
// Gates of the live block rules — threaded into every wrapper so it stands down
// on requests a block rule owns (cross-plane arbitration: terminal DNR actions
// beat scriptable actions, mirroring DNR's own priority ladder).
let activeTerminals: PageRequestGate[] = [];

// Signature of the live-pushable interceptor set (response/body/delay/
// header-merge/ws/sse — NOT inject, which is navigation-only). When it
// changes after the first load, already-open tabs are refreshed in place
// (reset + re-inject) so rule edits/deletes apply without a page reload.
// `null` until the first `updateScriptableRules` so boot doesn't trigger
// a mass push — fresh navigations install the current set anyway.
let lastInterceptorSignature: string | null = null;

/**
 * Whether CDP `Fetch` is the live owner of a tab's realizable debug-tier
 * rules. Injected by the lifecycle pipeline as
 * `(tabId) => router.ownerOf(tabId) === 'cdp'`; defaults to "never" so a
 * host without CDP (or before the pipeline wires it) keeps the unchanged
 * injection-only behaviour.
 *
 * When it returns true for a tab, that tab's `response`/`request-body` rules
 * that are realizable now over Fetch (`isFetchRealizableNow`) are realized by
 * CDP EXCLUSIVELY: the page-context interceptor is suppressed for them so the
 * request reaches the network where CDP fulfils / rewrites it — which (unlike
 * the in-page wrapper) makes the modification visible in the Network panel —
 * and so the rule fires exactly once, never on both planes. The decision is
 * derived per-request from tier + ownership; nothing is stored on the rule.
 */
let cdpOwnsRealizableRules: (tabId: number) => boolean = () => false;

/** Wire the CDP-ownership query (see {@link cdpOwnsRealizableRules}). */
export function setCdpControlQuery(query: (tabId: number) => boolean): void {
  cdpOwnsRealizableRules = query;
}

/**
 * Whether the active rule set contains at least one bootstrap-eligible wrapper
 * ({@link isBootstrapEligible}) that actually PRODUCES a bootstrap injection —
 * i.e. a residual, page-independent wrapper that a CDP-owned tab delivers via a
 * document-bootstrap script (`oh-setup` + the wrapper) instead of the
 * `onCommitted` path. When true for an in-scope tab, the bootstrap supplies
 * `oh-setup` and those wrappers on a fresh document, so the `onCommitted` path
 * must NOT install them again (the "never both" law).
 *
 * The producing requirement mirrors `compileBootstrapScripts`' skip: a wrapper
 * that takes no request builds no injection and contributes no bootstrap
 * script, so eligibility alone must not claim the document is covered — a sole
 * no-URL-condition wrapper would otherwise suppress `oh-setup` on the
 * `onCommitted` path while the bootstrap set stayed empty, leaving the fresh
 * document with no dispatcher at all.
 */
function hasBootstrapEligibleWrapper(): boolean {
  return activeWrappers.some((e) => isBootstrapEligible(e.rule) && buildPageInjection(e.rule) !== null);
}

/** Pair a rule with its page-install gate (see WrapperEntry). */
function wrapperEntry(rule: Rule): WrapperEntry {
  const initiatorDomains: string[] = [];
  const excludedInitiatorDomains: string[] = [];
  for (const cond of rule.conditions) {
    if (cond.type !== 'initiator-domains' && cond.type !== 'exclude-initiator-domains') continue;
    const target = cond.type === 'initiator-domains' ? initiatorDomains : excludedInitiatorDomains;
    for (const v of cond.values) {
      const trimmed = v.trim();
      if (trimmed) target.push(trimmed);
    }
  }
  return { rule, initiatorDomains, excludedInitiatorDomains };
}

/** A rule that asks something of the reply but acts before there is one can
 *  never prove itself, in the page or at the network layer: it is not active. */
function asksReplyTooLate(rule: Rule): boolean {
  return isResponseGatedRule(rule) && !(rule.type === 'response' && rule.action.responseSource === 'network');
}

/**
 * The entry of a HeaderRule that merges. Null when the rule has no merges —
 * its set/append/remove ops are pure DNR and carry no wrapper.
 */
function headerMergeEntry(rule: HeaderRule): WrapperEntry | null {
  return extractHeaderMerges(rule) === null ? null : wrapperEntry(rule);
}

/** Test-only handle for the unresolved-template guard. */
export const __testHeaderMergeEntry = headerMergeEntry;

// ── Public API ───────────────────────────────────────────────────

/**
 * Update the set of active scriptable rules. Called by dnr-manager whenever
 * rules change. Accepts every rule with any in-page side effect (inject,
 * delay, body, response, header); header-merge entries are derived from header
 * rules internally so dnr-manager doesn't have to know about them.
 *
 * `terminalRules` carries the LIVE block rules alongside — compiled into the
 * gates the wrappers consult so a request a block owns is never delayed /
 * rewritten / mocked first.
 *
 * Returns the uids that actually received an in-page artifact — a header
 * rule without merge operations installs nothing here. dnr-manager folds
 * the set into its effective-fire-uid snapshot.
 */
export function updateScriptableRules(rules: Rule[], terminalRules: readonly Rule[] = []): ReadonlySet<string> {
  const injectRules: InjectRule[] = [];
  const interceptors: WrapperEntry[] = [];
  const headerMerges: WrapperEntry[] = [];
  const messageRules: WrapperEntry[] = [];
  const installedUids = new Set<string>();
  for (const rule of rules) {
    switch (rule.type) {
      case 'inject':
        injectRules.push(rule);
        installedUids.add(rule.uid);
        break;
      case 'delay':
      case 'request-body':
      case 'response':
        if (asksReplyTooLate(rule)) break;
        interceptors.push(wrapperEntry(rule));
        installedUids.add(rule.uid);
        break;
      case 'header': {
        const merge = headerMergeEntry(rule);
        if (merge) {
          headerMerges.push(merge);
          installedUids.add(rule.uid);
        }
        break;
      }
      case 'ws':
      case 'sse':
        if (asksReplyTooLate(rule)) break;
        messageRules.push(wrapperEntry(rule));
        installedUids.add(rule.uid);
        break;
    }
  }
  activeInjectRules = injectRules;
  activeWrappers = [...interceptors, ...headerMerges, ...messageRules];
  activeTerminals = compileTerminalGates(terminalRules);
  if (injectRules.length > 0 || activeWrappers.length > 0) {
    const summary = [...injectRules, ...interceptors.map((e) => e.rule)].map((r) => `${r.type}:${r.name}`).join(', ');
    logger.info(
      'InjectManager',
      `Updated scriptable rules: ${injectRules.length + interceptors.length} active (${summary}), ${headerMerges.length} header merges, ${messageRules.length} ws/sse`,
    );
  } else {
    logger.debug('InjectManager', 'Updated scriptable rules: 0 active');
  }

  // Live-update already-open tabs when the interceptor set changes. Skip
  // the first call (boot): `null` signature means navigation will install
  // the current set as tabs load, so there's nothing stale to refresh.
  const signature = wrapperSignature(activeWrappers, activeTerminals);
  if (lastInterceptorSignature !== null && signature !== lastInterceptorSignature) {
    void pushInterceptorUpdate();
  }
  lastInterceptorSignature = signature;

  return installedUids;
}

/**
 * Content-shaped fingerprint of the live-pushable wrapper set. Two
 * rebuilds with identical wrapper content produce the same string,
 * so a DNR-only change (or a no-op rebuild) never triggers a push.
 */
function wrapperSignature(wrappers: readonly WrapperEntry[], terminals: readonly PageRequestGate[]): string {
  return JSON.stringify({
    w: wrappers.map(({ rule }) => ({
      u: rule.uid,
      c: rule.conditions,
      // A header rule's other operations are pure DNR — no wrapper carries them.
      a: rule.type === 'header' ? extractHeaderMerges(rule) : rule.action,
    })),
    // The block gates travel inside the wrapper configs, so a block-rule
    // change must refresh open tabs' wrappers too.
    t: terminals,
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
      if (activeInjectRules.length === 0 && activeWrappers.length === 0) return;

      void injectForUrl(details.tabId, details.url);
    },
  );

  logger.info('InjectManager', 'Navigation listener registered');
}

// ── Helpers ──────────────────────────────────────────────────────

/**
 * Install-time gate for the wrappers. A rule's URL conditions target
 * REQUEST / connection urls and are matched in-page by the wrapper —
 * they say nothing about which pages can originate a matching request,
 * so beyond having any at all they never gate installation. The only
 * page-level conditions judged here are the initiator-domain
 * rows: a page's fetch/XHR/WebSocket/EventSource requests carry its
 * origin as initiator, so gating install on the page host mirrors
 * Chrome's initiatorDomains semantics exactly.
 */
function shouldInstallForPage(gate: WrapperEntry, pageUrl: string): boolean {
  if (!hasUrlScope(gate.rule)) return false;
  let host: string | null;
  try {
    host = new URL(pageUrl).hostname;
  } catch {
    host = null;
  }
  if (gate.excludedInitiatorDomains.length > 0 && host !== null) {
    if (doesHostMatchDomains(host, gate.excludedInitiatorDomains)) return false;
  }
  if (gate.initiatorDomains.length > 0) {
    return host !== null && doesHostMatchDomains(host, gate.initiatorDomains);
  }
  return true;
}

/** Test-only handle for the install gate. */
export const __testShouldInstallForPage = shouldInstallForPage;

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

/**
 * One round of installing a tab's wrappers. They go in one at a time, so a
 * second round can start before the first is done — Debug mode takes the tab
 * mid-load, a rule is edited. The newest round owns the tab: an older one
 * installs nothing more, and the newer one's first step waits for the older
 * one's last, so its reset clears everything the older one left. Without that,
 * a page kept wrappers the newer round had ruled out, or the same one twice.
 */
interface InstallPass {
  live: boolean;
  /** The pass's last step; steps of one tab never overlap. */
  lastStep: Promise<void>;
}
const installPasses = new Map<number, InstallPass>();

function beginPass(tabId: number): InstallPass {
  const older = installPasses.get(tabId);
  if (older) older.live = false;
  const pass: InstallPass = { live: true, lastStep: older?.lastStep ?? Promise.resolve() };
  installPasses.set(tabId, pass);
  return pass;
}

function endPass(tabId: number, pass: InstallPass): void {
  if (installPasses.get(tabId) === pass) installPasses.delete(tabId);
}

/** Put one injection into the page, unless a newer pass has taken the tab. */
function installStep(pass: InstallPass, tabId: number, injection: Injection, what: string): Promise<void> {
  pass.lastStep = pass.lastStep.then(async () => {
    if (!pass.live) return;
    try {
      await applyInjection(tabId, injection, what);
    } catch (error) {
      logInjectFailure(what, tabId, error);
    }
  });
  return pass.lastStep;
}

async function injectForUrl(tabId: number, url: string): Promise<void> {
  const pass = beginPass(tabId);
  // CDP delivery precedence (E1b): on an in-scope tab with bootstrap-eligible
  // wrappers, a document-bootstrap script already ran `oh-setup` + those
  // wrappers BEFORE any page script on THIS fresh document. So skip the
  // `onCommitted` setup + those wrappers here, or the rule installs twice.
  // (Reaches only fresh documents — the refresh/push paths still install,
  // since bootstrap never touched the current document; see resetAndReinjectTab.)
  const bootstrapCoversDocument = cdpOwnsRealizableRules(tabId) && hasBootstrapEligibleWrapper();

  // Capture the page's pristine fetch/XHR/WebSocket/EventSource before any
  // interceptor patches them, so a later live-update reset has clean
  // references to restore to. Skipped when the bootstrap already captured them.
  if (!bootstrapCoversDocument) await installStep(pass, tabId, buildSetupInjection(), 'oh-setup');

  // Inject rules target the PAGE itself (page-url match, one-shot DOM
  // injection). Navigation-only: re-running them would double-inject, so
  // they are deliberately excluded from the live-update push, and no newer
  // pass stands in for this one. Never bootstrapped (they are not fetch/socket
  // wrappers) — always installed here.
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

  await installWrappers(pass, tabId, url, bootstrapCoversDocument);
  endPass(tabId, pass);
}

/**
 * Install the live-pushable wrappers. All gate on the initiator-domain rule
 * (`shouldInstallForPage`), not the page url. Used
 * on navigation AND on the live-update push (where the caller resets first so
 * this rebuilds a clean patch chain).
 *
 * `suppressBootstrapEligible` is true ONLY on the fresh-document `onCommitted`
 * path of a CDP-owned tab, where a bootstrap script already delivered the
 * residual wrappers: those rules are skipped here so they install once, not
 * twice. The refresh/push paths pass false — bootstrap reaches only FUTURE
 * documents, so the current document's residual wrappers must still install
 * here (an arming tab never loses its wrappers mid-page).
 */
async function installWrappers(
  pass: InstallPass,
  tabId: number,
  url: string,
  suppressBootstrapEligible: boolean,
): Promise<void> {
  const cdpOwned = cdpOwnsRealizableRules(tabId);
  // True when this tab's CDP delivery (network realization OR bootstrap) already
  // owns the rule for this document — so the `onCommitted` path must not also
  // install its in-page wrapper. `isBootstrapEligible` is the complement of
  // `isFetchRealizableNow`, so the two clauses never overlap. A realizable rule
  // is only network-owned when CDP can actually evaluate its conditions
  // (`isCdpEvaluable`); one gated on initiator/document-party (which the reaction
  // resolvers decline) stays on injection rather than realizing nowhere.
  const ownedByCdp = (rule: Rule): boolean =>
    cdpOwned &&
    ((isFetchRealizableNow(rule) && isCdpEvaluable(rule)) || (suppressBootstrapEligible && isBootstrapEligible(rule)));

  for (const entry of activeWrappers) {
    if (!pass.live) return;
    // Precedence (D4a / E1b): CDP realizes the realizable-now effect at the
    // network layer (visible in the Network panel), and delivers the residual
    // wrapper via the document-bootstrap script. Either way the `onCommitted`
    // wrapper would be a second delivery — suppress it so the rule fires once.
    if (!shouldInstallForPage(entry, url) || ownedByCdp(entry.rule)) continue;
    const injection = buildPageInjection(entry.rule, { url, terminals: activeTerminals });
    if (injection !== null) await installStep(pass, tabId, injection, `"${entry.rule.name}"`);
  }
}

/**
 * Apply an interceptor-set change to already-open tabs without a reload:
 * restore the pristine references (drop every chained OH patch), then
 * re-inject the current interceptor set. Inject rules are excluded — they
 * already ran on load and re-running would double-inject.
 */
async function pushInterceptorUpdate(): Promise<void> {
  let tabs: chrome.tabs.Tab[];
  try {
    tabs = await browserAPI.tabs.query({});
  } catch {
    return;
  }
  if (!Array.isArray(tabs)) return;
  for (const tab of tabs) {
    const tabId = tab.id;
    // Tabs are refreshed one after another: each is read afresh at its turn, so
    // one that navigated meanwhile is not given the page it has left.
    if (typeof tabId === 'number') await refreshInterceptorsForTab(tabId);
  }
}

/** Drop every chained OH patch on a tab, then re-inject its current
 *  (suppression-filtered) interceptor set. The shared body of the live-update
 *  push and the per-tab CDP-scope refresh — both act on the CURRENT document,
 *  which a bootstrap script never reached, so the residual wrappers install
 *  here (suppress=false); only network realization (D4a) is still suppressed.
 *
 *  `oh-setup` re-runs between the reset and the wrappers (PE1): the reset
 *  cleared `__ohOrig`, so the fresh setup re-captures the (just-restored)
 *  pristine references AND re-picks the fire dispatcher. On a tab armed
 *  mid-page this swaps the stale page-visible postMessage dispatcher for the
 *  Runtime-binding one the SW installed at attach — the current document goes
 *  page-invisible without waiting for a navigation. No double-fire: there is
 *  exactly one dispatcher per capture. */
async function resetAndReinjectTab(tabId: number, url: string): Promise<void> {
  const pass = beginPass(tabId);
  await installStep(pass, tabId, buildResetInjection(), 'oh-reset');
  await installStep(pass, tabId, buildSetupInjection(), 'oh-setup');
  await installWrappers(pass, tabId, url, false);
  endPass(tabId, pass);
}

/**
 * Re-derive one tab's interceptor set in place — driven when the tab enters
 * or leaves CDP scope so the {@link cdpOwnsRealizableRules} suppression
 * engages/disengages without a page reload (reset + re-inject the filtered
 * set). Fire-and-forget; a closed/inaccessible tab is a benign no-op.
 */
export async function refreshInterceptorsForTab(tabId: number): Promise<void> {
  let tab: chrome.tabs.Tab | undefined;
  try {
    tab = await browserAPI.tabs.get(tabId);
  } catch {
    return;
  }
  if (!tab?.url || !/^https?:/.test(tab.url)) return;
  await resetAndReinjectTab(tabId, tab.url);
}

/** Test-only handles for the injection passes. */
export const __testInjectForUrl = injectForUrl;
export const __testPushInterceptorUpdate = pushInterceptorUpdate;
export const __testRefreshInterceptorsForTab = refreshInterceptorsForTab;
