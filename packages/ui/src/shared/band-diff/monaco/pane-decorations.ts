/**
 * What one pane paints over its text for the changes: a tint per changed
 * line, a mark per changed run inside it, and a thin line where this
 * side has nothing for a change the other side carries.
 *
 * A changed line is drawn in the full colour of its kind when the whole
 * line is the change, and in the pale tint when it carries marks. Pure:
 * the ranges are Monaco's (1-based), the editor is not touched.
 */

import type * as monaco from 'monaco-editor';
import type { Change, ChangeKind } from '../model/changes';
import type { ChangeMarks, LineMarks } from '../model/inner-marks';
import type { Side } from '../model/scroll-map';

const BLOCK = 'oh-band-diff';

const wholeLine = (line: number, className: string): monaco.editor.IModelDeltaDecoration => ({
  range: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1 },
  // The margin wears the same paint, so a tint runs from one edge of the pane to the other.
  options: { isWholeLine: true, className, marginClassName: className },
});

function linePaint(
  line: number,
  plain: ChangeKind,
  marks: LineMarks | undefined,
): monaco.editor.IModelDeltaDecoration[] {
  if (marks === undefined) return [wholeLine(line, `${BLOCK}__line ${BLOCK}__line--${plain}`)];
  if (marks.whole !== null) return [wholeLine(line, `${BLOCK}__line ${BLOCK}__line--${marks.whole}`)];
  return [
    wholeLine(line, `${BLOCK}__line ${BLOCK}__line--pale`),
    ...marks.marks.map((mark) => ({
      range: { startLineNumber: line, startColumn: mark.start + 1, endLineNumber: line, endColumn: mark.end + 1 },
      options: { className: `${BLOCK}__mark ${BLOCK}__mark--${mark.kind}` },
    })),
  ];
}

/**
 * `lineCount` is the side's own count of lines (none for an empty text,
 * where the editor still shows one empty line). `marks` runs parallel to
 * `changes`; a change with none is painted plain.
 */
export function paneDecorations(
  side: Side,
  changes: readonly Change[],
  marks: ReadonlyArray<ChangeMarks | null>,
  lineCount: number,
): monaco.editor.IModelDeltaDecoration[] {
  const out: monaco.editor.IModelDeltaDecoration[] = [];
  changes.forEach((change, index) => {
    const [start, end] = side === 'old' ? [change.oldStart, change.oldEnd] : [change.newStart, change.newEnd];
    if (start === end) {
      // Nothing on this side: a line on the edge the other side's lines would enter by.
      const below = lineCount > 0 && start >= lineCount;
      const line = below ? lineCount : start + 1;
      out.push(
        wholeLine(
          line,
          `${BLOCK}__point ${BLOCK}__point--${change.kind} ${BLOCK}__point--${below ? 'below' : 'above'}`,
        ),
      );
      return;
    }
    const plain: ChangeKind = change.kind === 'modified' ? 'modified' : side === 'old' ? 'deleted' : 'added';
    const own = marks[index]?.[side];
    for (let at = start; at < end; at++) out.push(...linePaint(at + 1, plain, own?.[at - start]));
  });
  return out;
}
