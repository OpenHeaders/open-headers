/**
 * A check's report as JSON, a pipeline's contract: the file, whether
 * the check ended well (`ok`, true exactly where the command exits 0),
 * how the rules stand, the problems counted by grade, and every problem
 * in the order the lines list them. Every key is always there: a
 * problem of the whole document has `null` for its line and its column,
 * and one the app's own readers found has `null` for its rule. A
 * sentence is whole here, where a line keeps its first.
 *
 * Indented by two spaces, as every `--json` this command line writes
 * itself is.
 */

import { countSpecProblems, type SpecProblemSeverity, specProblemRule } from '@openheaders/core/spec-problems';
import type { RulesStanding } from './check';
import { problemSpots } from './places';
import { type SpecLintReport, specLintVerdict } from './report';

export interface SpecLintJsonProblem {
  line: number | null;
  column: number | null;
  grade: SpecProblemSeverity;
  rule: string | null;
  message: string;
}

export interface SpecLintJson {
  file: string;
  ok: boolean;
  rules: RulesStanding['kind'];
  counts: Record<SpecProblemSeverity, number>;
  problems: SpecLintJsonProblem[];
}

export function specLintJson(report: SpecLintReport): string {
  const spots = problemSpots(report.text, report.problems);
  const json: SpecLintJson = {
    file: report.file,
    ok: specLintVerdict(report) === null,
    rules: report.rules.kind,
    counts: {
      error: countSpecProblems(report.problems, 'error'),
      warning: countSpecProblems(report.problems, 'warning'),
      information: countSpecProblems(report.problems, 'information'),
      hint: countSpecProblems(report.problems, 'hint'),
    },
    problems: report.problems.map((problem, at) => ({
      line: spots[at]?.line ?? null,
      column: spots[at]?.column ?? null,
      grade: problem.severity,
      rule: specProblemRule(problem),
      message: problem.message,
    })),
  };
  return JSON.stringify(json, null, 2);
}
