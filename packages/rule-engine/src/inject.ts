/**
 * Rule-engine injection layer — puts scripts, rules and styles into pages via
 * `chrome.scripting`.
 *
 * Pure-ish: every function takes a `tabId` + payload and calls the
 * scripting API directly. Errors that mean "the tab is gone" are
 * filtered by callers (orchestrator `inject-manager.ts`); other errors
 * surface as rejections.
 *
 * Today this calls `chrome.scripting` directly via the global. When the
 * engine moves to its own package, the `browserApi` becomes an injected
 * dependency so the package stays host-agnostic.
 */

declare const browser: typeof chrome | undefined;

import type { InjectAction, InjectRule } from '@openheaders/core/types';
import { logger } from '@openheaders/core/utils';
import type { FuncInjection } from './content-scripts';
import { buildRuleDelivery, type DeliveryResult, type PagePart, type PageRuleList, partsOf } from './page-rules';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

/** The page's own world, run at once: not held for the document to load. */
const IN_PAGE = { world: 'MAIN' as chrome.scripting.ExecutionWorld, injectImmediately: true } as const;

/** Hand a page its rules; what was there to take them, and to hear what they do. */
async function deliverPageRules(tabId: number, list: PageRuleList): Promise<DeliveryResult> {
  const { func, args } = buildRuleDelivery(list);
  const [answer] = await browserAPI.scripting.executeScript({
    target: { tabId },
    func: func as unknown as (cfg: unknown) => DeliveryResult,
    args,
    ...IN_PAGE,
  });
  return answer?.result ?? { isTaken: false, isHeard: false };
}

/** The host's packed copies of the page's script — the one that keeps the list,
 *  and its parts — and of the relay that stands beside it. */
export type PageScriptFiles = Readonly<Record<'relay' | 'list' | PagePart, string>>;

/** The files these parts take, in the order they run. */
function filesFor(parts: readonly PagePart[], files: PageScriptFiles): string[] {
  return [files.list, ...parts.map((part) => files[part])];
}

async function putPageScript(tabId: number, list: PageRuleList, files: PageScriptFiles): Promise<void> {
  await browserAPI.scripting.executeScript({
    target: { tabId },
    files: filesFor(partsOf(list.rules), files),
    ...IN_PAGE,
  });
}

/** In the extension's own world. Goes in ahead of the script, or the first thing
 *  a rule does is told to no one; in a page that has one it does nothing. */
async function putRelay(tabId: number, files: PageScriptFiles): Promise<void> {
  await browserAPI.scripting.executeScript({ target: { tabId }, files: [files.relay], injectImmediately: true });
}

/**
 * A page that has just been opened: the script and its list go in together,
 * neither waiting for the other — whichever comes second finds the first.
 */
export async function installPageRules(tabId: number, list: PageRuleList, files: PageScriptFiles): Promise<void> {
  await Promise.all([
    putRelay(tabId, files).then(() => putPageScript(tabId, list, files)),
    deliverPageRules(tabId, list),
  ]);
}

/** A page that may have the script already: the list alone, and of the script
 *  and the relay only what is missing where there is something to do. */
export async function updatePageRules(tabId: number, list: PageRuleList, files: PageScriptFiles): Promise<void> {
  const { isTaken, isHeard } = await deliverPageRules(tabId, list);
  if (list.rules.length === 0) return;
  if (!isHeard) await putRelay(tabId, files);
  if (!isTaken) await putPageScript(tabId, list, files);
}

// ── The scripts the browser puts there itself ───────────────────────

/** What the browser is to put into pages, before their own code. A script that
 *  is absent goes into none. `matches` are match patterns. */
export interface PageScriptRegistration {
  script?: { parts: readonly PagePart[]; matches: readonly string[] };
  relay?: { matches: readonly string[] };
}

type Registered = chrome.scripting.RegisteredContentScript;

const SCRIPT_ID = 'page-rules';
const RELAY_ID = 'page-rules-relay';

function registrationsFor({ script, relay }: PageScriptRegistration, files: PageScriptFiles): Registered[] {
  const always = { runAt: 'document_start', persistAcrossSessions: true } as const;
  return [
    ...(relay ? [{ id: RELAY_ID, js: [files.relay], matches: [...relay.matches], ...always }] : []),
    ...(script
      ? [
          {
            id: SCRIPT_ID,
            js: filesFor(script.parts, files),
            matches: [...script.matches],
            world: IN_PAGE.world,
            ...always,
          },
        ]
      : []),
  ];
}

/**
 * Have the browser run these in every page that opens from now on, also the
 * ones it starts with: kept until they are taken back or the extension is
 * updated. Hands back whether the very same stood already. Rejects where the
 * browser cannot run a script in the page's own world.
 */
export async function registerPageScripts(wanted: PageScriptRegistration, files: PageScriptFiles): Promise<boolean> {
  const { scripting } = browserAPI;
  const standing = await scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID, RELAY_ID] });
  const scripts = registrationsFor(wanted, files);
  const beforeOf = ({ id }: Registered): Registered | undefined => standing.find((before) => before.id === id);
  const gone = standing.filter(({ id }) => !scripts.some((script) => script.id === id)).map(({ id }) => id);
  const added = scripts.filter((script) => !beforeOf(script));
  const changed = scripts.filter((script) => {
    const before = beforeOf(script);
    return before && !isSameRegistration(before, script);
  });
  if (gone.length > 0) await scripting.unregisterContentScripts({ ids: gone });
  if (added.length > 0) await scripting.registerContentScripts(added);
  if (changed.length > 0) await scripting.updateContentScripts(changed);
  return gone.length + added.length + changed.length === 0;
}

function isSameRegistration(a: Registered, b: Registered): boolean {
  const text = ({ js, matches }: Registered): string => JSON.stringify([js, [...(matches ?? [])].sort()]);
  return text(a) === text(b);
}

/**
 * Run a func injection in ONE document of a tab and hand back what it
 * returned. The document is named by its id, not by its tab: once the tab has
 * loaded another page the browser finds no such document and rejects, so what
 * was meant for one page never runs in the next.
 */
export async function runInDocument(tabId: number, documentId: string, injection: FuncInjection): Promise<unknown> {
  const results = await browserAPI.scripting.executeScript({
    target: { tabId, documentIds: [documentId] },
    func: injection.func as unknown as (cfg: unknown) => unknown,
    args: injection.args,
    world: 'MAIN' as chrome.scripting.ExecutionWorld,
    // The document is there already: it is not waited on to finish loading.
    injectImmediately: true,
  });
  return results[0]?.result;
}

export async function injectScript(tabId: number, code: string, position: InjectAction['position']): Promise<void> {
  const early = position === 'head'; // 'head' = as soon as possible
  await browserAPI.scripting.executeScript({
    target: { tabId },
    func: (injectedCode: string) => {
      const script = document.createElement('script');
      script.textContent = injectedCode;
      (document.head || document.documentElement).appendChild(script);
      script.remove();
    },
    args: [code],
    world: 'MAIN' as chrome.scripting.ExecutionWorld,
    ...(early ? { injectImmediately: true } : {}),
  });
  logger.debug('InjectEngine', `Injected script into tab ${tabId} (${position})`);
}

// ── CSP-exempt user-script execution (bypassCSP) ────────────────────
//
// `injectScript` above appends a `<script>` tag in the page, so it runs
// under the page's own Content-Security-Policy — a strict policy blocks
// it, and a `<meta http-equiv>` CSP cannot be stripped at the network
// layer at all. `chrome.userScripts.execute` is the purpose-built MV3
// path for user-authored code: the browser executes the string itself,
// exempt from the page CSP (header AND meta). This is what a bypassCSP
// inject rule needs to actually keep its promise.

interface UserScriptsExecuteApi {
  execute?: (injection: {
    target: { tabId: number };
    js: Array<{ code: string }>;
    world: 'MAIN' | 'USER_SCRIPT';
    injectImmediately?: boolean;
  }) => Promise<unknown>;
}

function userScriptsApi(): UserScriptsExecuteApi | undefined {
  return (browserAPI as unknown as { userScripts?: UserScriptsExecuteApi }).userScripts;
}

/**
 * Whether the CSP-exempt execution path is usable. `chrome.userScripts`
 * is defined only when the `userScripts` permission is granted AND the
 * browser's user-scripts toggle is on (Chrome/Edge ≥135; admin policy
 * `UserScriptsAllowed` for force-installed enterprise extensions). When
 * false, a bypassCSP inject rule falls back to the `<script>`-tag path —
 * which still clears header CSP via the rule's DNR strip, only meta CSP
 * stays out of reach.
 */
export function canExecuteCspExempt(): boolean {
  return typeof userScriptsApi()?.execute === 'function';
}

/**
 * Execute user code in the page MAIN world via `chrome.userScripts` —
 * CSP-exempt. Caller must gate on {@link canExecuteCspExempt}; this
 * throws if the API is absent so a missing gate surfaces loudly rather
 * than silently no-op'ing.
 */
export async function injectScriptCspExempt(
  tabId: number,
  code: string,
  position: InjectAction['position'],
): Promise<void> {
  const api = userScriptsApi();
  if (!api?.execute) throw new Error('userScripts.execute unavailable');
  await api.execute({
    target: { tabId },
    js: [{ code }],
    world: 'MAIN',
    injectImmediately: position === 'head',
  });
  logger.debug('InjectEngine', `Injected CSP-exempt user script into tab ${tabId} (${position})`);
}

export async function injectCSS(tabId: number, rule: InjectRule): Promise<void> {
  await browserAPI.scripting.insertCSS({
    target: { tabId },
    css: rule.action.code,
  });
  logger.debug('InjectEngine', `Injected CSS "${rule.name}" into tab ${tabId}`);
}

/** Inject an external script by URL — creates a <script src="..."> tag in MAIN world. */
export async function injectScriptUrl(tabId: number, url: string): Promise<void> {
  await browserAPI.scripting.executeScript({
    target: { tabId },
    func: (srcUrl: string) => {
      const script = document.createElement('script');
      script.src = srcUrl;
      (document.head || document.documentElement).appendChild(script);
    },
    args: [url],
    world: 'MAIN' as chrome.scripting.ExecutionWorld,
  });
  logger.debug('InjectEngine', `Injected script URL into tab ${tabId}: ${url}`);
}

/** Inject an external CSS by URL — creates a <link rel="stylesheet"> tag. */
export async function injectCSSUrl(tabId: number, url: string): Promise<void> {
  await browserAPI.scripting.executeScript({
    target: { tabId },
    func: (href: string) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      (document.head || document.documentElement).appendChild(link);
    },
    args: [url],
    world: 'MAIN' as chrome.scripting.ExecutionWorld,
  });
  logger.debug('InjectEngine', `Injected CSS URL into tab ${tabId}: ${url}`);
}
