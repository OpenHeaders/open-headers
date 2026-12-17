/**
 * The page's script and its list as sources a debugger runs in every new
 * document, before the page's own code. A scripted rule's function goes in by a
 * source of its own: the page's policy does not reach it there, and code that
 * does not parse takes no other rule with it.
 */

import { buildRuleDelivery } from './deliver';
import type { PageRuleList } from './types';
import { isScripted, scriptText } from './user-script';

export interface PageRuleSource {
  /** Stable for a rule; an edit changes the source under it. */
  key: string;
  source: string;
}

/**
 * The script comes first and never changes, so whatever is put in anew after
 * an edit still finds it. None where the list has no rule: nothing is put into
 * the page.
 */
export function renderPageRuleSources(script: string, list: PageRuleList): PageRuleSource[] {
  if (list.rules.length === 0) return [];
  const { func, args } = buildRuleDelivery(list);
  return [
    { key: 'page-script', source: script },
    { key: 'page-rules', source: `(${func.toString()})(${JSON.stringify(args[0])});` },
    ...list.rules.filter(isScripted).map((rule) => ({ key: `script:${rule.uid}`, source: scriptText(rule) })),
  ];
}
