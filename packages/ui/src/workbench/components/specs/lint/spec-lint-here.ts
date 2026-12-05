/**
 * What the Lint panel's "In this editor" tab says of a spec's text — the
 * strip's own facts, read off the same problems and the same standing to
 * the rules; nothing is checked a second time.
 *
 * - the counts: nothing before the first read; the text's problems by
 *   grade; that it has none, once the rules, where they run, have
 *   answered; that the rules are being checked while they have not;
 * - the rules that did not check the text on this host, for a format
 *   that has rules;
 * - that the format has no rules;
 * - that the workspace has no rules file, once the page knows, and
 *   whether the tab draws its own press to the rules file (the format
 *   has rules, and the strip's sentence is not that press already).
 */

import { countSpecProblems, type SpecProblem } from '@openheaders/core/spec-problems';
import type { SpecFormat } from '@openheaders/core/types';
import type { RuledFormat } from '@openheaders/spec-rules/finding';
import { ruledFormatOf } from '@openheaders/spec-rules/rule-problems';
import type { SpecRulesFile } from '@openheaders/ui/shared/hooks/readers/useSpecRulesFile';
import { rulesLeaveNothingOpen, type SpecRulesStanding } from '../problems/spec-rules-standing';

export type SpecLintCounts =
  | { kind: 'nothing' }
  | { kind: 'counted'; errors: number; warnings: number; hints: number }
  | { kind: 'clean' }
  | { kind: 'checking' };

export interface SpecLintHere {
  counts: SpecLintCounts;
  /** The format whose rules did not check the text on this host; `null` where they did, or the format has none. */
  notCheckedHere: RuledFormat | null;
  formatHasNoRules: boolean;
  noRulesFile: boolean;
  offersRulesFile: boolean;
}

const NOTHING: SpecLintCounts = { kind: 'nothing' };

function lintCounts(problems: readonly SpecProblem[] | null, standing: SpecRulesStanding): SpecLintCounts {
  if (problems === null) return NOTHING;
  if (problems.length > 0) {
    return {
      kind: 'counted',
      errors: countSpecProblems(problems, 'error'),
      warnings: countSpecProblems(problems, 'warning'),
      hints: countSpecProblems(problems, 'information') + countSpecProblems(problems, 'hint'),
    };
  }
  if (rulesLeaveNothingOpen(standing)) return { kind: 'clean' };
  return standing.kind === 'pending' ? { kind: 'checking' } : NOTHING;
}

/**
 * @param problems the problems the strip counts; `null` before the first read
 * @param runHere whether this host checks a text of this format against rules
 */
export function specLintHere(
  problems: readonly SpecProblem[] | null,
  standing: SpecRulesStanding,
  runHere: boolean,
  format: SpecFormat,
  rulesFile: SpecRulesFile,
): SpecLintHere {
  const ruled = ruledFormatOf(format);
  const sentenceOpensRulesFile = standing.kind === 'ran' && standing.rulesFile.kind !== 'none';
  return {
    counts: lintCounts(problems, standing),
    notCheckedHere: runHere ? null : ruled,
    formatHasNoRules: ruled === null,
    noRulesFile: ruled !== null && rulesFile.known && rulesFile.text === null,
    offersRulesFile: ruled !== null && !sentenceOpensRulesFile,
  };
}
