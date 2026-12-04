/**
 * A check's lines as a terminal and a pipeline's log read them: one
 * line a problem — `file:line:column grade rule sentence`, the line and
 * the column counted from 1, the shape an editor jumps from — then one
 * line that counts them by grade. A problem of the whole document has
 * the file alone before its grade, and one the app's own readers found
 * names no rule.
 *
 * A sentence that runs over lines keeps its first: a reader's error can
 * carry the text around its spot, and a line here is one problem.
 */

import {
  countSpecProblems,
  lineStarts,
  type SpecProblem,
  type SpecProblemSeverity,
  specProblemRule,
} from '@openheaders/core/spec-problems';
import type { RulesProcessEnd } from '@openheaders/spec-rules/node/rules-process-client';

const GRADES: readonly { grade: SpecProblemSeverity; one: string; many: string }[] = [
  { grade: 'error', one: 'error', many: 'errors' },
  { grade: 'warning', one: 'warning', many: 'warnings' },
  { grade: 'information', one: 'information', many: 'information' },
  { grade: 'hint', one: 'hint', many: 'hints' },
];

function firstLine(sentence: string): string {
  const end = sentence.indexOf('\n');
  return end === -1 ? sentence : sentence.slice(0, end);
}

/** The line an offset is on, counted from 0: the last line that starts at or before it. */
function lineOf(starts: readonly number[], offset: number): number {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (starts[middle] <= offset) low = middle;
    else high = middle - 1;
  }
  return low;
}

function problemLine(file: string, starts: readonly number[], problem: SpecProblem): string {
  const rule = specProblemRule(problem);
  const said = `${problem.severity}${rule === null ? '' : ` ${rule}`} ${firstLine(problem.message)}`;
  if (problem.place === null) return `${file} ${said}`;
  const line = lineOf(starts, problem.place.start);
  return `${file}:${line + 1}:${problem.place.start - starts[line] + 1} ${said}`;
}

/** One line a problem, in the order given; `text` is the text the problems are of. */
export function specProblemLines(file: string, text: string, problems: readonly SpecProblem[]): string[] {
  const starts = lineStarts(text);
  return problems.map((problem) => problemLine(file, starts, problem));
}

/** The line that counts a check's problems by grade, gravest first. */
export function specSummaryLine(file: string, problems: readonly SpecProblem[]): string {
  const counted = GRADES.flatMap(({ grade, one, many }) => {
    const count = countSpecProblems(problems, grade);
    return count === 0 ? [] : [`${count} ${count === 1 ? one : many}`];
  });
  return `${file} — ${counted.length === 0 ? 'no problems' : counted.join(' · ')}`;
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
