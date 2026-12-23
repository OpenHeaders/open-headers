/**
 * What a site's service worker did to the rules of one tab, and what the
 * extension did about it. Wire shape of `getSiteWorkerState`.
 */

/**
 *   - `none`     — the worker answered nothing a rule matches.
 *   - `bypassed` — it did, and the tab's requests now go past it.
 *   - `held`     — it did, and the person said to leave it.
 *   - `cleared`  — it kept copies from before a rule, and those are deleted:
 *                  the page on screen still has the old answers.
 *   - `kept`     — it kept copies from before a rule, on a site the person
 *                  turned off: they stay until the person clears them.
 *   - `made`     — it made the answer itself, on a tab that cannot go past
 *                  it: there is no copy to delete, only a load without it.
 */
export type SiteWorkerHandling = 'none' | 'bypassed' | 'held' | 'cleared' | 'kept' | 'made';

export interface SiteWorkerState {
  handling: SiteWorkerHandling;
  /** The addresses a rule matches that the worker answered itself, or kept a copy of. */
  addresses: string[];
  /** How many there are, where `addresses` lists only the first of them. */
  count?: number;
  /** The person turned this off for the tab's site: nothing is done there until a press. */
  off?: true;
}
