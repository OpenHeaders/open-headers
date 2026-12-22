/**
 * A site's service worker asks the network with no tab behind its request, so
 * the browser tells of it under no tab, by the site's origin. When each of
 * those started is noted here, for a while: an answer a worker handed its page
 * while it asked for nothing is one it made itself.
 *
 * A page tells when it was answered by how long ago that was, on a clock that
 * stands still while the machine sleeps. This worker's own clock does the
 * same, so a sleep, or the clock set, is seen here: what was noted before it
 * tells nothing of a time the page names after it.
 *
 * One responsibility: when a site asked the network with no tab behind it, and
 * from when that is known.
 */

/** The request source's channel for them; hands back its ending. */
export type SiteRequestSource = (listener: (origin: string, startedAtMs: number) => void) => () => void;

/** What a site asked the network, with no tab behind it, between two moments. */
export type AskedBySite = 'nothing' | 'something' | 'unknown';

/** The most starts kept; the oldest goes first, and what is known begins after it. */
export const MOST_REQUESTS = 2_000;

/** How long a start is kept: a page looked at later than this is not judged by it. */
export const KEPT_MS = 10 * 60_000;

/** How far the wall clock may run from this worker's own before what was noted is let go. */
export const STEADY_MS = 1_000;

interface Noted {
  origin: string;
  at: number;
}

let source: SiteRequestSource | null = null;
let stopListening: (() => void) | null = null;
let noted: Noted[] = [];
/** Nothing at or before this is known: the listening began then, or what was noted then is gone. */
let knownAfter = Number.POSITIVE_INFINITY;
/** The wall clock ahead of this worker's own, when what is known began. */
let wallAhead = 0;

export function startSiteWorkerRequests(given: SiteRequestSource): void {
  source = given;
}

function note(origin: string, at: number): void {
  noted.push({ origin, at });
  let gone = 0;
  while (noted.length - gone > MOST_REQUESTS || (noted[gone]?.at ?? at) < at - KEPT_MS) gone += 1;
  if (gone === 0) return;
  knownAfter = Math.max(knownAfter, noted[gone - 1]?.at ?? knownAfter);
  noted = noted.slice(gone);
}

function knowFromNow(): void {
  noted = [];
  knownAfter = Date.now();
  wallAhead = knownAfter - performance.now();
}

/** Listen, or stop listening. What was noted goes with the listening: it has a gap from then on. */
export function listenForSiteWorkerRequests(wanted: boolean): void {
  if (!source || wanted === (stopListening !== null)) return;
  if (wanted) {
    knowFromNow();
    stopListening = source(note);
    return;
  }
  stopListening?.();
  stopListening = null;
  noted = [];
  knownAfter = Number.POSITIVE_INFINITY;
}

/** Whether the site asked the network with no tab behind it between the two moments, both on the wall clock. */
export function askedBySiteBetween(origin: string, from: number, to: number): AskedBySite {
  if (stopListening !== null && Math.abs(Date.now() - performance.now() - wallAhead) > STEADY_MS) knowFromNow();
  if (from <= Math.max(knownAfter, Date.now() - KEPT_MS)) return 'unknown';
  return noted.some((request) => request.origin === origin && request.at >= from && request.at <= to)
    ? 'something'
    : 'nothing';
}

/** Test-only. */
export function __resetSiteWorkerRequestsForTests(): void {
  stopListening?.();
  source = null;
  stopListening = null;
  noted = [];
  knownAfter = Number.POSITIVE_INFINITY;
}
