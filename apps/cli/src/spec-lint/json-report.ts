/**
 * A check's report as JSON, a pipeline's contract: the file, whether
 * the check ended well (`ok`, true exactly where the command exits 0),
 * how the rules stand, the rules file the check was made with, the
 * problems counted by grade, and every problem in the order the lines
 * list them. Every key is always there: a problem of the whole document
 * has `null` for its line and its column, and one the app's own readers
 * found has `null` for its rule. A sentence is whole here, where a line
 * keeps its first.
 *
 * `rulesFile` is `null` where the check was made with no rules file.
 * Else it names the file, says how the check stood to it in one word —
 * `read`, `refused`, or `not-asked` where the rules said nothing of it —
 * and lists its refusals, none unless it was refused: each with its
 * line counted from 1 (`null` for a refusal of the whole text), the
 * reason's own word and its sentence.
 *
 * Indented by two spaces, as every `--json` this command line writes
 * itself is.
 */

import { countSpecProblems, type SpecProblemSeverity, specProblemRule } from '@openheaders/core/spec-problems';
import type { RulesFileRefusalReason } from '@openheaders/spec-rules/rules-file-refusal';
import type { CheckedRulesFile, RulesStanding } from './check';
import { problemSpots } from './places';
import { type SpecLintReport, specLintVerdict } from './report';
import { rulesFileRefusalSentence } from './rules-file-refusal-sentence';

export interface SpecLintJsonProblem {
  line: number | null;
  column: number | null;
  grade: SpecProblemSeverity;
  rule: string | null;
  message: string;
}

export interface SpecLintJsonRefusal {
  line: number | null;
  reason: RulesFileRefusalReason;
  message: string;
}

export interface SpecLintJsonRulesFile {
  path: string;
  standing: CheckedRulesFile['standing'];
  refusals: SpecLintJsonRefusal[];
}

export interface SpecLintJson {
  file: string;
  ok: boolean;
  rules: RulesStanding['kind'];
  rulesFile: SpecLintJsonRulesFile | null;
  counts: Record<SpecProblemSeverity, number>;
  problems: SpecLintJsonProblem[];
}

function rulesFileJson(rulesFile: CheckedRulesFile | null): SpecLintJsonRulesFile | null {
  if (rulesFile === null) return null;
  const refusals = rulesFile.standing === 'refused' ? rulesFile.refusals : [];
  return {
    path: rulesFile.path,
    standing: rulesFile.standing,
    refusals: refusals.map((refusal) => ({
      line: refusal.line === null ? null : refusal.line + 1,
      reason: refusal.reason,
      message: rulesFileRefusalSentence(refusal.reason, refusal.about),
    })),
  };
}

export function specLintJson(report: SpecLintReport): string {
  const spots = problemSpots(report.text, report.problems);
  const json: SpecLintJson = {
    file: report.file,
    ok: specLintVerdict(report) === null,
    rules: report.rules.kind,
    rulesFile: rulesFileJson(report.rulesFile),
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
