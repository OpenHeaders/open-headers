/**
 * What the network never saw of a page. The browser serves much of one from its
 * memory, from a service worker or, after Back, whole: no request is made, so
 * `webRequest` tells of none. The page itself lists every resource it has
 * loaded (Resource Timing), and is asked for that list when someone looks: the
 * popup, or the badge of the tab in front. Nothing of ours waits in the page
 * for that, and where there is no rule to match no page is asked.
 *
 * What is found so counts as applicability, never as a fire: there was no
 * request for a rule to act on.
 */

import { isRuleComplete } from '@openheaders/core/utils';
import { getUnresolvableRuleUids } from '@openheaders/oracle/rule-engine/variables-resolver';
import { dropTab, setTrackedResource } from '@openheaders/oracle/tracking/tab-tracking-store';
import { broadcast } from '@utils/bridge';
import { getBrowserAPI, type TrackedResourceType } from '@/types/browser';
import { noteWorkerCopySighted } from '../net/site-worker-copies';
import { isTrackableUrl, normalizeUrlForTracking } from '../url-utils';
import { checkIfUrlMatchesAnyRule, getRules } from './matching';
import { getSessionStorage, scheduleTabTrackingPersist } from './session-persistence';

export interface PageResource {
  url: string;
  /** The element or API that asked for it, by Resource Timing's names. */
  initiatorType: string;
  servedFromCache: boolean;
  /** The site's service worker answered it from a copy it kept; said by few browsers. */
  fromWorkerCopy?: true;
}

/** A page is asked at most this often; who looks sooner is met by the next reading. */
export const READ_EVERY_MS = 1_000;

/** The longest list heard; a browser keeps 250 for a page that asks for no more. */
const MOST_RESOURCES = 2_048;

/** The tabs being read, or read a moment ago. */
const readings = new Map<number, { isWantedAgain: boolean }>();

/** Runs in the page, serialized by its own text: it can name nothing of this module's. */
function listResources(withinMs: number): PageResource[] {
  const byUrl = new Map<string, PageResource>();
  const since = performance.now() - withinMs;
  for (const entry of performance.getEntriesByType('resource') as PerformanceResourceTiming[]) {
    const { name: url, initiatorType, transferSize, encodedBodySize, startTime } = entry;
    if (!url.startsWith('http') || startTime < since) continue;
    const listed = byUrl.get(url);
    // A body, and not a byte of it over the wire.
    const resource: PageResource = listed ?? {
      url,
      initiatorType,
      servedFromCache: transferSize === 0 && encodedBodySize > 0,
    };
    if (Reflect.get(entry, 'deliveryType') === 'cache-storage') resource.fromWorkerCopy = true;
    if (!listed) byUrl.set(url, resource);
  }
  return [...byUrl.values()];
}

function isPageResource(value: unknown): value is PageResource {
  return typeof value === 'object' && value !== null && typeof Reflect.get(value, 'url') === 'string';
}

/**
 * Asked in the page's own world: a world of the extension's, made for this
 * alone, costs the page three times the work and ten times the memory. So the
 * answer is the page's word, and moves nothing but what is said of that tab.
 * One that cannot be read — the browser's own page, a tab that is gone — lists
 * nothing.
 */
async function askPage(tabId: number): Promise<PageResource[]> {
  try {
    const [answer] = await getBrowserAPI().scripting.executeScript({
      target: { tabId },
      func: listResources,
      args: [await pageAge(tabId)],
      world: 'MAIN',
      injectImmediately: true,
    });
    const listed: unknown = answer?.result;
    return Array.isArray(listed) ? listed.slice(0, MOST_RESOURCES).filter(isPageResource) : [];
  } catch {
    return [];
  }
}

function canAnyRuleMatch(): boolean {
  const unresolvable = getUnresolvableRuleUids();
  return getRules().some((rule) => rule.enabled && isRuleComplete(rule) && !unresolvable.has(rule.uid));
}

/**
 * Read what the tab's page has loaded, and track what a rule matches. `onFound`
 * is called where that is something new; the popup is told by a broadcast. No
 * one waits for a page: one that is frozen answers when it is shown again.
 */
export async function readPageResources(tabId: number, onFound: () => void): Promise<void> {
  const standing = readings.get(tabId);
  if (standing) {
    standing.isWantedAgain = true;
    return;
  }
  if (!canAnyRuleMatch()) return;
  const reading = { isWantedAgain: false };
  const isCurrent = (): boolean => readings.get(tabId) === reading;
  readings.set(tabId, reading);
  do {
    reading.isWantedAgain = false;
    const resources = await askPage(tabId);
    if (!isCurrent()) return;
    if (ingestPageResources(tabId, resources)) onFound();
    await new Promise((resolve) => setTimeout(resolve, READ_EVERY_MS));
  } while (isCurrent() && reading.isWantedAgain);
  if (isCurrent()) readings.delete(tabId);
}

/** The tab has another page, or is gone: what the one before it answers is not
 *  heard, and a moment kept for that one is not this one's. */
export function forgetPage(tabId: number): void {
  readings.delete(tabId);
  if (!startedAnew.delete(tabId)) return;
  void getSessionStorage()
    ?.remove(pageStartKey(tabId))
    .catch(() => undefined);
}

// ── A page that becomes another one by its own script ───────────────
//
// Its list goes on, so the moment is kept, and only what was loaded since is
// asked for. Kept for the browser's session: the worker sleeps in between.
// The browser says the new address alike for a page that is really another, and
// a commit follows: it takes the moment back ({@link forgetPage}).

const startedAnew = new Set<number>();
const pageStartKey = (tabId: number): string => `tabTracker.pageStart.${tabId}`;

export function startPageAnew(tabId: number): void {
  dropTab(tabId);
  readings.delete(tabId);
  startedAnew.add(tabId);
  void getSessionStorage()
    ?.set({ [pageStartKey(tabId)]: Date.now() })
    .catch(() => undefined);
}

/** As an age, not a time of day: a page's own clock stands still while the machine sleeps. */
async function pageAge(tabId: number): Promise<number> {
  const key = pageStartKey(tabId);
  const start = (await getSessionStorage()?.get(key))?.[key];
  return typeof start === 'number' ? Date.now() - start : Number.MAX_SAFE_INTEGER;
}

/**
 * Map a Resource Timing `initiatorType` onto our `TrackedResourceType`
 * enum, which is modeled on webRequest's resource taxonomy. The Resource
 * Timing spec uses DOM-element names ("img", "script") rather than
 * webRequest's categorical names ("image", "script"); most line up 1:1
 * but a handful need translation. Anything unrecognized lands in
 * 'other', which the popup's filter row treats as a valid category.
 */
function toTrackedResourceType(initiatorType: string): TrackedResourceType {
  switch (initiatorType) {
    case 'img':
    case 'image':
      return 'image';
    case 'script':
      return 'script';
    case 'css':
    case 'link':
      return 'stylesheet';
    case 'xmlhttprequest':
    case 'fetch':
      return 'xmlhttprequest';
    case 'iframe':
    case 'frame':
      return 'sub_frame';
    case 'beacon':
    case 'ping':
      return 'ping';
    case 'video':
    case 'audio':
      return 'media';
    case 'navigation':
      return 'main_frame';
    default:
      return 'other';
  }
}

/**
 * Track those a rule matches. Hands back whether any is new; the popup is told once, however many are.
 * One of them answered from a copy the site's service worker kept is told too, known or new.
 */
export function ingestPageResources(tabId: number, resources: readonly PageResource[]): boolean {
  let hasNew = false;
  let hasWorkerCopy = false;
  for (const { url, initiatorType, servedFromCache, fromWorkerCopy } of resources) {
    if (!isTrackableUrl(url) || !checkIfUrlMatchesAnyRule(url)) continue;
    const type = toTrackedResourceType(initiatorType);
    const isNew = setTrackedResource(tabId, normalizeUrlForTracking(url), type, 'resourceTiming', servedFromCache);
    hasNew = isNew || hasNew;
    hasWorkerCopy = hasWorkerCopy || fromWorkerCopy === true;
  }
  if (hasWorkerCopy) noteWorkerCopySighted(tabId);
  if (hasNew) {
    broadcast('trackedUrlsUpdated', { tabId });
    scheduleTabTrackingPersist();
  }
  return hasNew;
}
