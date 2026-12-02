/**
 * How a spec's text stands to the rules on this host — what the strip
 * says beside its counts, and which problems the list holds.
 *
 * - `none` — nothing to say: the format has no rules, the text does not
 *   read, no answer has come yet, or the host neither runs the rules
 *   nor says where they run (it shows a spec's problems as it always
 *   has);
 * - `elsewhere` — the host says the rules run on another browser;
 * - `ran` — the rules checked a text: their findings as problems;
 * - `gave-up` — the rules did not finish on this text and are not asked
 *   again until a person asks;
 * - `failed` — the rules could not run, in one sentence;
 * - `asked-again` — a person asked again and no answer has come yet.
 */

import type { RuledFormat } from '@openheaders/spec-rules/finding';
import type { RulesCheckOutcome } from '@openheaders/spec-rules/host';
import { ruleProblems } from './rule-problems';
import type { SpecProblem } from './spec-problem';

export type SpecRulesStanding =
  | { kind: 'none' }
  | { kind: 'elsewhere'; format: RuledFormat }
  | {
      kind: 'ran';
      format: RuledFormat;
      problems: SpecProblem[];
      /** Findings past the most a page holds, counted and not listed. */
      leftOut: number;
    }
  | { kind: 'gave-up' }
  | { kind: 'failed'; error: string }
  | { kind: 'asked-again' };

export const NO_RULES_STANDING: SpecRulesStanding = { kind: 'none' };

/** The standing an answered check leaves; `null` for a check a newer text took the place of. */
export function standingAfter(text: string, format: RuledFormat, outcome: RulesCheckOutcome): SpecRulesStanding | null {
  switch (outcome.kind) {
    case 'findings':
      return { kind: 'ran', format, problems: ruleProblems(text, outcome.findings), leftOut: outcome.leftOut };
    case 'failed':
      return { kind: 'failed', error: outcome.error };
    case 'gave-up':
      return { kind: 'gave-up' };
    case 'superseded':
      return null;
  }
}

/** Whether a text reads as a document of its format: none of the app's own readers stopped on it. */
export function specTextReads(read: readonly SpecProblem[]): boolean {
  return read.every((problem) => problem.severity !== 'error');
}

/**
 * The problems the strip counts and the list holds: what the app's own
 * readers found, then the rules' findings. Where the host runs the
 * rules for this text, the spots a generated collection would not keep
 * are Generate Collection's own notes and are not listed here.
 */
export function shownSpecProblems(
  read: readonly SpecProblem[] | null,
  rulesRunHere: boolean,
  standing: SpecRulesStanding,
): SpecProblem[] | null {
  if (read === null) return null;
  const own = rulesRunHere ? read.filter((problem) => problem.source !== 'conversion') : [...read];
  return standing.kind === 'ran' ? [...own, ...standing.problems] : own;
}
