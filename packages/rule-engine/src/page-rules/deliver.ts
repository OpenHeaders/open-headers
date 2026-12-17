/**
 * How a list reaches the page's script: one function run in the page. It finds
 * the script's handle, or leaves the list for a script still on its way — the
 * browser promises no order between a function and a file.
 */

import type { FuncInjection } from '../builders/types';
import {
  PAGE_RULES_FORMAT,
  PAGE_RULES_SLOT,
  type PagePart,
  type PageRuleList,
  type PageRulesHandle,
  partsOf,
} from './types';

interface Delivery {
  slot: string;
  format: number;
  list: PageRuleList;
  parts: PagePart[];
}

/** What the page had for the list: `isTaken` says a script of this version took
 *  it, with every part its rules ask for; `isHeard`, that a relay hears it. */
export interface DeliveryResult {
  isTaken: boolean;
  isHeard: boolean;
}

/** Hands back a {@link DeliveryResult}. */
export function buildRuleDelivery(list: PageRuleList): FuncInjection {
  const delivery: Delivery = { slot: PAGE_RULES_SLOT, format: PAGE_RULES_FORMAT, list, parts: partsOf(list.rules) };
  return { kind: 'func', func: deliverFunc as unknown as (cfg: never) => void, args: [delivery] };
}

/** Serialized by its own text and run in the page: it can name nothing of this module's. */
function deliverFunc({ slot, format, list, parts }: Delivery): DeliveryResult {
  const handle = (window as unknown as Record<string, Partial<PageRulesHandle> | undefined>)[slot];
  if (handle?.setRules) {
    handle.setRules(list);
    if (handle.format === format) {
      return { isTaken: parts.every((part) => handle.has?.(part)), isHeard: handle.isHeard?.() ?? false };
    }
  }
  // On a tab in the debugger a script still to come must not start from the copy.
  if (handle !== undefined || list.rules.length > 0 || list.debugged) {
    Object.defineProperty(window, slot, { value: { waiting: list }, configurable: true });
  }
  return { isTaken: false, isHeard: false };
}
