/**
 * A check's report as JUnit XML — one `<testsuite>` for the file, one
 * `<testcase>` a problem, named by its rule (or by which of the app's
 * own readers found it) and where it starts. An error-grade problem is
 * a `<failure>`; a lower grade is a case that passes with its line in
 * the case's own output. The suite's failures are so the errors, and
 * the file agrees with the command's exit code while it holds every
 * finding.
 *
 * Rules that brought no answer are one more case, an `<error>` with the
 * sentence the command fails with, counted in the suite's `errors` — an
 * attribute a report of rules that answered does not carry (`oh run`
 * writes an item its host could not run the same way). A rules file
 * that was refused is such a case too, named `rules file`, its refusals
 * one line each in the error's own text.
 *
 * A check made with a rules file names it in a suite property; one made
 * with none carries no properties.
 */

import { countSpecProblems, type SpecProblem } from '@openheaders/core/spec-problems';
import { xmlEscape } from '../xml-escape';
import { rulesBroughtNoAnswer } from './check';
import { firstLine, rulesEndSentence, specProblemLine } from './lines';
import { type ProblemSpot, problemSpots } from './places';
import type { SpecLintReport } from './report';
import { rulesFileRefusalLines, rulesFileRefusedSentence } from './rules-file-lines';

const NO_TIME = 'time="0.000"';

function caseName(problem: SpecProblem, spot: ProblemSpot | null): string {
  const found = typeof problem.source === 'object' ? problem.source.rule : problem.source;
  return spot === null ? found : `${found} ${spot.line}:${spot.column}`;
}

/** The cases of what brought the check no rules of its own: rules with no answer, a rules file refused. */
function errorCases(report: SpecLintReport, file: string): string[] {
  const open = (name: string): string => `    <testcase name="${name}" classname="${file}" ${NO_TIME}>`;
  if (rulesBroughtNoAnswer(report.rules)) {
    const sentence = xmlEscape(rulesEndSentence(report.rules, report.rulesGiveUpAfterMs));
    return [`${open('rules')}<error message="${sentence}"></error></testcase>`];
  }
  if (report.rulesFile?.standing === 'refused') {
    const { path, refusals } = report.rulesFile;
    const sentence = xmlEscape(rulesFileRefusedSentence(path, refusals.length));
    const lines = xmlEscape(rulesFileRefusalLines(report.rulesFile).join('\n'));
    return [`${open('rules file')}<error message="${sentence}">${lines}</error></testcase>`];
  }
  return [];
}

export function specLintJUnit(report: SpecLintReport): string {
  const file = xmlEscape(report.file);
  const spots = problemSpots(report.text, report.problems);
  const properties =
    report.rulesFile === null
      ? []
      : [`    <properties><property name="rulesFile" value="${xmlEscape(report.rulesFile.path)}"/></properties>`];
  const cases = report.problems.map((problem, at) => {
    const open = `    <testcase name="${xmlEscape(caseName(problem, spots[at]))}" classname="${file}" ${NO_TIME}>`;
    const line = xmlEscape(specProblemLine(report.file, problem, spots[at]));
    return problem.severity === 'error'
      ? `${open}<failure type="error" message="${xmlEscape(firstLine(problem.message))}">${line}</failure></testcase>`
      : `${open}<system-out>${line}</system-out></testcase>`;
  });
  const errored = errorCases(report, file);
  const errors = errored.length === 0 ? '' : `errors="${errored.length}" `;
  const suiteAttrs =
    `name="${file}" tests="${cases.length + errored.length}" failures="${countSpecProblems(report.problems, 'error')}" ` +
    `${errors}time="${(report.durationMs / 1000).toFixed(3)}" timestamp="${new Date(report.startedAt).toISOString()}"`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<testsuite ${suiteAttrs}>`,
    ...properties,
    ...cases,
    ...errored,
    '</testsuite>',
  ].join('\n');
}
