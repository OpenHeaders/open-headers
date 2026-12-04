/**
 * How a spec's text stands to the rules on this host — what the strip
 * says beside its counts, and which problems the list holds.
 *
 * - `none` — nothing to say: the format has no rules, the text does not
 *   read, or the host neither runs the rules nor says where they run
 *   (it shows a spec's problems as it always has);
 * - `elsewhere` — the host says the rules run on another browser;
 * - `pending` — the rules were asked and have answered nothing yet, so
 *   the strip cannot say the text has no problem;
 * - `ran` — the rules checked a text: their findings as problems, and
 *   how the check stood to the workspace's rules file (there was none,
 *   its rules checked the text, or it was refused and the built-in rules
 *   checked the text in its place);
 * - `gave-up` — the rules did not finish on this text and are not asked
 *   again until a person asks;
 * - `failed` — the rules could not run, in one sentence;
 * - `asked-again` — a person asked again and no answer has come yet.
 */

import type { SpecProblem } from '@openheaders/core/spec-problems';
import type { RuledFormat } from '@openheaders/spec-rules/finding';
import type { RulesCheckOutcome } from '@openheaders/spec-rules/host';
import { ruleProblems } from '@openheaders/spec-rules/rule-problems';
import type { RulesFileStanding } from '@openheaders/spec-rules/rules-file-refusal';

export type SpecRulesStanding =
  | { kind: 'none' }
  | { kind: 'elsewhere'; format: RuledFormat }
  | { kind: 'pending' }
  | {
      kind: 'ran';
      format: RuledFormat;
      problems: SpecProblem[];
      /** Findings past the most a page holds, counted and not listed. */
      leftOut: number;
      rulesFile: RulesFileStanding;
    }
  | { kind: 'gave-up' }
  | { kind: 'failed'; error: string }
  | { kind: 'asked-again' };

export const NO_RULES_STANDING: SpecRulesStanding = { kind: 'none' };

/** Whether the strip may say a text with no listed problem has none: the rules, where they run, have answered. */
export function rulesLeaveNothingOpen(standing: SpecRulesStanding): boolean {
  return standing.kind === 'none' || standing.kind === 'elsewhere' || standing.kind === 'ran';
}

/** The standing an answered check leaves; `null` for a check a newer text took the place of. */
export function standingAfter(text: string, format: RuledFormat, outcome: RulesCheckOutcome): SpecRulesStanding | null {
  switch (outcome.kind) {
    case 'findings':
      return {
        kind: 'ran',
        format,
        problems: ruleProblems(text, outcome.findings),
        leftOut: outcome.leftOut,
        rulesFile: outcome.rulesFile,
      };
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
