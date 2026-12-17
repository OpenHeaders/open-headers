/**
 * What pages start from before the worker has said a word: the browser runs the
 * page's script and its relay in every page that opens, and the script reads a
 * copy of the rules on disk. All are kept here, and all stand exactly as long
 * as the rules do — the same rebuild writes them that writes the browser's own
 * rules to disk, a pause or the last rule's end takes them away, and a page
 * then has nothing of ours.
 *
 * A browser that runs no such script, or a copy that does not fit on disk,
 * leaves pages to what they are given when they open (`inject-manager`).
 */

declare const browser: typeof chrome | undefined;

import { registerPageScripts } from '@openheaders/rule-engine/inject';
import { PAGE_RULES_COPY_KEY, type PageHosts, type PageRulesCopy, partsOf } from '@openheaders/rule-engine/page-rules';
import { logger } from '@utils/logger';
import { PAGE_RULES_FILES } from './page-rules-script';

const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

const ANY_PAGE = '<all_urls>';

/** A bare host: the only value that reads the same as a match pattern. */
const PLAIN_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/i;

/** The pages these rules may act in: where each names some, no other page is
 *  given anything. */
function matchesFor(rules: readonly PageHosts[]): string[] {
  const named = rules.map(({ initiators }) => initiators);
  const isNamed = (hosts: (typeof named)[number]): hosts is readonly string[] =>
    hosts?.every((host) => PLAIN_HOST.test(host)) ?? false;
  if (!named.every(isNamed)) return [ANY_PAGE];
  return [...new Set(named.flat().map((host) => `*://*.${host.toLowerCase()}/*`))];
}

/** Writes wait for one another; only the newest of those waiting is written. */
let writing: Promise<unknown> = Promise.resolve();
let wanted: PageRulesCopy | undefined;

/** When what stands now was in place, in the clock of a navigation's own time. */
let standsSince = Number.POSITIVE_INFINITY;

/** Whether a page that opened at `time` started from the rules that stand now. */
export function startedFromCopy(time: number | undefined): boolean {
  return time !== undefined && time >= standsSince;
}

/**
 * Keep `copy` for the pages to come, and a relay in every page one of `rules`
 * may act in: those the copy lacks come from the worker, and are heard too.
 * Hands back whether the pages opened so far started from the very same,
 * kept by an earlier life of the worker.
 */
export function keepPageRules(copy: PageRulesCopy, rules: readonly PageHosts[]): Promise<boolean> {
  standsSince = Number.POSITIVE_INFINITY;
  wanted = copy;
  const written = writing.then(async () => {
    if (wanted !== copy) return false;
    try {
      return await write(copy, rules);
    } catch (error) {
      logger.info('PageRulesKeeper', 'Pages are given their rules as they open:', (error as Error).message);
      await takeAway().catch(() => undefined);
      return false;
    }
  });
  writing = written;
  return written;
}

async function write(copy: PageRulesCopy, rules: readonly PageHosts[]): Promise<boolean> {
  if (rules.length === 0) return takeAway();
  const { local } = browserAPI.storage;
  const hasCopy = copy.rules.length > 0;
  const text = hasCopy ? JSON.stringify(copy) : undefined;
  const isSameCopy = (await local.get(PAGE_RULES_COPY_KEY))[PAGE_RULES_COPY_KEY] === text;
  if (!isSameCopy) {
    await (hasCopy ? local.set({ [PAGE_RULES_COPY_KEY]: text }) : local.remove(PAGE_RULES_COPY_KEY));
  }
  const script = { parts: partsOf(copy.rules.map(({ rule }) => rule)), matches: matchesFor(copy.rules) };
  const relay = { matches: matchesFor(rules) };
  const isSameScript = await registerPageScripts(hasCopy ? { script, relay } : { relay }, PAGE_RULES_FILES);
  if (hasCopy && wanted === copy) standsSince = Date.now();
  return isSameCopy && isSameScript;
}

/** Each goes whether or not the other does: a script without a copy finds no
 *  rule, and no rule that is gone acts from a copy left behind. Hands back
 *  whether the browser had no script to begin with. */
async function takeAway(): Promise<boolean> {
  const [hadNone] = await Promise.all([
    registerPageScripts({}, PAGE_RULES_FILES),
    browserAPI.storage.local.remove(PAGE_RULES_COPY_KEY),
  ]);
  return hadNone;
}
