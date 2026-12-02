/**
 * The underlines under a spec's problems — one marker a problem that
 * has a place, in the model's own lines and columns; one fault, one
 * underline: a JSON text that does not read is the JSON checker's; a
 * problem that runs over several lines is drawn on the line it starts
 * on. A
 * grade draws as the engine's own, and a rule's finding carries the
 * rule's name as the marker's code.
 */

import type { SpecProblem } from '@openheaders/ui/workbench/components/specs/problems/spec-problem';
import { specProblemPlace } from '@openheaders/ui/workbench/components/specs/problems/spec-problem';
import {
  clearSpecProblemMarkers,
  SPEC_PROBLEM_MARKER_OWNER,
  type SpecProblemMarkerHost,
  type SpecProblemMarkerModel,
  showSpecProblemMarkers,
} from '@openheaders/ui/workbench/components/specs/problems/spec-problem-markers';
import type * as monaco from 'monaco-editor';
import { describe, expect, it } from 'vitest';

const ERROR = 8;
const WARNING = 4;
const INFO = 2;
const HINT = 1;

function makeHost() {
  const calls: Array<{ owner: string; markers: monaco.editor.IMarkerData[] }> = [];
  const host: SpecProblemMarkerHost = {
    editor: { setModelMarkers: (_model, owner, markers) => calls.push({ owner, markers }) },
    MarkerSeverity: { Error: ERROR, Warning: WARNING, Info: INFO, Hint: HINT },
  };
  return { host, calls };
}

function makeModel(text: string, language: string, disposed = false): SpecProblemMarkerModel {
  return {
    getPositionAt: (offset) => {
      const before = text.slice(0, Math.min(offset, text.length)).split('\n');
      return { lineNumber: before.length, column: before[before.length - 1].length + 1 };
    },
    getLineMaxColumn: (lineNumber) => (text.split('\n')[lineNumber - 1] ?? '').length + 1,
    getLineFirstNonWhitespaceColumn: (lineNumber) => (text.split('\n')[lineNumber - 1] ?? '').search(/\S/) + 1,
    getLanguageId: () => language,
    isDisposed: () => disposed,
  };
}

const TEXT = 'openapi: 3.1.0\ninfo: one: two\npaths: {}\n';

function problem(overrides: Partial<SpecProblem> = {}): SpecProblem {
  return {
    severity: 'error',
    source: 'text',
    message: 'Does not read',
    place: specProblemPlace(TEXT, 24),
    ...overrides,
  };
}

describe('showSpecProblemMarkers', () => {
  it('draws a problem at its place and leaves one of the whole document out', () => {
    const { host, calls } = makeHost();
    showSpecProblemMarkers(host, makeModel(TEXT, 'yaml'), [
      problem(),
      problem({ severity: 'warning', source: 'document', message: 'A span', place: specProblemPlace(TEXT, 15, 19) }),
      problem({ source: 'document', message: 'No place', place: null }),
    ]);
    expect(calls).toEqual([
      {
        owner: SPEC_PROBLEM_MARKER_OWNER,
        markers: [
          {
            startLineNumber: 2,
            startColumn: 10,
            endLineNumber: 2,
            endColumn: 10,
            message: 'Does not read',
            severity: ERROR,
          },
          { startLineNumber: 2, startColumn: 1, endLineNumber: 2, endColumn: 5, message: 'A span', severity: WARNING },
        ],
      },
    ]);
  });

  it('leaves a JSON text that does not read to the JSON checker, and draws its other problems', () => {
    const { host, calls } = makeHost();
    showSpecProblemMarkers(host, makeModel(TEXT, 'json'), [
      problem(),
      problem({ source: 'document', message: 'Of the document' }),
    ]);
    expect(calls[0].markers.map((marker) => marker.message)).toEqual(['Of the document']);
  });

  it("draws each grade as the engine's own, and names the rule that spoke", () => {
    const { host, calls } = makeHost();
    const grades = ['error', 'warning', 'information', 'hint'] as const;
    showSpecProblemMarkers(host, makeModel(TEXT, 'yaml'), [
      ...grades.map((severity) => problem({ severity, source: { rule: `rule-of-${severity}` } })),
      problem({ source: 'document' }),
    ]);
    expect(calls[0].markers.map((marker) => [marker.severity, marker.code])).toEqual([
      [ERROR, 'rule-of-error'],
      [WARNING, 'rule-of-warning'],
      [INFO, 'rule-of-information'],
      [HINT, 'rule-of-hint'],
      [ERROR, undefined],
    ]);
    expect(calls[0].markers[4]).not.toHaveProperty('code');
  });

  it('draws a rule’s finding in a JSON text: only the reader’s own fault is the JSON checker’s', () => {
    const { host, calls } = makeHost();
    showSpecProblemMarkers(host, makeModel(TEXT, 'json'), [problem({ source: { rule: 'info-contact' } })]);
    expect(calls[0].markers).toHaveLength(1);
  });

  it('draws a problem that runs over lines on the line it starts on', () => {
    const text = 'paths:\n  /notes:\n    get:\n      summary: List notes\n';
    const gaps = 'a:\n\nb: 1\n';
    const { host, calls } = makeHost();
    showSpecProblemMarkers(host, makeModel(text, 'yaml'), [
      // From the middle of a line: that line from there to its end.
      problem({ place: specProblemPlace(text, 9, 30) }),
      // From the end of a line, where a block's value begins: the line's own text.
      problem({ place: specProblemPlace(text, 25, text.length) }),
    ]);
    // From an empty line: nothing to draw the line by, the spot itself.
    showSpecProblemMarkers(host, makeModel(gaps, 'yaml'), [problem({ place: specProblemPlace(gaps, 3, 8) })]);
    const ranges = calls.flatMap((call) =>
      call.markers.map((marker) => [
        marker.startLineNumber,
        marker.startColumn,
        marker.endLineNumber,
        marker.endColumn,
      ]),
    );
    expect(ranges).toEqual([
      [2, 3, 2, 10],
      [3, 5, 3, 9],
      [2, 1, 2, 1],
    ]);
  });

  it('clamps a place past the end of a later, shorter text', () => {
    const { host, calls } = makeHost();
    showSpecProblemMarkers(host, makeModel('short', 'yaml'), [problem()]);
    expect(calls[0].markers[0]).toMatchObject({ startLineNumber: 1, startColumn: 6, endLineNumber: 1, endColumn: 6 });
  });
});

describe('clearSpecProblemMarkers', () => {
  it('clears a live model and leaves a disposed one alone', () => {
    const { host, calls } = makeHost();
    clearSpecProblemMarkers(host, makeModel(TEXT, 'yaml'));
    clearSpecProblemMarkers(host, makeModel(TEXT, 'yaml', true));
    expect(calls).toEqual([{ owner: SPEC_PROBLEM_MARKER_OWNER, markers: [] }]);
  });
});
