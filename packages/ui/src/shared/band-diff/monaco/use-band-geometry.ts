/**
 * Where every change and every fold lies in each pane, in document
 * pixels — measured from the editors when something moves the lines (a
 * new text, a fold, a wrap, a resize) and read on every scroll without
 * measuring again.
 */

import type * as monaco from 'monaco-editor';
import { editor as monacoEditor } from 'monaco-editor/esm/vs/editor/edcore.main';
import { type RefObject, useLayoutEffect, useRef } from 'react';
import type { Change } from '../model/changes';
import type { Fold } from '../model/folds';
import type { Span } from '../model/scroll-map';
import type { BandEditors } from './use-band-editors';

export interface BandGeometry {
  changes: readonly Span[];
  folds: readonly Span[];
  /** The bottom of each side's text. */
  oldEnd: number;
  newEnd: number;
  /** The height each pane shows of its text. */
  oldView: number;
  newView: number;
}

const NONE: BandGeometry = { changes: [], folds: [], oldEnd: 0, newEnd: 0, oldView: 0, newView: 0 };

/** The top of the line at a 0-based index; past the last line, the bottom of the text. */
function lineTop(editor: monaco.editor.ICodeEditor, index: number, count: number): number {
  if (count === 0) return 0;
  return index >= count ? editor.getBottomForLineNumber(count) : editor.getTopForLineNumber(index + 1);
}

/** The strip of a fold sits under the last line shown before it. */
function foldTop(editor: monaco.editor.ICodeEditor, start: number): number {
  return start === 0 ? 0 : editor.getBottomForLineNumber(start);
}

export interface BandGeometryArgs {
  editors: BandEditors | null;
  changes: readonly Change[];
  folds: readonly Fold[];
  oldCount: number;
  newCount: number;
  /** Called after every measure with what was measured: the gutter and the edge marks draw again. */
  onMeasured: (geometry: BandGeometry) => void;
}

export function useBandGeometry(args: BandGeometryArgs): RefObject<BandGeometry> {
  const { editors, changes, folds, oldCount, newCount, onMeasured } = args;
  const geometry = useRef<BandGeometry>(NONE);

  useLayoutEffect(() => {
    if (editors === null) {
      geometry.current = NONE;
      return;
    }
    const measure = (): void => {
      const strip = editors.old.getOption(monacoEditor.EditorOption.lineHeight);
      geometry.current = {
        changes: changes.map((change) => ({
          oldTop: lineTop(editors.old, change.oldStart, oldCount),
          oldBottom: lineTop(editors.old, change.oldEnd, oldCount),
          newTop: lineTop(editors.new, change.newStart, newCount),
          newBottom: lineTop(editors.new, change.newEnd, newCount),
        })),
        folds: folds.map((fold) => {
          const oldTop = foldTop(editors.old, fold.oldStart);
          const newTop = foldTop(editors.new, fold.newStart);
          return { oldTop, oldBottom: oldTop + strip, newTop, newBottom: newTop + strip };
        }),
        oldEnd: lineTop(editors.old, oldCount, oldCount),
        newEnd: lineTop(editors.new, newCount, newCount),
        oldView: editors.old.getLayoutInfo().height,
        newView: editors.new.getLayoutInfo().height,
      };
      onMeasured(geometry.current);
    };
    measure();
    const subscriptions = [editors.old, editors.new].flatMap((editor) => [
      editor.onDidContentSizeChange(measure),
      editor.onDidLayoutChange(measure),
      editor.onDidChangeHiddenAreas(measure),
    ]);
    return () => {
      for (const subscription of subscriptions) subscription.dispose();
    };
  }, [editors, changes, folds, oldCount, newCount, onMeasured]);

  return geometry;
}
