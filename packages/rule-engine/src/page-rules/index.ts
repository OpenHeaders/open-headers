/**
 * The rules that act inside a page — what `declarativeNetRequest` cannot do:
 * delay, request body, response, header merge, WebSocket and server-sent
 * events.
 *
 * One script goes into a page ({@link ./runtime}, bundled by the host app as
 * files of their own and never imported by the background) and one list of rules
 * is handed to it as data ({@link compilePageRuleList}, {@link
 * buildRuleDelivery}). An edit hands over another list.
 *
 * While rules stand, the browser itself puts the script into every page before
 * the page's own code, and the script starts from a copy kept on disk ({@link
 * compilePageRulesCopy}, {@link ./copy}).
 *
 * On a tab in the debugger the same script and a list for pages to come are
 * rendered as sources that run before a page's own code ({@link
 * renderPageRuleSources}).
 */

export type { PageRuleListOptions, RuleOnPages } from './compile';
export {
  compileBlockGates,
  compilePageRule,
  compilePageRuleList,
  compilePageRulesCopy,
  extractHeaderMerges,
} from './compile';
export type { CopiedRule, PageHosts, PageRulesCopy } from './copy';
export { actsOnHost, listFromCopy, PAGE_RULES_COPY_KEY } from './copy';
export type { DeliveryResult } from './deliver';
export { buildRuleDelivery } from './deliver';
export type { PageRuleSource } from './sources';
export { renderPageRuleSources } from './sources';
export type { PagePart, PageRule, PageRuleList } from './types';
export { OH_BINDING, PAGE_PARTS, PAGE_RULES_SLOT, partsOf } from './types';
