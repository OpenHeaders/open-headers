/**
 * A check's report in the format asked for, as the lines it is printed
 * or written as: `human` the terminal's lines (`./lines`), `json` and
 * `junit` one document each (`./json-report`, `./junit-report`).
 *
 * The human lines begin with the refusals of a rules file that was
 * refused, the findings of the built-in rules under them, and end with
 * the line that counts the problems and says whose rules checked the
 * text — except where the rules brought no answer: what the readers
 * found is then listed and nothing is counted, since the count would
 * read as the file's.
 */

import type { Reporter } from '../reporter-choice';
import { rulesBroughtNoAnswer } from './check';
import { specLintJson } from './json-report';
import { specLintJUnit } from './junit-report';
import { specProblemLines, specSummaryLine } from './lines';
import type { SpecLintReport } from './report';
import { rulesFileRefusalLines, whoseRulesChecked } from './rules-file-lines';

/** The line that counts a report's problems and says whose rules checked the text. */
export function specLintSummaryLine(report: SpecLintReport): string {
  return specSummaryLine(report.file, report.problems, whoseRulesChecked(report.rules, report.rulesFile));
}

function humanLines(report: SpecLintReport): string[] {
  const lines = [
    ...rulesFileRefusalLines(report.rulesFile),
    ...specProblemLines(report.file, report.text, report.problems),
  ];
  return rulesBroughtNoAnswer(report.rules) ? lines : [...lines, specLintSummaryLine(report)];
}

export function specLintReportLines(reporter: Reporter, report: SpecLintReport): string[] {
  if (reporter === 'json') return [specLintJson(report)];
  if (reporter === 'junit') return [specLintJUnit(report)];
  return humanLines(report);
}
