/**
 * What a check found of a file, as every reporter is handed it, and the
 * one judgement of it: the sentence the command fails with. A report's
 * own word for whether the check ended well (`./json-report`) and the
 * command's exit code are both read from that sentence, so no format can
 * say another verdict than the command ends with.
 */

import { countSpecProblems, type SpecProblem } from '@openheaders/core/spec-problems';
import { type CheckedRulesFile, type RulesStanding, rulesBroughtNoAnswer } from './check';
import { errorsSentence, rulesEndSentence } from './lines';
import { rulesFileRefusedSentence } from './rules-file-lines';

export interface SpecLintReport {
  /** The file as the person named it. */
  file: string;
  /** The text the problems are of. */
  text: string;
  problems: readonly SpecProblem[];
  rules: RulesStanding;
  /** The rules file the check was made with and how the check stood to it; `null` where it was made with none. */
  rulesFile: CheckedRulesFile | null;
  /** The time the rules are given before they are given up on a text. */
  rulesGiveUpAfterMs: number;
  /** When the check began, in milliseconds since the epoch, and how long it took. */
  startedAt: number;
  durationMs: number;
}

/**
 * The sentence the command fails with, `null` where it ends well: rules
 * that brought no answer first — the text cannot be called clean on the
 * readers' word alone — then a rules file that was refused, whose rules
 * did not check the text (the specs UX plan, the ruling of S5d), then
 * an error-grade problem.
 */
export function specLintVerdict(report: SpecLintReport): string | null {
  if (rulesBroughtNoAnswer(report.rules)) return rulesEndSentence(report.rules, report.rulesGiveUpAfterMs);
  if (report.rulesFile?.standing === 'refused') {
    return rulesFileRefusedSentence(report.rulesFile.path, report.rulesFile.refusals.length);
  }
  const errors = countSpecProblems(report.problems, 'error');
  return errors > 0 ? errorsSentence(report.file, errors) : null;
}
