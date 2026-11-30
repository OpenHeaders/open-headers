/**
 * Row edits — one field, one answer at a time.
 *
 * A route is written whole (`sync/mutators/mock/route.ts`), so a change
 * inside one is made here first: each function takes the route as it
 * stands and returns the route to write, never touching the one it was
 * given. Rows are found by their stable `uid`; an edit that names a row
 * the route does not hold returns the route as it was.
 *
 * An answer of a kind this build does not know is moved and removed
 * like any other, and never changed.
 */

import type { AnswersMockRoute, FixedMockAnswer, KnownMockRoute, MockAnswer } from '../types/mock';
import { isFixedAnswer } from './unknown';

/** Set fields of a route — its method, its path, a list's seed rows. */
export function patchRoute<R extends KnownMockRoute>(route: R, patch: Partial<Omit<R, 'uid' | 'kind'>>): R {
  return { ...route, ...patch };
}

/** Add an answer before the answer named, or last. */
export function addAnswer(route: AnswersMockRoute, answer: MockAnswer, beforeUid?: string): AnswersMockRoute {
  return { ...route, answers: insertBefore(route.answers, answer, beforeUid) };
}

export function removeAnswer(route: AnswersMockRoute, answerUid: string): AnswersMockRoute {
  return { ...route, answers: route.answers.filter((answer) => answer.uid !== answerUid) };
}

/** Move an answer before the answer named, or last. */
export function moveAnswer(route: AnswersMockRoute, answerUid: string, beforeUid?: string): AnswersMockRoute {
  const moved = route.answers.find((answer) => answer.uid === answerUid);
  if (moved === undefined || answerUid === beforeUid) return route;
  const rest = route.answers.filter((answer) => answer.uid !== answerUid);
  return { ...route, answers: insertBefore(rest, moved, beforeUid) };
}

/** Set fields of a fixed answer — its name, its "when", status, headers, body or delay. */
export function patchAnswer(
  route: AnswersMockRoute,
  answerUid: string,
  patch: Partial<Omit<FixedMockAnswer, 'uid'>>,
): AnswersMockRoute {
  return {
    ...route,
    answers: route.answers.map((answer) =>
      answer.uid === answerUid && isFixedAnswer(answer) ? { ...answer, ...patch } : answer,
    ),
  };
}

function insertBefore(answers: readonly MockAnswer[], answer: MockAnswer, beforeUid?: string): MockAnswer[] {
  const at = beforeUid === undefined ? -1 : answers.findIndex((held) => held.uid === beforeUid);
  if (at === -1) return [...answers, answer];
  return [...answers.slice(0, at), answer, ...answers.slice(at)];
}
