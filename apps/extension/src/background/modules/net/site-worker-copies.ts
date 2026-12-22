/**
 * A tab not under the debugger cannot be sent past its site's service worker.
 * What can be done for a rule there is to delete the copies the worker kept
 * from before that rule: the next load asks the network for them, where the
 * rule runs. Only the copies a rule targets, by address.
 *
 * One responsibility: which copies go, when, and what a tab's line says of it.
 *
 * A copy the worker makes under a rule reads the same as one from before it,
 * so two moments are kept, for good: when each rule came into force, and when
 * each site's copies were last gone through. A site is gone through only for
 * rules newer than its last time, and only for rules seen coming into force:
 * every copy deleted is one that may be from before a rule.
 */

import type { DnrRuleType, Rule, SiteWorkerState } from '@openheaders/core/types';
import { matchRuleUrl } from '@openheaders/core/utils';
import { extractOriginsFromRules } from '@openheaders/oracle/rule-engine/rule-origins';
import { broadcast } from '@utils/bridge';
import { getBrowserAPI } from '@/types/browser';
import { normalizeUrlForTracking } from '../url-utils';
import { deleteWorkerCopies, listWorkerCopies } from './site-worker-cache';

export interface SiteWorkerCopiesDeps {
  /** The rules in force, as the browser has them. */
  liveRules: () => Rule[];
  /** A tab under the debugger goes past its worker instead. */
  isUnderDebugger: (tabId: number) => boolean;
}

/** The rules the network alone carries out: a reply that never left the browser has none of them. */
const AT_THE_NETWORK: ReadonlySet<string> = new Set<DnrRuleType>(['header', 'block', 'redirect', 'query-param']);

/** Enough to say which; a site's worker can keep thousands. */
const MAX_ADDRESSES = 50;

/** The sites whose last time is kept; the one gone through longest ago goes first. */
const MOST_SITES = 300;

const STORAGE_KEY = 'siteWorkerCopies.moments';

interface Moments {
  /** When each rule came into force, by its uid. */
  since: Record<string, number>;
  /** When each site's copies were last gone through, by its origin. */
  sweptAt: Record<string, number>;
}

interface Cleared {
  addresses: string[];
  count: number;
}

let deps: SiteWorkerCopiesDeps | null = null;
let moments: Promise<Moments> | null = null;
const takingEffect = new Set<string>();
const sweeping = new Set<number>();
const clearedByTab = new Map<number, Cleared>();

/** Only a browser that says where a worker's answer came from is asked for one. */
export function canTellWorkerCopies(): boolean {
  return typeof PerformanceResourceTiming !== 'undefined' && 'deliveryType' in PerformanceResourceTiming.prototype;
}

export function startSiteWorkerCopies(given: SiteWorkerCopiesDeps): void {
  deps = given;
}

function readMoments(kept: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (typeof kept !== 'object' || kept === null) return out;
  for (const [key, at] of Object.entries(kept)) {
    if (typeof at === 'number') out[key] = at;
  }
  return out;
}

function loadMoments(): Promise<Moments> {
  moments ??= getBrowserAPI()
    .storage.local.get(STORAGE_KEY)
    .then(
      (items): Moments => {
        const kept: unknown = items[STORAGE_KEY];
        const of = (field: string): unknown =>
          typeof kept === 'object' && kept !== null ? Reflect.get(kept, field) : null;
        return { since: readMoments(of('since')), sweptAt: readMoments(of('sweptAt')) };
      },
      (): Moments => ({ since: {}, sweptAt: {} }),
    );
  return moments;
}

function keepMoments(kept: Moments): void {
  void getBrowserAPI()
    .storage.local.set({ [STORAGE_KEY]: kept })
    .catch(() => undefined);
}

/** A page's site, where a worker can keep copies for it. */
function siteOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const { protocol, origin } = new URL(url);
    return protocol === 'http:' || protocol === 'https:' ? origin : null;
  } catch {
    return null;
  }
}

function networkRules(): Rule[] {
  return deps?.liveRules().filter((rule) => AT_THE_NETWORK.has(rule.type)) ?? [];
}

function noteCleared(tabId: number, urls: readonly string[]): void {
  const entry = clearedByTab.get(tabId) ?? { addresses: [], count: 0 };
  entry.count += urls.length;
  for (const url of urls) {
    if (entry.addresses.length >= MAX_ADDRESSES) break;
    if (!entry.addresses.includes(url)) entry.addresses.push(url);
  }
  clearedByTab.set(tabId, entry);
  broadcast('siteWorkerStateChanged', { tabId });
}

function rememberSwept(kept: Moments, site: string, at: number): void {
  kept.sweptAt[site] = at;
  const sites = Object.entries(kept.sweptAt);
  if (sites.length > MOST_SITES) {
    sites.sort(([, a], [, b]) => b - a);
    kept.sweptAt = Object.fromEntries(sites.slice(0, MOST_SITES));
  }
  keepMoments(kept);
}

/**
 * Go through the copies of the tab's site for the rules newer than its last
 * time. Hands back the addresses deleted, or `null` where the site could not
 * be gone through from this tab, or needed no going through.
 */
async function sweepTab(tabId: number): Promise<string[] | null> {
  if (!deps || sweeping.has(tabId) || deps.isUnderDebugger(tabId)) return null;
  sweeping.add(tabId);
  try {
    const kept = await loadMoments();
    const site = siteOf((await getBrowserAPI().tabs.get(tabId)).url);
    if (site === null) return null;
    const last = kept.sweptAt[site] ?? 0;
    const rules = networkRules().filter((rule) => (kept.since[rule.uid] ?? 0) > last);
    if (rules.length === 0) return null;

    const startedAt = Date.now();
    const listed = await listWorkerCopies(tabId);
    if (listed === null || listed.origin !== site) return null;
    const targeted = listed.copies.filter(({ url }) => {
      const normalized = normalizeUrlForTracking(url);
      return rules.some((rule) => matchRuleUrl(normalized, rule) !== null);
    });
    const deleted = targeted.length > 0 ? await deleteWorkerCopies(tabId, site, targeted) : [];
    rememberSwept(kept, site, startedAt);
    if (deleted.length > 0) noteCleared(tabId, deleted);
    return deleted;
  } catch {
    // The tab is gone, or is no page of a site.
    return null;
  } finally {
    sweeping.delete(tabId);
  }
}

/** The rule-state observer's word: these rules are about to be in force. */
export function noteRulesTakingEffect(uids: readonly string[]): void {
  if (!deps) return;
  for (const uid of uids) takingEffect.add(uid);
}

/**
 * The browser has the rules: a reply made from now on is made under them. The
 * tabs in front, and every open tab of a site the new rules name, are gone
 * through at once; any other site waits for a copy of its to be seen answering.
 */
export async function sweepForRulesInForce(): Promise<void> {
  if (!deps || takingEffect.size === 0) return;
  const uids = new Set(takingEffect);
  takingEffect.clear();

  const kept = await loadMoments();
  const live = networkRules();
  const now = Date.now();
  // A rule no longer in force has no moment: it gets a new one when it is back.
  kept.since = Object.fromEntries(
    live.flatMap(({ uid }): [string, number][] => {
      const at = uids.has(uid) ? now : kept.since[uid];
      return at === undefined ? [] : [[uid, at]];
    }),
  );
  keepMoments(kept);

  const fresh = live.filter(({ uid }) => uids.has(uid));
  if (fresh.length === 0) return;
  const named = new Set(extractOriginsFromRules(fresh).origins.map((origin) => siteOf(origin)));
  const bySite = new Map<string, number[]>();
  for (const tab of await getBrowserAPI().tabs.query({})) {
    const site = siteOf(tab.url);
    if (typeof tab.id !== 'number' || site === null || tab.discarded) continue;
    if (!tab.active && !named.has(site)) continue;
    bySite.set(site, [...(bySite.get(site) ?? []), tab.id]);
  }
  await Promise.all([...bySite.values()].map(sweepSite));
}

/** One site, by the first of its tabs that answers; its other tabs show the same old answers. */
async function sweepSite(tabIds: readonly number[]): Promise<void> {
  for (const [index, tabId] of tabIds.entries()) {
    const deleted = await sweepTab(tabId);
    if (deleted === null) continue;
    if (deleted.length === 0) return;
    for (const other of tabIds.slice(index + 1)) {
      if (!deps?.isUnderDebugger(other)) noteCleared(other, deleted);
    }
    return;
  }
}

/** The tab's page was given an address a rule matches from a copy its site's worker kept. */
export function noteWorkerCopySighted(tabId: number): void {
  void sweepTab(tabId);
}

export function getSiteWorkerCopiesState(tabId: number): SiteWorkerState {
  const entry = clearedByTab.get(tabId);
  if (!entry) return { handling: 'none', addresses: [] };
  return { handling: 'cleared', addresses: [...entry.addresses], count: entry.count };
}

/** The tab has another page, or is gone: what was cleared was the page before's to reload for. */
export function forgetSiteWorkerCopiesForTab(tabId: number): void {
  if (clearedByTab.delete(tabId)) broadcast('siteWorkerStateChanged', { tabId });
}

/** Test-only. */
export function __resetSiteWorkerCopiesForTests(): void {
  deps = null;
  moments = null;
  takingEffect.clear();
  sweeping.clear();
  clearedByTab.clear();
}
