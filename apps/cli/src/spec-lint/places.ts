/**
 * Where a problem starts as an editor says it — its line and its column,
 * both counted from 1 — found once for every report of a check. The
 * lines of the text are found once and searched: a check can hold tens
 * of thousands of problems.
 */

import { lineStarts, type SpecProblem } from '@openheaders/core/spec-problems';

export interface ProblemSpot {
  line: number;
  column: number;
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

/** The spot of each problem in `text`, in the order given; `null` for a problem of the whole document. */
export function problemSpots(text: string, problems: readonly SpecProblem[]): (ProblemSpot | null)[] {
  const starts = lineStarts(text);
  return problems.map((problem) => {
    if (problem.place === null) return null;
    const line = lineOf(starts, problem.place.start);
    return { line: line + 1, column: problem.place.start - starts[line] + 1 };
  });
}
