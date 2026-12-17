/**
 * The rules a page starts from before the background has said a word: a copy
 * the background keeps on disk and the relay in every page
 * reads for the page's script. The background's own list stands in for it.
 *
 * The relay runs in every page the person opens: this module imports types and
 * modules with nothing behind them.
 */

import type { PageRequestGate } from '@openheaders/core/utils';
import { doesHostMatchDomains } from '@openheaders/core/utils/host-match';
import { PAGE_RULES_FORMAT, type PageRule, type PageRuleList } from './types';

/** Where the copy is kept, as text: kept as an object its keys would come back
 *  in another order. */
export const PAGE_RULES_COPY_KEY = 'oh.pageRules';

/** The page's script asks for the copy with this event, a port of its own in
 *  it: what comes by the port no one else in the page sees. */
export const COPY_ASKED = 'oh:page-rules-asked';
/** The relay says it is there: the browser promises no order between the two. */
export const RELAY_HERE = 'oh:page-rules-relay';

/** The pages a rule may act in, by their host; absent = any. */
export interface PageHosts {
  initiators?: readonly string[];
  excludedInitiators?: readonly string[];
}

export interface CopiedRule extends PageHosts {
  rule: PageRule;
}

export interface PageRulesCopy {
  format: number;
  /** In the order of {@link PageRuleList.rules}. */
  rules: CopiedRule[];
  blocks: PageRequestGate[];
}

export function actsOnHost({ initiators, excludedInitiators }: PageHosts, host: string): boolean {
  if (excludedInitiators && doesHostMatchDomains(host, excludedInitiators)) return false;
  return !initiators || doesHostMatchDomains(host, initiators);
}

/** What a page on `host` starts from; of another version's copy, nothing. */
export function listFromCopy(copy: PageRulesCopy | undefined, host: string): PageRuleList {
  const own = copy?.format === PAGE_RULES_FORMAT ? copy : undefined;
  return {
    format: PAGE_RULES_FORMAT,
    rules: own?.rules.filter((entry) => actsOnHost(entry, host)).map(({ rule }) => rule) ?? [],
    blocks: own?.blocks ?? [],
    debugged: false,
  };
}
