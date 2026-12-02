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
 */

import type * as monaco from 'monaco-editor';
import { JSON_LANGUAGE_ID } from '../../monaco/json-diagnostics';
import type { SpecProblem, SpecProblemPlace } from './spec-problem';

export const SPEC_PROBLEM_MARKER_OWNER = 'openheaders-spec';

/** The slice of a text model the underlines read. */
export interface SpecProblemMarkerModel {
  getPositionAt(offset: number): { readonly lineNumber: number; readonly column: number };
  getLanguageId(): string;
  isDisposed(): boolean;
}

/** The slice of the Monaco namespace the underlines drive. */
export interface SpecProblemMarkerHost {
  editor: {
    setModelMarkers(model: SpecProblemMarkerModel, owner: string, markers: monaco.editor.IMarkerData[]): void;
  };
  MarkerSeverity: { readonly Error: monaco.MarkerSeverity; readonly Warning: monaco.MarkerSeverity };
}

function underlinedHere(problem: SpecProblem, model: SpecProblemMarkerModel): boolean {
  return !(problem.source === 'text' && model.getLanguageId() === JSON_LANGUAGE_ID);
}

function rangeOf(model: SpecProblemMarkerModel, place: SpecProblemPlace): monaco.IRange {
  const from = model.getPositionAt(place.start);
  // A problem of one spot is an empty range: the engine widens it to the
  // word there, or draws one column on an empty line.
  const to = model.getPositionAt(place.end);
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
    markers.push({
      ...rangeOf(model, problem.place),
      message: problem.message,
      severity: problem.severity === 'error' ? monacoApi.MarkerSeverity.Error : monacoApi.MarkerSeverity.Warning,
    });
  }
  monacoApi.editor.setModelMarkers(model, SPEC_PROBLEM_MARKER_OWNER, markers);
}

export function clearSpecProblemMarkers(monacoApi: SpecProblemMarkerHost, model: SpecProblemMarkerModel): void {
  if (!model.isDisposed()) monacoApi.editor.setModelMarkers(model, SPEC_PROBLEM_MARKER_OWNER, []);
}
