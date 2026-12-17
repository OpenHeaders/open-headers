/**
 * Hands the page's script the rules kept on disk. It runs in every page before
 * the page's own code, and reads nothing unless the script is there and asks.
 */

import {
  COPY_ASKED,
  listFromCopy,
  PAGE_RULES_COPY_KEY,
  type PageRulesCopy,
  RELAY_HERE,
} from '@openheaders/rule-engine/page-rules/copy';
import { getBrowserAPI } from '@/types/browser';

async function readCopy(): Promise<PageRulesCopy | undefined> {
  try {
    const kept = await getBrowserAPI().storage.local.get(PAGE_RULES_COPY_KEY);
    const text: unknown = kept[PAGE_RULES_COPY_KEY];
    return typeof text === 'string' ? JSON.parse(text) : undefined;
  } catch {
    // Unreadable, or this extension is gone from the page: the page waits for no rules.
    return undefined;
  }
}

/** Answers once: what the page itself asks later is not heard. */
export function answerPageRules(): void {
  const answer = (event: Event): void => {
    const [port] = (event as MessageEvent).ports ?? [];
    if (!port) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    window.removeEventListener(COPY_ASKED, answer);
    void readCopy().then((copy) => port.postMessage(listFromCopy(copy, location.hostname)));
  };
  window.addEventListener(COPY_ASKED, answer);
  window.dispatchEvent(new Event(RELAY_HERE));
}
