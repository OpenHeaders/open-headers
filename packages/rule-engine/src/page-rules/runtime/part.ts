/** A part of the page's script, and how it joins the one that keeps the list. */

import { PAGE_RULES_SLOT, type PagePart, type PageRuleList } from '../types';
import type { PageTools } from './request-actions';

export interface RulePart {
  replace(list: PageRuleList): void;
  /** Whether any of its rules stands: where none does, a call goes straight on. */
  any(): boolean;
  /** Puts it in front of what the page calls, the first time it is asked to. */
  patch(): void;
}

export type JoinPageRules = (name: PagePart, make: (tools: PageTools) => RulePart) => void;

export const joinPageRules: JoinPageRules = (name, make) => {
  const page = window as unknown as Record<string, { join?: JoinPageRules } | undefined>;
  page[PAGE_RULES_SLOT]?.join?.(name, make);
};

/** Runs `act` the first time it is asked to. */
export function once(act: () => void): () => void {
  let done = false;
  return () => {
    if (done) return;
    done = true;
    act();
  };
}
