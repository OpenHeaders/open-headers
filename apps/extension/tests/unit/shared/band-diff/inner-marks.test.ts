import {
  type ChangeMarks,
  type Highlight,
  type LineMarks,
  markChange,
} from '@openheaders/ui/shared/band-diff/model/inner-marks';
import { describe, expect, it } from 'vitest';

/** The marks of a change that must have some. */
function marked(oldLines: string[], newLines: string[], highlight: Highlight = 'words'): ChangeMarks {
  const marks = markChange(oldLines, newLines, highlight);
  if (marks === null) throw new Error('the change carries no marks');
  return marks;
}

/** A line's marks as the text each one covers and its kind. */
const read = (line: string, marks: LineMarks): Array<[string, string]> =>
  marks.marks.map((mark) => [line.slice(mark.start, mark.end), mark.kind]);

describe('markChange', () => {
  it('marks nothing when the highlight is by lines', () => {
    expect(markChange(['  type: none'], ['  type: json'], 'lines')).toBeNull();
  });

  it('marks nothing when no line of the change has a partner', () => {
    expect(markChange(['method: GET'], ['# probes run every minute'], 'words')).toBeNull();
    expect(markChange([''], ['auth: none'], 'words')).toBeNull();
  });

  it('marks the word that changed on both sides of a pair', () => {
    const marks = marked(['  type: none'], ['  type: json']);
    expect(marks.old[0].whole).toBeNull();
    expect(read('  type: none', marks.old[0])).toEqual([['none', 'modified']]);
    expect(read('  type: json', marks.new[0])).toEqual([['json', 'modified']]);
  });

  it('marks words only the new side has as added, and leaves the old side unmarked', () => {
    const oldLine = 'url: https://api.openheaders.io/health';
    const newLine = 'url: https://api.openheaders.io/v2/health?verbose=1';
    const marks = marked([oldLine], [newLine]);
    expect(read(oldLine, marks.old[0])).toEqual([]);
    expect(read(newLine, marks.new[0])).toEqual([
      ['v2/', 'added'],
      ['?verbose=1', 'added'],
    ]);
  });

  it('marks words only the old side has as deleted', () => {
    const marks = marked(['name: Health Check (timeout)'], ['name: Health Check']);
    expect(read('name: Health Check (timeout)', marks.old[0])).toEqual([[' (timeout)', 'deleted']]);
    expect(read('name: Health Check', marks.new[0])).toEqual([]);
  });

  it('reads the lines with no partner as wholly added when one line becomes three', () => {
    const marks = marked(['  type: none'], ['  type: json', '  content: |', '    { "probe": true }']);
    expect(marks.new.map((line) => line.whole)).toEqual([null, 'added', 'added']);
    expect(marks.old.map((line) => line.whole)).toEqual([null]);
  });

  it('reads the lines with no partner as wholly deleted inside a changed block', () => {
    const oldLines = ['  less: ^4.2.0', '  less-loader: ^12.1.0', '  style-loader: ^3.3.4', '  webpack: ^5.89.0'];
    const newLines = ['  less: ^4.3.0', '  webpack: ^5.95.0'];
    const marks = marked(oldLines, newLines);
    expect(marks.old.map((line) => line.whole)).toEqual([null, 'deleted', 'deleted', null]);
    expect(read(oldLines[0], marks.old[0])).toEqual([['2', 'modified']]);
    expect(read(oldLines[3], marks.old[3])).toEqual([['89', 'modified']]);
    expect(read(newLines[1], marks.new[1])).toEqual([['95', 'modified']]);
  });

  it('leaves a pair of identical lines unmarked', () => {
    const marks = marked(['a: 1', 'b: 2'], ['a: 1', 'b: 3']);
    expect(marks.old[0]).toEqual({ whole: null, marks: [] });
    expect(marks.new[0]).toEqual({ whole: null, marks: [] });
  });

  it('marks the blanks themselves when only the indent changed', () => {
    const marks = marked(['  - key: X-Probe'], ['    - key: X-Probe']);
    expect(read('  - key: X-Probe', marks.old[0])).toEqual([['  ', 'modified']]);
    expect(read('    - key: X-Probe', marks.new[0])).toEqual([['    ', 'modified']]);
  });

  it('follows accented and wide characters by word', () => {
    const newLines = ['owner: José Álvarez', 'greeting: こんばんは 世界'];
    const marks = marked(['owner: José', 'greeting: こんにちは 世界'], newLines);
    expect(read(newLines[0], marks.new[0])).toEqual([[' Álvarez', 'added']]);
    expect(read(newLines[1], marks.new[1])).toEqual([['こんばんは', 'modified']]);
  });

  it('marks single characters when the highlight is by characters', () => {
    expect(read('indent: tabs', marked(['indent: tab'], ['indent: tabs'], 'characters').new[0])).toEqual([
      ['s', 'added'],
    ]);
    expect(read('indent: tabs', marked(['indent: tab'], ['indent: tabs']).new[0])).toEqual([['tabs', 'modified']]);
  });

  it('draws a change too large to pair as plain lines', () => {
    const oldLines = Array.from({ length: 201 }, (_, n) => `step${n}: wait ${n}`);
    const newLines = Array.from({ length: 200 }, (_, n) => `step${n}: wait ${n + 1}`);
    expect(markChange(oldLines, newLines, 'words')).toBeNull();
  });
});
