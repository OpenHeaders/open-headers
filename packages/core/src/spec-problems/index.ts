/**
 * `@openheaders/core/spec-problems` — the problems of a spec's text: the
 * one shape a problem has, what the app's own readers say of a text of
 * each format, how a host that also runs the rules takes what they
 * found, and the lines of a text for a place said as a line. Pure over a
 * text, so a page and a host with no page read the same problems.
 */

export { specTextReads, withoutCollectionNotes } from './own-problems';
export { readSpecProblems } from './read-spec-problems';
export {
  countSpecProblems,
  type SpecProblem,
  type SpecProblemPlace,
  type SpecProblemSeverity,
  type SpecProblemSource,
  specProblemPlace,
  specProblemRule,
} from './spec-problem';
export { lineEnd, lineStarts } from './text-lines';
