/**
 * The rules a page starts from before the background has said a word: the list,
 * kept on disk. The relay beside the page's script reads it. A rule with a value
 * that may not be there is only announced in it ({@link AwaitedPageRule}).
 *
 * The relay runs in every page a rule may act in, and the page's script too:
 * this module imports types and modules with nothing behind them.
 */

import { doesHostMatchDomains } from '@openheaders/core/utils/host-match';
import { PAGE_RULES_FORMAT, type PageHosts, type PageRuleList } from './types';

/** Where the list is kept, as text: kept as an object its keys would come back
 *  in another order. */
export const PAGE_RULES_COPY_KEY = 'oh.pageRules';

export function isForHost({ initiators, excludedInitiators }: PageHosts, host: string): boolean {
  if (excludedInitiators && doesHostMatchDomains(host, excludedInitiators)) return false;
  return !initiators || doesHostMatchDomains(host, initiators);
}

/** What of a list is for the pages of `host`; of another version's, nothing. */
export function listForHost(list: PageRuleList | undefined, host: string): PageRuleList {
  const own = list?.format === PAGE_RULES_FORMAT ? list : undefined;
  const isOwn = (entry: PageHosts): boolean => isForHost(entry, host);
  return {
    format: PAGE_RULES_FORMAT,
    rules: own?.rules.filter(isOwn) ?? [],
    blocks: own?.blocks.filter(isOwn) ?? [],
    awaited: own?.awaited.filter(isOwn) ?? [],
    debugged: list?.debugged ?? false,
  };
}
