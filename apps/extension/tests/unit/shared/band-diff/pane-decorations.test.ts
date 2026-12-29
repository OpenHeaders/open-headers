import type { Change } from '@openheaders/ui/shared/band-diff/model/changes';
import type { ChangeMarks } from '@openheaders/ui/shared/band-diff/model/inner-marks';
import type { Side } from '@openheaders/ui/shared/band-diff/model/scroll-map';
import { paneDecorations } from '@openheaders/ui/shared/band-diff/monaco/pane-decorations';
import { describe, expect, it } from 'vitest';

/** A pane's paint as `line what` (a whole line) or `line from-to what` (a run), `what` being the last class. */
function painted(side: Side, changes: Change[], marks: Array<ChangeMarks | null>, lineCount: number): string[] {
  return paneDecorations(side, changes, marks, lineCount).map(({ range, options }) => {
    const what = (options.className ?? '').split(' ').slice(1).join(' ').replaceAll('oh-band-diff__', '');
    return options.isWholeLine === true
      ? `${range.startLineNumber} ${what}`
      : `${range.startLineNumber} ${range.startColumn}-${range.endColumn} ${what}`;
  });
}

const added: Change = { kind: 'added', oldStart: 7, oldEnd: 7, newStart: 7, newEnd: 10 };
const deleted: Change = { kind: 'deleted', oldStart: 9, oldEnd: 11, newStart: 9, newEnd: 9 };
const modified: Change = { kind: 'modified', oldStart: 1, oldEnd: 3, newStart: 1, newEnd: 2 };

describe('paneDecorations', () => {
  it('paints added lines in full on the new side and a thin line above the place on the old side', () => {
    expect(painted('new', [added], [null], 12)).toEqual(['8 line--added', '9 line--added', '10 line--added']);
    expect(painted('old', [added], [null], 9)).toEqual(['8 point--added point--above']);
  });

  it('paints deleted lines in full on the old side and puts the thin line under the last line past the end', () => {
    expect(painted('old', [deleted], [null], 11)).toEqual(['10 line--deleted', '11 line--deleted']);
    expect(painted('new', [deleted], [null], 9)).toEqual(['9 point--deleted point--below']);
  });

  it('puts the thin line on the one empty line an editor shows for an empty text', () => {
    const whole: Change = { kind: 'added', oldStart: 0, oldEnd: 0, newStart: 0, newEnd: 3 };
    expect(painted('old', [whole], [null], 0)).toEqual(['1 point--added point--above']);
  });

  it('paints a modified change with no marks as plain modified lines on both sides', () => {
    expect(painted('old', [modified], [null], 9)).toEqual(['2 line--modified', '3 line--modified']);
    expect(painted('new', [modified], [null], 8)).toEqual(['2 line--modified']);
  });

  it('paints a marked line pale with a run per mark, and a line with no partner in its own full colour', () => {
    const marks: ChangeMarks = {
      old: [
        { whole: 'deleted', marks: [] },
        { whole: null, marks: [{ start: 32, end: 38, kind: 'modified' }] },
      ],
      new: [
        {
          whole: null,
          marks: [
            { start: 32, end: 35, kind: 'added' },
            { start: 35, end: 41, kind: 'modified' },
          ],
        },
      ],
    };
    expect(painted('old', [modified], [marks], 9)).toEqual([
      '2 line--deleted',
      '3 line--pale',
      '3 33-39 mark--modified',
    ]);
    expect(painted('new', [modified], [marks], 8)).toEqual([
      '2 line--pale',
      '2 33-36 mark--added',
      '2 36-42 mark--modified',
    ]);
  });

  it('paints several changes in order', () => {
    expect(painted('new', [modified, added], [null, null], 12)).toEqual([
      '2 line--modified',
      '8 line--added',
      '9 line--added',
      '10 line--added',
    ]);
  });
});
