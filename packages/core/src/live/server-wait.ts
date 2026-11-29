/**
 * What a server asks a caller to wait before its next call (the workflow
 * runs plan, Decisions log, S48): the `Retry-After` of a 429 or a 503,
 * as RFC 9110 writes it — a count of seconds, or a date.
 *
 * Read once, here. A caller nobody is watching obeys it: a step's next
 * retry, a poll's next send. A person's press is never held by it.
 */

import type { StepResponseHeader } from './extractor';

/** The response a server's ask is read from. */
export interface ServerAnswer {
  status: number;
  headers: readonly StepResponseHeader[];
}

const SECONDS = /^\d+$/;
/** The date form HTTP writes: `Sun, 06 Nov 1994 08:49:37 GMT`. */
const HTTP_DATE = /^[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/;

/**
 * The wait a response asks for, in ms; `null` where it asks for none
 * this reader knows. `now` is read only for a date.
 */
export function serverWaitMs(answer: ServerAnswer, now: () => number): number | null {
  if (answer.status !== 429 && answer.status !== 503) return null;
  const header = answer.headers.find((each) => each.key.toLowerCase() === 'retry-after');
  if (header === undefined) return null;
  const value = header.value.trim();
  if (SECONDS.test(value)) return Number(value) * 1000;
  if (!HTTP_DATE.test(value)) return null;
  const at = Date.parse(value);
  return Number.isNaN(at) ? null : Math.max(0, at - now());
}

/**
 * What a caller about to wait `ownMs` does with a server's ask. `own`:
 * the server asked for nothing, or for no more than the caller waits
 * anyway. `server`: the caller waits as long as the server asked.
 * `too-long`: the ask is past `limitMs`, the longest the caller waits.
 */
export type ObeyedWait = { kind: 'own' } | { kind: 'server'; ms: number } | { kind: 'too-long'; ms: number };

export function obeyedServerWait(answer: ServerAnswer, ownMs: number, limitMs: number, now: () => number): ObeyedWait {
  const asked = serverWaitMs(answer, now);
  if (asked === null || asked <= ownMs) return { kind: 'own' };
  return asked > limitMs ? { kind: 'too-long', ms: asked } : { kind: 'server', ms: asked };
}

/** A server's wait as a person says it: `20 s`, `15 min`, `2 h`. */
export function formatServerWait(ms: number): string {
  if (ms < 60_000) return `${Math.ceil(ms / 1000)} s`;
  if (ms < 3_600_000) return `${Math.ceil(ms / 60_000)} min`;
  return `${Math.ceil(ms / 3_600_000)} h`;
}

/** What a step fails with where a server asks for a longer wait than a run waits. */
export function serverWaitRefusal(ms: number): string {
  return `The server asked to wait ${formatServerWait(ms)} before another call.`;
}
