/**
 * Where a problem starts as an editor says it: its line and its column
 * counted from 1, inside its own line whatever the lines end with, none
 * for a problem of the whole document, and one spot a problem in the
 * order given.
 */

import { describe, expect, it } from 'vitest';
import { problemSpots } from '../../../src/spec-lint/places';
import { AT_INFO, AT_TITLE, makeProblem, TEXT } from './report-fixture';

const at = (start: number | null) => makeProblem('hint', { rule: 'spot' }, 'A spot', start);

describe('problemSpots', () => {
  it('counts the line and the column of a start from 1, at both ends of the text too', () => {
    expect(problemSpots(TEXT, [at(0), at(AT_INFO), at(AT_TITLE), at(TEXT.length)])).toEqual([
      { line: 1, column: 1 },
      { line: 2, column: 6 },
      { line: 3, column: 3 },
      { line: 4, column: 1 },
    ]);
  });

  it('counts a column inside its own line where the lines end with a carriage return too', () => {
    const text = TEXT.replaceAll('\n', '\r\n');
    expect(problemSpots(text, [at(text.indexOf('title'))])).toEqual([{ line: 3, column: 3 }]);
  });

  it('has no spot for a problem of the whole document', () => {
    expect(problemSpots(TEXT, [at(null), at(AT_TITLE), at(null)])).toEqual([null, { line: 3, column: 3 }, null]);
  });

  it('answers in the order given, whatever the order in the text', () => {
    expect(problemSpots(TEXT, [])).toEqual([]);
    expect(problemSpots(TEXT, [at(AT_TITLE), at(0), at(AT_INFO)]).map((spot) => spot?.line)).toEqual([3, 1, 2]);
  });

  it('finds a spot on the last of many lines', () => {
    const text = `${'a: 1\n'.repeat(9_999)}last: 1`;
    expect(problemSpots(text, [at(text.length - 4), at(5 * 5_000)])).toEqual([
      { line: 10_000, column: 4 },
      { line: 5_001, column: 1 },
    ]);
  });
});
