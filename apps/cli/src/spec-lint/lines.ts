/**
 * A check's lines as a terminal and a pipeline's log read them: one
 * line a problem — `file:line:column grade rule sentence`, the line and
 * the column counted from 1, the shape an editor jumps from — then one
 * line that counts them by grade and ends with whose rules checked the
 * text (`./rules-file-lines`). A problem of the whole document has the
 * file alone before its grade, and one the app's own readers found
 * names no rule.
 *
 * A sentence that runs over lines keeps its first: a reader's error can
 * carry the text around its spot, and a line here is one problem.
 */

import {
  countSpecProblems,
  type SpecProblem,
  type SpecProblemSeverity,
  specProblemRule,
} from '@openheaders/core/spec-problems';
import type { RulesProcessEnd } from '@openheaders/spec-rules/node/rules-process-client';
import { type ProblemSpot, problemSpots } from './places';

const GRADES: readonly { grade: SpecProblemSeverity; one: string; many: string }[] = [
  { grade: 'error', one: 'error', many: 'errors' },
  { grade: 'warning', one: 'warning', many: 'warnings' },
  { grade: 'information', one: 'information', many: 'information' },
  { grade: 'hint', one: 'hint', many: 'hints' },
];

export function firstLine(sentence: string): string {
  const end = sentence.indexOf('\n');
  return end === -1 ? sentence : sentence.slice(0, end);
}

/** The line of one problem; `spot` is where it starts, `null` for a problem of the whole document. */
export function specProblemLine(file: string, problem: SpecProblem, spot: ProblemSpot | null): string {
  const rule = specProblemRule(problem);
  const said = `${problem.severity}${rule === null ? '' : ` ${rule}`} ${firstLine(problem.message)}`;
  return spot === null ? `${file} ${said}` : `${file}:${spot.line}:${spot.column} ${said}`;
}

/** One line a problem, in the order given; `text` is the text the problems are of. */
export function specProblemLines(file: string, text: string, problems: readonly SpecProblem[]): string[] {
  const spots = problemSpots(text, problems);
  return problems.map((problem, at) => specProblemLine(file, problem, spots[at]));
}

/**
 * The line that counts a check's problems by grade, gravest first, and
 * ends with whose rules checked the text; `whoseRules` is `null` where
 * none did, and the line then ends with the count.
 */
export function specSummaryLine(file: string, problems: readonly SpecProblem[], whoseRules: string | null): string {
  const counted = GRADES.flatMap(({ grade, one, many }) => {
    const count = countSpecProblems(problems, grade);
    return count === 0 ? [] : [`${count} ${count === 1 ? one : many}`];
  });
  const counts = counted.length === 0 ? 'no problems' : counted.join(' · ');
  return `${file} — ${whoseRules === null ? counts : `${counts} · ${whoseRules}`}`;
}

/** The verdict of a check that found an error-grade problem. */
export function errorsSentence(file: string, errors: number): string {
  return `${errors} ${errors === 1 ? 'error' : 'errors'} in ${file}`;
}

/** The verdict of a check the rules brought no answer to. */
export function rulesEndSentence(end: RulesProcessEnd, gaveUpAfterMs: number): string {
  if (end.kind === 'gave-up') return `the rules did not finish on this text in ${gaveUpAfterMs / 1000} s`;
  return `the rules could not run: ${firstLine(end.error)}`;
}
