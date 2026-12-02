/**
 * A problem of a spec's text — the one shape the strip counts, the
 * list's rows and the underlines in the text are all drawn from.
 *
 * A problem knows its place when the check that found it does: where
 * it starts and ends in the text it was read from, and the line that
 * is. A problem of the whole document has none; it is listed and
 * points nowhere.
 */

import { positionAt } from '@openheaders/core/graphql';

/** Gravest first. The app's own readers say the first two; a rule may say any of the four. */
export type SpecProblemSeverity = 'error' | 'warning' | 'information' | 'hint';

/**
 * What found the problem:
 * - `text` — the text's own reader stopped: it does not read as YAML,
 *   JSON, SDL or Protobuf;
 * - `document` — the text reads, and is not a sound document of its
 *   format;
 * - `conversion` — a spot a generated collection would not keep;
 * - `{ rule }` — a rule the text was checked against, by its name.
 */
export type SpecProblemSource = 'text' | 'document' | 'conversion' | { rule: string };

export interface SpecProblemPlace {
  /** Character offsets in the text the problem was read from. */
  start: number;
  end: number;
  /** The line `start` is on, counted from 1. */
  line: number;
}

export interface SpecProblem {
  severity: SpecProblemSeverity;
  source: SpecProblemSource;
  message: string;
  place: SpecProblemPlace | null;
}

/** The place `start`..`end` is in `text`; a check that knows one spot gives `start` alone. */
export function specProblemPlace(text: string, start: number, end: number = start): SpecProblemPlace {
  return { start, end, line: positionAt(text, start).line };
}

/** The name of the rule that found a problem; `null` for a problem of the app's own readers. */
export function specProblemRule(problem: SpecProblem): string | null {
  return typeof problem.source === 'object' ? problem.source.rule : null;
}

export function countSpecProblems(problems: readonly SpecProblem[], severity: SpecProblemSeverity): number {
  return problems.reduce((count, problem) => (problem.severity === severity ? count + 1 : count), 0);
}
