/**
 * How a list reaches the page's script: one function run in the page. It finds
 * the script's handle, or leaves the list for a script still on its way — the
 * browser promises no order between a function and a file.
 */

import type { FuncInjection } from '../builders/types';
import { PAGE_RULES_FORMAT, PAGE_RULES_SLOT, type PageRuleList, type PageRulesHandle } from './types';

interface Delivery {
  slot: string;
  format: number;
  list: PageRuleList;
}

/** Hands back whether a script of this version took the list. */
export function buildRuleDelivery(list: PageRuleList): FuncInjection {
  const delivery: Delivery = { slot: PAGE_RULES_SLOT, format: PAGE_RULES_FORMAT, list };
  return { kind: 'func', func: deliverFunc as unknown as (cfg: never) => void, args: [delivery] };
}

/** Serialized by its own text and run in the page: it can name nothing of this module's. */
function deliverFunc({ slot, format, list }: Delivery): boolean {
  const handle = (window as unknown as Record<string, Partial<PageRulesHandle> | undefined>)[slot];
  if (handle?.setRules) {
    handle.setRules(list);
    if (handle.format === format) return true;
  }
  if (handle !== undefined || list.rules.length > 0) {
    Object.defineProperty(window, slot, { value: { waiting: list }, configurable: true });
  }
  return false;
}
