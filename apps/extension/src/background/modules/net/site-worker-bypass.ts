/**
 * A site's service worker answers a request with no request of its own, so
 * no rule can act on it. Under Debug mode the tab is told to go past the
 * worker (`Network.setBypassServiceWorker`) from the first such answer a rule
 * matches, until the person says to leave the worker alone on that tab. A
 * tab of a site the person turned off starts left alone.
 *
 * One responsibility: which tabs that is, and the addresses that say why.
 * The pipeline feeds the sightings and folds `isSiteWorkerBypassActive` into
 * the tab's standing state; this module asks for the replay when it changes.
 */

import type { SiteWorkerState } from '@openheaders/core/types';
import { tellSiteWorkerStateChanged } from './site-worker-told';

interface TabEntry {
  readonly addresses: Set<string>;
  stopped: boolean;
}

/** Enough to say why; a page can ask for thousands. */
const MAX_ADDRESSES = 50;

const tabs = new Map<number, TabEntry>();

let replayTab: ((tabId: number) => void) | null = null;

/** Registered by the lifecycle pipeline: re-applies a tab's standing state. */
export function registerSiteWorkerBypassReplay(replay: (tabId: number) => void): void {
  replayTab = replay;
}

function changed(tabId: number, wasActive: boolean): void {
  if (wasActive !== isSiteWorkerBypassActive(tabId)) replayTab?.(tabId);
  tellSiteWorkerStateChanged(tabId);
}

/**
 * The site's worker answered `url`, which a live rule matches, with no request
 * of its own. `startsStopped` is the person's word for the site, heard by a
 * tab nothing was known of.
 */
export function noteSiteWorkerAnswered(tabId: number, url: string, startsStopped = false): void {
  const entry = tabs.get(tabId) ?? { addresses: new Set<string>(), stopped: startsStopped };
  if (entry.addresses.has(url) || entry.addresses.size >= MAX_ADDRESSES) return;
  const wasActive = isSiteWorkerBypassActive(tabId);
  entry.addresses.add(url);
  tabs.set(tabId, entry);
  changed(tabId, wasActive);
}

/** Keep only the addresses a live rule still matches, after the rules changed. */
export function retainSiteWorkerAnswered(tabId: number, isMatched: (url: string) => boolean): void {
  const entry = tabs.get(tabId);
  if (!entry) return;
  const wasActive = isSiteWorkerBypassActive(tabId);
  const before = entry.addresses.size;
  for (const url of entry.addresses) {
    if (!isMatched(url)) entry.addresses.delete(url);
  }
  if (entry.addresses.size === before) return;
  if (entry.addresses.size === 0) tabs.delete(tabId);
  changed(tabId, wasActive);
}

export function isSiteWorkerBypassActive(tabId: number): boolean {
  const entry = tabs.get(tabId);
  return entry !== undefined && entry.addresses.size > 0 && !entry.stopped;
}

export function getSiteWorkerState(tabId: number): SiteWorkerState {
  const entry = tabs.get(tabId);
  if (!entry || entry.addresses.size === 0) return { handling: 'none', addresses: [] };
  return { handling: entry.stopped ? 'held' : 'bypassed', addresses: [...entry.addresses] };
}

/** The addresses the tab's worker goes on answering itself, by the person's word: no rule runs on them. */
export function getHeldSiteWorkerAddresses(tabId: number): readonly string[] {
  const entry = tabs.get(tabId);
  return entry?.stopped ? [...entry.addresses] : [];
}

/** The person's word for one tab: leave its worker alone, or go past it again. */
export function setSiteWorkerBypassStopped(tabId: number, stopped: boolean): void {
  const entry = tabs.get(tabId);
  if (!entry || entry.stopped === stopped) return;
  const wasActive = isSiteWorkerBypassActive(tabId);
  entry.stopped = stopped;
  changed(tabId, wasActive);
}

export function forgetSiteWorkerBypassForTab(tabId: number): void {
  tabs.delete(tabId);
}

/**
 * The debugger let the tab go: it goes past no worker, and nothing says who
 * answers there any more. What was known of it is let go, and told.
 */
export function noteSiteWorkerTabLetGo(tabId: number): void {
  tabs.delete(tabId);
  tellSiteWorkerStateChanged(tabId);
}

/** Test-only. */
export function __resetSiteWorkerBypassForTests(): void {
  tabs.clear();
  replayTab = null;
}
