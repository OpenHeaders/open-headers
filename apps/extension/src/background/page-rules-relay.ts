/**
 * The page's script's way to the background. The script offers a port, and by it
 * the relay hands over the rules and hears what they did. It reads nothing
 * unless the script asks, and nothing the page posts to itself reaches it.
 *
 * The rules are the list on disk. Where a rule with a value that may not be there
 * is only announced in it, the background is asked for the whole, which it keeps
 * in memory.
 */

import { listForHost, PAGE_RULES_COPY_KEY } from '@openheaders/rule-engine/page-rules/copy';
import {
  PAGE_REPORT,
  PAGE_REPORTS,
  type PageReport,
  PORT_OFFERED,
  RELAY_HERE,
  WHOLE_RULES_WANTED,
} from '@openheaders/rule-engine/page-rules/relay';
import type { PageRuleList } from '@openheaders/rule-engine/page-rules/types';
import { tellWorker } from '@utils/bridge/tell-worker';
import { getBrowserAPI } from '@/types/browser';

/** `undefined` where it cannot be read, or this extension is gone from the page. */
async function readListOnDisk(): Promise<PageRuleList | undefined> {
  try {
    const kept = await getBrowserAPI().storage.local.get(PAGE_RULES_COPY_KEY);
    const text: unknown = kept[PAGE_RULES_COPY_KEY];
    return typeof text === 'string' ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
}

async function askForWhole(): Promise<PageRuleList | undefined> {
  try {
    return await getBrowserAPI().runtime.sendMessage({ type: WHOLE_RULES_WANTED });
  } catch {
    return undefined;
  }
}

async function handOver(port: MessagePort): Promise<void> {
  const list = listForHost(await readListOnDisk(), location.hostname);
  port.postMessage(list);
  if (list.awaited.length === 0) return;
  // Without an answer there is nothing more to wait for.
  port.postMessage((await askForWhole()) ?? { ...list, awaited: [] });
}

/** Whoever has the port may say these and nothing else: the background takes
 *  far more from the extension's own scripts. */
function handOn(event: Event): void {
  const { data: report } = event as MessageEvent<PageReport>;
  if (PAGE_REPORTS.includes(report.type)) tellWorker(report.type, report);
}

/** This world is the extension's own in the page: the page does not see the mark. */
const world: Window & { ohHasRelay?: true } = window;

/**
 * Takes one port: what the page itself offers later is not taken. A page has one
 * relay: a second, with the script's port gone already, would stand open to an
 * offer of the page's. `isAtStart`: none of the page's code has run, so the port
 * is the script's. In a page that is open it may be the page's, which is handed
 * no rules: there the background gives them to the script itself.
 */
export function relayPageRules({ isAtStart }: { isAtStart: boolean }): void {
  if (world.ohHasRelay) return;
  world.ohHasRelay = true;
  const take = (event: Event): void => {
    const { data: areRulesWanted, ports } = event as MessageEvent<boolean>;
    const [port] = ports ?? [];
    if (!port) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    window.removeEventListener(PORT_OFFERED, take, true);
    port.addEventListener(PAGE_REPORT, handOn);
    if (areRulesWanted && isAtStart) void handOver(port);
  };
  // Capturing, so ahead of every listener of the page's.
  window.addEventListener(PORT_OFFERED, take, true);
  window.dispatchEvent(new Event(RELAY_HERE));
}
