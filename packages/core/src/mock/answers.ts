/**
 * Which answer a call gets (the mocks plan — "When … / Otherwise").
 *
 * A route's answers are tried in stored order and the first whose
 * "when" holds is given. A "when" holds when every row of it holds; an
 * answer with no rows always holds, wherever it is stored — so an
 * answer stored after one is never given.
 *
 * A row holds only over a value the call carries: `exists` when the
 * call carries it, `equals` when it is the row's value to the letter,
 * `matches` when the row's pattern finds it. A row whose `of` names no
 * member of the call, a pattern that does not compile, a row or an
 * answer of a kind this build does not know: none holds, none is given.
 *
 * The rows are judged as handed over: a template in a row's `value` is
 * resolved by the place before it asks here.
 */

import type { FixedMockAnswer, MockAnswer, MockWhenRow } from '../types/mock';
import { type MockCall, readCallMember } from './call';
import { isFixedAnswer, isKnownWhenRow } from './unknown';

/** Whether every row of a "when" holds over a call. */
export function whenHolds(when: readonly MockWhenRow[], call: MockCall): boolean {
  return when.every((row) => rowHolds(row, call));
}

function rowHolds(row: MockWhenRow, call: MockCall): boolean {
  if (!isKnownWhenRow(row)) return false;
  const reading = readCallMember(call, row.of);
  if (reading.kind !== 'value') return false;
  switch (row.kind) {
    case 'exists':
      return true;
    case 'equals':
      return reading.value === row.value;
    case 'matches':
      return compile(row.pattern)?.test(reading.value) ?? false;
  }
}

function compile(pattern: string): RegExp | null {
  try {
    return new RegExp(pattern);
  } catch {
    return null;
  }
}

/**
 * The answers no call can get: every answer stored after a fixed answer
 * with no "when" rows, which always holds.
 */
export function neverGivenAnswerUids(answers: readonly MockAnswer[]): Set<string> {
  const always = answers.findIndex((answer) => isFixedAnswer(answer) && answer.when.length === 0);
  return new Set(always === -1 ? [] : answers.slice(always + 1).map((answer) => answer.uid));
}

/** The answer a call gets from a route's answers, or `null` when none holds. */
export function selectAnswer(answers: readonly MockAnswer[], call: MockCall): FixedMockAnswer | null {
  for (const answer of answers) {
    if (isFixedAnswer(answer) && whenHolds(answer.when, call)) return answer;
  }
  return null;
}
