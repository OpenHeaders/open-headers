/**
 * What the app's own readers found of a text, taken as a whole — the
 * two rules every host that checks a text holds to, a page and a host
 * with no page alike: the rules are asked only of a text that reads,
 * and where they check it, the spots a generated collection would not
 * keep are Generate Collection's own notes and are not listed beside
 * their findings.
 */

import type { SpecProblem } from './spec-problem';

/** Whether a text reads as a document of its format: none of the app's own readers stopped on it. */
export function specTextReads(read: readonly SpecProblem[]): boolean {
  return read.every((problem) => problem.severity !== 'error');
}

/** A read's problems without the spots a generated collection would not keep, as a list of its own. */
export function withoutCollectionNotes(read: readonly SpecProblem[]): SpecProblem[] {
  return read.filter((problem) => problem.source !== 'conversion');
}
