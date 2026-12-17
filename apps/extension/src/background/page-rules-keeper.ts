/**
 * What pages start from before the worker has said a word: the browser runs the
 * page's script and its relay in every page that opens, and the script reads the
 * rules kept here. All stand exactly as long as the rules do — the same rebuild
 * writes them that writes the browser's own rules, a pause or the last rule's end
 * takes them away, and a page then has nothing of ours.
 *
 * The list is kept as the browser keeps its own rules, in two layers. On disk:
 * every rule that may be there, and of a rule with a secret manager's value only
 * which requests it takes. In memory, for the browser's session: the whole, for
 * the pages whose list on disk lacks a rule. A worker that has just woken
 * answers from there, before it knows a rule itself.
 *
 * A browser that runs no such script, or a list that does not fit on disk,
 * leaves pages to what they are given when they open (`inject-manager`).
 */

declare const browser: typeof chrome | undefined;

import { registerPageScript } from '@openheaders/rule-engine/inject';
import { PAGE_RULES_COPY_KEY, type PageHosts, type PageRuleList, partsOf } from '@openheaders/rule-engine/page-rules';
import { logger } from '@utils/logger';
import { PAGE_RULES_FILES } from './page-rules-script';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

const ANY_PAGE = '<all_urls>';

/** A bare host: the only value that reads the same as a match pattern. */
const PLAIN_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/i;

/** The pages the list may act in: where each rule names some, no other page is
 *  given anything. */
function matchesFor({ rules, awaited }: PageRuleList): string[] {
  const named = [...rules, ...awaited].map(({ initiators }: PageHosts) => initiators);
  const isNamed = (hosts: (typeof named)[number]): hosts is readonly string[] =>
    hosts?.every((host) => PLAIN_HOST.test(host)) ?? false;
  if (!named.every(isNamed)) return [ANY_PAGE];
  return [...new Set(named.flat().map((host) => `*://*.${host.toLowerCase()}/*`))];
}

/** Writes wait for one another; only the newest of those waiting is written. */
let writing: Promise<unknown> = Promise.resolve();
let wanted: PageRuleList | undefined;

/** When what stands now was in place, in the clock of a navigation's own time. */
let standsSince = Number.POSITIVE_INFINITY;

/** Whether a page that opened at `time` started from the rules that stand now. */
export function startedFromKept(time: number | undefined): boolean {
  return time !== undefined && time >= standsSince;
}

/** The whole list, once this life of the worker has one. */
let whole: PageRuleList | undefined;
let onFirst: (list: PageRuleList) => void = () => undefined;
const firstWhole = new Promise<PageRuleList>((resolve) => {
  onFirst = resolve;
});

/**
 * Keep `onDisk` for the pages to come, and `all` for those it lacks a rule for.
 * Hands back whether the pages opened so far started from the very same list on
 * disk, kept by an earlier life of the worker.
 */
export function keepPageRules(onDisk: PageRuleList, all: PageRuleList): Promise<boolean> {
  standsSince = Number.POSITIVE_INFINITY;
  wanted = onDisk;
  whole = all;
  onFirst(all);
  const written = writing.then(async () => {
    if (wanted !== onDisk) return false;
    await keepInMemory(onDisk.awaited.length > 0 ? all : undefined);
    try {
      return await write(onDisk);
    } catch (error) {
      logger.info('PageRulesKeeper', 'Pages are given their rules as they open:', (error as Error).message);
      await takeAway().catch(() => undefined);
      return false;
    }
  });
  writing = written;
  return written;
}

/** Every rule that acts inside pages. A worker that has not compiled them yet
 *  has what the life before it left; the first of a browser's session waits. */
export async function readWholeRules(): Promise<PageRuleList> {
  if (whole) return whole;
  const kept = await browserAPI.storage.session?.get(PAGE_RULES_COPY_KEY).catch(() => undefined);
  const text: unknown = kept?.[PAGE_RULES_COPY_KEY];
  return whole ?? (typeof text === 'string' ? JSON.parse(text) : firstWhole);
}

async function keepInMemory(list: PageRuleList | undefined): Promise<void> {
  const { session } = browserAPI.storage;
  const kept = list
    ? session?.set({ [PAGE_RULES_COPY_KEY]: JSON.stringify(list) })
    : session?.remove(PAGE_RULES_COPY_KEY);
  // Without it, a worker that wakes answers once it has compiled the rules.
  await kept?.catch(() => undefined);
}

async function write(list: PageRuleList): Promise<boolean> {
  if (list.rules.length === 0 && list.awaited.length === 0) return takeAway();
  const { local } = browserAPI.storage;
  const text = JSON.stringify(list);
  const isSameList = (await local.get(PAGE_RULES_COPY_KEY))[PAGE_RULES_COPY_KEY] === text;
  if (!isSameList) await local.set({ [PAGE_RULES_COPY_KEY]: text });
  const registration = { parts: partsOf(list), matches: matchesFor(list) };
  const isSameScript = await registerPageScript(registration, PAGE_RULES_FILES);
  if (wanted === list) standsSince = Date.now();
  return isSameList && isSameScript;
}

/** Each goes whether or not the other does: a script without a list finds no
 *  rule, and no rule that is gone acts from a list left behind. Hands back
 *  whether the browser had no script to begin with. */
async function takeAway(): Promise<boolean> {
  const [hadNone] = await Promise.all([
    registerPageScript(undefined, PAGE_RULES_FILES),
    browserAPI.storage.local.remove(PAGE_RULES_COPY_KEY),
  ]);
  return hadNone;
}
