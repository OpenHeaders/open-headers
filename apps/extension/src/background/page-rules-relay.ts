/**
 * The page's script's way to the background. The script offers a port, and by it
 * the relay hands over the rules kept on disk and hears what the rules did. It
 * reads nothing unless the script asks, and nothing the page posts to itself
 * reaches it.
 */

import { listFromCopy, PAGE_RULES_COPY_KEY, type PageRulesCopy } from '@openheaders/rule-engine/page-rules/copy';
import {
  PAGE_REPORT,
  PAGE_REPORTS,
  type PageReport,
  PORT_OFFERED,
  RELAY_HERE,
} from '@openheaders/rule-engine/page-rules/relay';
import { tellWorker } from '@utils/bridge/tell-worker';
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

/** Whoever has the port may say these and nothing else: the background takes
 *  far more from the extension's own scripts. */
function handOn(event: Event): void {
  const { data: report } = event as MessageEvent<PageReport>;
  if (PAGE_REPORTS.includes(report.type)) tellWorker(report.type, report);
}

/** This world is the extension's own in the page: the page does not see the mark. */
const world: Window & { ohHasRelay?: true } = window;

/** Takes one port: what the page itself offers later is not taken. A page has
 *  one relay: a second, with the script's port gone already, would stand open
 *  to an offer of the page's. */
export function relayPageRules(): void {
  if (world.ohHasRelay) return;
  world.ohHasRelay = true;
  const take = (event: Event): void => {
    const { data: isCopyWanted, ports } = event as MessageEvent<boolean>;
    const [port] = ports ?? [];
    if (!port) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    window.removeEventListener(PORT_OFFERED, take, true);
    port.addEventListener(PAGE_REPORT, handOn);
    if (isCopyWanted) void readCopy().then((copy) => port.postMessage(listFromCopy(copy, location.hostname)));
  };
  // Capturing, so ahead of every listener of the page's: the script may come to
  // a page that has been open for long.
  window.addEventListener(PORT_OFFERED, take, true);
  window.dispatchEvent(new Event(RELAY_HERE));
}
