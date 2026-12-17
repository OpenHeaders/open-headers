/**
 * The page's script and its list as sources a debugger runs in every new
 * document, before the page's own code. A scripted rule's function goes in by a
 * source of its own: the page's policy does not reach it there, and code that
 * does not parse takes no other rule with it.
 */

import { buildRuleDelivery } from './deliver';
import { PAGE_RULES_SLOT, type PageRuleList } from './types';
import { isScripted, scriptText } from './user-script';

export interface PageRuleSource {
  /** Stable for a rule; an edit changes the source under it. */
  key: string;
  source: string;
}

function deliverySource(list: PageRuleList): string {
  const { func, args } = buildRuleDelivery(list);
  return `(${func.toString()})(${JSON.stringify(args[0])});`;
}

/** Where the page has no list yet, the script starts from an empty one: it holds
 *  nothing and asks for no copy. */
function emptyListSource(list: PageRuleList): string {
  const slot = JSON.stringify(PAGE_RULES_SLOT);
  const waiting = JSON.stringify({ ...list, rules: [], blocks: [], awaited: [] });
  return `${slot} in window || Object.defineProperty(window, ${slot}, { value: { waiting: ${waiting} }, configurable: true });`;
}

/**
 * The script, all its parts with it, never changes, so whatever is put in anew
 * after an edit still finds it. Where the list has no rule the list alone goes
 * in, for the script the browser itself may put there.
 */
export function renderPageRuleSources(script: string, list: PageRuleList): PageRuleSource[] {
  const given = { key: 'page-rules', source: deliverySource(list) };
  if (list.rules.length === 0) return [given];
  return [
    { key: 'page-script', source: `${emptyListSource(list)}\n${script}` },
    given,
    ...list.rules.filter(isScripted).map((rule) => ({ key: `script:${rule.uid}`, source: scriptText(rule) })),
  ];
}
