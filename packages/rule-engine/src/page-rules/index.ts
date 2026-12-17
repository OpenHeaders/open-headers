/**
 * The rules that act inside a page — what `declarativeNetRequest` cannot do:
 * delay, request body, response, header merge, WebSocket and server-sent
 * events.
 *
 * One script goes into a page ({@link ./runtime}, bundled by the host app as a
 * file of its own and never imported by the background) and one list of rules
 * is handed to it as data ({@link compilePageRuleList}, {@link
 * buildRuleDelivery}). An edit hands over another list.
 *
 * On a tab in the debugger the same script and a list for pages to come are
 * rendered as sources that run before a page's own code ({@link
 * renderPageRuleSources}).
 */

export type { PageRuleListOptions } from './compile';
export { compileBlockGates, compilePageRule, compilePageRuleList, extractHeaderMerges } from './compile';
export { buildRuleDelivery } from './deliver';
export type { PageRuleSource } from './sources';
export { renderPageRuleSources } from './sources';
export type { PageRule, PageRuleList } from './types';
export { OH_BINDING, PAGE_RULES_SLOT } from './types';
