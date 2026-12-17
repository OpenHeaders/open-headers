/**
 * The rules a page acts on, as plain data: what the background compiles
 * ({@link ./compile}) and the one script in the page ({@link ./runtime}) looks
 * up per call. Types alone, and the names both sides must agree on.
 */

import type { GraphqlBodyGate, PageReplyGate, PageRequestGate } from '@openheaders/core/utils';

/** Where the page keeps the script's handle, or the list that arrived before it. */
export const PAGE_RULES_SLOT = '__ohRules';

/**
 * Raised when the list or the handle changes shape. An extension that updates
 * leaves its old script in the pages open by then: that one is told to stand
 * down and the new one goes in beside it.
 */
export const PAGE_RULES_FORMAT = 3;

/**
 * Name of the page-invisible fire channel. On a tab in the debugger the
 * background installs a global of this name via `Runtime.addBinding`; calling
 * it emits a `Runtime.bindingCalled` event straight to the debugger, bypassing
 * the DOM. Elsewhere fires go by the script's port ({@link ./relay}). A fixed name is
 * page-guessable (a page could fabricate a fire) but a page cannot OBSERVE a
 * real one.
 */
export const OH_BINDING = '__ohb';

/** The pages something is for, by their host; absent = any. */
export interface PageHosts {
  initiators?: readonly string[];
  excludedInitiators?: readonly string[];
}

/** A rule is the same for every page: what it asks of the page goes with it, and
 *  is judged there. */
interface PageRuleBase extends PageHosts {
  uid: string;
  gate: PageRequestGate;
}

export interface DelayPageRule extends PageRuleBase {
  kind: 'delay';
  delayMs: number;
}

/** A body the rule carries, or the person's own script that makes one. */
export type PageRuleBody = { body: string; script?: undefined } | { script: string; body?: undefined };

export type RequestBodyPageRule = PageRuleBase & { kind: 'request-body'; filter?: GraphqlBodyGate } & PageRuleBody;

export type ResponsePageRule = PageRuleBase & {
  kind: 'response';
  /** `mock`: a synthetic reply, the request never leaves the browser;
   *  `network`: the request is sent, then its reply is rewritten. */
  source: 'mock' | 'network';
  /** What the real reply must carry ('network' only); absent = anything. */
  reply?: PageReplyGate;
  /** 0: the reply's own ('network'), 200 ('mock'). */
  statusCode: number;
  /** Empty: the reply's own ('network'), JSON ('mock'). */
  contentType: string;
  responseHeaders: Record<string, string>;
  filter?: GraphqlBodyGate;
} & PageRuleBody;

export interface PageHeaderMerge {
  headerName: string;
  value: string;
  separator: string;
}

export interface HeaderMergePageRule extends PageRuleBase {
  kind: 'header-merge';
  /** What the reply must carry for the response merges; absent = anything. */
  reply?: PageReplyGate;
  requestMerges: PageHeaderMerge[];
  responseMerges: PageHeaderMerge[];
}

export interface PageMessageFilter {
  matchType: 'contains' | 'regex';
  value: string;
}

interface MessagePageRule extends PageRuleBase {
  operation: 'modify' | 'inject' | 'drop';
  filter?: PageMessageFilter;
  payload: string;
  injectTrigger: 'open' | 'message';
}

export interface WsPageRule extends MessagePageRule {
  kind: 'ws';
  direction: 'send' | 'receive';
}

export interface SsePageRule extends MessagePageRule {
  kind: 'sse';
  /** The event type acted on. */
  eventName: string;
}

export type RequestPageRule = DelayPageRule | RequestBodyPageRule | ResponsePageRule | HeaderMergePageRule;
export type PageRule = RequestPageRule | WsPageRule | SsePageRule;

/** The requests of a live block rule. */
export interface PageBlock extends PageHosts {
  gate: PageRequestGate;
}

/**
 * A rule the list lacks, for it carries what may not be written to disk: only
 * which requests it takes is said, and those wait for it.
 */
export interface AwaitedPageRule extends PageHosts {
  part: PagePart;
  gate: PageRequestGate;
}

/** Everything a page is told: it stands in for whatever the page had before. */
export interface PageRuleList {
  format: typeof PAGE_RULES_FORMAT;
  /**
   * In the order they stand around a request: the last one meets the call
   * first and its reply last. A socket's and a stream's rules meet what the
   * server sends in the list's order.
   */
  rules: PageRule[];
  /** A request one of them takes is the block's, and only header merges still
   *  act on it. */
  blocks: PageBlock[];
  /** Empty but in the copy on disk. */
  awaited: AwaitedPageRule[];
  /** The tab is in the debugger: fires go by its binding. */
  debugged: boolean;
}

/**
 * The parts of the page's script, each a file of its own beside the one that
 * keeps the list: a page is given those its rules ask for, so a rule on
 * requests puts nothing in front of the page's sockets.
 */
export const PAGE_PARTS = ['requests', 'sockets', 'streams'] as const;
export type PagePart = (typeof PAGE_PARTS)[number];

export function partOf({ kind }: PageRule): PagePart {
  if (kind === 'ws') return 'sockets';
  return kind === 'sse' ? 'streams' : 'requests';
}

export function partsOf({ rules, awaited }: Pick<PageRuleList, 'rules' | 'awaited'>): PagePart[] {
  const asked = new Set([...rules.map(partOf), ...awaited.map(({ part }) => part)]);
  return PAGE_PARTS.filter((part) => asked.has(part));
}

/** The script's own face in the page, at {@link PAGE_RULES_SLOT}. */
export interface PageRulesHandle {
  readonly format: number;
  setRules(list: PageRuleList): void;
  has(part: PagePart): boolean;
  /** Whether a relay hears what the rules report. */
  isHeard(): boolean;
  /** Take what makes a scripted rule's function, under the rule's
   *  {@link ./user-script.scriptKey}. It is run when a request first needs it. */
  learn(key: string, make: () => PageScriptFunction): void;
}

/** What a person's script defines, called with one argument. */
export type PageScriptFunction = (args: object) => unknown;

/** What stands in the slot while the script itself is on its way. */
export interface WaitingPageRules {
  readonly waiting: PageRuleList;
}
