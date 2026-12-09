/**
 * The underlines under a spec's problems — the editor engine's markers
 * for one model, drawn from the problems the idle tick read.
 *
 * A problem's place is a place in the text it was read from. Between
 * two ticks the model can hold a later text; a position past its end
 * clamps, and the next tick trues it — the outline's rows trail the
 * same way.
 *
 * One fault takes one underline: a text in JSON that does not read is
 * already underlined by the app's JSON checker (`json-diagnostics`,
 * every `json` model), so that problem draws none here.
 *
 * A problem that runs over several lines is drawn on the line it starts
 * on: a rule's finding of a whole operation would otherwise underline
 * every line of it. Its row in the list still moves the caret to where
 * it starts.
 *
 * A grade draws as the engine draws it: an error and a warning in their
 * colours, an information finding in the engine's own, a hint as the
 * engine's dots under where it starts. A rule's finding carries the
 * rule's name as the marker's code, so the hover over it says which
 * rule spoke.
 */

import {
  type SpecProblem,
  type SpecProblemPlace,
  type SpecProblemSeverity,
  specProblemRule,
} from '@openheaders/core/spec-problems';
import type * as monaco from 'monaco-editor';
import { JSON_LANGUAGE_ID } from '../../monaco/json-diagnostics';

export const SPEC_PROBLEM_MARKER_OWNER = 'openheaders-spec';

/** The slice of a text model the underlines read. */
export interface SpecProblemMarkerModel {
  getPositionAt(offset: number): { readonly lineNumber: number; readonly column: number };
  /** The column past the last character of a line. */
  getLineMaxColumn(lineNumber: number): number;
  /** The column of a line's first character that is not a space; 0 on a line with none. */
  getLineFirstNonWhitespaceColumn(lineNumber: number): number;
  getLanguageId(): string;
  isDisposed(): boolean;
}

/** The slice of the Monaco namespace the underlines drive. */
export interface SpecProblemMarkerHost {
  editor: {
    setModelMarkers(model: SpecProblemMarkerModel, owner: string, markers: monaco.editor.IMarkerData[]): void;
  };
  MarkerSeverity: Readonly<Record<MarkerGrade, monaco.MarkerSeverity>>;
}

type MarkerGrade = 'Error' | 'Warning' | 'Info' | 'Hint';

const MARKER_GRADES: Record<SpecProblemSeverity, MarkerGrade> = {
  error: 'Error',
  warning: 'Warning',
  information: 'Info',
  hint: 'Hint',
};

function underlinedHere(problem: SpecProblem, model: SpecProblemMarkerModel): boolean {
  return !(problem.source === 'text' && model.getLanguageId() === JSON_LANGUAGE_ID);
}

/** The line a problem starts on, from where it starts; the line's whole text when it starts at the line's end. */
function firstLineOf(model: SpecProblemMarkerModel, from: { lineNumber: number; column: number }): monaco.IRange {
  const lineEnd = model.getLineMaxColumn(from.lineNumber);
  const lineText = model.getLineFirstNonWhitespaceColumn(from.lineNumber);
  const startsAtLineEnd = from.column >= lineEnd && lineText > 0;
  return {
    startLineNumber: from.lineNumber,
    startColumn: startsAtLineEnd ? lineText : from.column,
    endLineNumber: from.lineNumber,
    endColumn: lineEnd,
  };
}

function rangeOf(model: SpecProblemMarkerModel, place: SpecProblemPlace): monaco.IRange {
  const from = model.getPositionAt(place.start);
  // A problem of one spot is an empty range: the engine widens it to the
  // word there, or draws one column on an empty line.
  const to = model.getPositionAt(place.end);
  if (to.lineNumber > from.lineNumber) return firstLineOf(model, from);
  return {
    startLineNumber: from.lineNumber,
    startColumn: from.column,
    endLineNumber: to.lineNumber,
    endColumn: to.column,
  };
}

export function showSpecProblemMarkers(
  monacoApi: SpecProblemMarkerHost,
  model: SpecProblemMarkerModel,
  problems: readonly SpecProblem[],
): void {
  const markers: monaco.editor.IMarkerData[] = [];
  for (const problem of problems) {
    if (problem.place === null || !underlinedHere(problem, model)) continue;
    const rule = specProblemRule(problem);
    markers.push({
      ...rangeOf(model, problem.place),
      message: problem.message,
      severity: monacoApi.MarkerSeverity[MARKER_GRADES[problem.severity]],
      ...(rule !== null && { code: rule }),
    });
  }
  monacoApi.editor.setModelMarkers(model, SPEC_PROBLEM_MARKER_OWNER, markers);
}

export function clearSpecProblemMarkers(monacoApi: SpecProblemMarkerHost, model: SpecProblemMarkerModel): void {
  if (!model.isDisposed()) monacoApi.editor.setModelMarkers(model, SPEC_PROBLEM_MARKER_OWNER, []);
}
