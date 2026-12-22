/**
 * The rules the network alone carries out. A reply that never left the
 * browser has none of them; a rule the page's own script carries out acts
 * before a site's service worker is asked, and is not held back by one.
 */

import type { DnrRuleType, Rule } from '@openheaders/core/types';

const AT_THE_NETWORK: ReadonlySet<string> = new Set<DnrRuleType>(['header', 'block', 'redirect', 'query-param']);

export function isCarriedOutAtTheNetwork(rule: Rule): boolean {
  return AT_THE_NETWORK.has(rule.type);
}
