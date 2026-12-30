/**
 * BandGutter — the column between the two panes: the old side's line
 * numbers, the divider, the new side's line numbers, and over all three
 * one band per change in the change's own colour, level across each
 * number column and curved across the divider. A fold's wavy line runs
 * on across it from one pane to the other.
 *
 * It is drawn by hand, not rendered: a scroll moves it on every frame,
 * so `draw` writes the shapes and moves a pool of number cells straight
 * into the DOM. The owner calls it once per frame at most.
 */

import { editor as monacoEditor } from 'monaco-editor/esm/vs/editor/edcore.main';
import type React from 'react';
import { type RefObject, useImperativeHandle, useMemo, useRef } from 'react';
import { bandPath, type GutterWidths, wavePath } from './model/band-path';
import type { Change, ChangeKind } from './model/changes';
import type { Span } from './model/scroll-map';
import type { BandEditors } from './monaco/use-band-editors';
import type { BandGeometry } from './monaco/use-band-geometry';

export interface BandGutterHandle {
  draw(): void;
}

export interface BandGutterProps {
  ref: React.Ref<BandGutterHandle>;
  editors: BandEditors | null;
  geometry: RefObject<BandGeometry>;
  /** The pair's changes, and the kind of each, parallel to the geometry's spans. */
  changes: readonly Change[];
  kinds: readonly ChangeKind[];
  oldCount: number;
  newCount: number;
  showNumbers: boolean;
  widths: GutterWidths;
}

/** A line number, where its cell goes, and whether the line is part of a change. */
type NumberCell = readonly [line: number, top: number, changed: boolean];

const shifted = (span: Span, oldBy: number, newBy: number): Span => ({
  oldTop: span.oldTop - oldBy,
  oldBottom: span.oldBottom - oldBy,
  newTop: span.newTop - newBy,
  newBottom: span.newBottom - newBy,
});

/** Shows `lines` in a pool of cells under `layer`, each at its own top; the pool grows and never shrinks. */
function place(layer: HTMLElement, cells: HTMLSpanElement[], lines: readonly NumberCell[]): void {
  while (cells.length < lines.length) {
    const cell = document.createElement('span');
    layer.appendChild(cell);
    cells.push(cell);
  }
  cells.forEach((cell, at) => {
    const line = lines[at];
    cell.hidden = line === undefined;
    if (line === undefined) return;
    cell.textContent = String(line[0]);
    cell.style.transform = `translateY(${line[1]}px)`;
    cell.toggleAttribute('data-changed', line[2]);
  });
}

const BandGutter: React.FC<BandGutterProps> = ({
  ref,
  editors,
  geometry,
  changes,
  kinds,
  oldCount,
  newCount,
  showNumbers,
  widths,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const shapesRef = useRef<SVGSVGElement | null>(null);
  const oldNumbersRef = useRef<HTMLDivElement | null>(null);
  const newNumbersRef = useRef<HTMLDivElement | null>(null);
  const cells = useRef<{ old: HTMLSpanElement[]; new: HTMLSpanElement[] }>({ old: [], new: [] });

  // Which lines a change holds, by 1-based line number: their numbers are drawn to be read on the band.
  const changed = useMemo(() => {
    const flags = { old: new Uint8Array(oldCount + 1), new: new Uint8Array(newCount + 1) };
    for (const change of changes) {
      flags.old.fill(1, change.oldStart + 1, change.oldEnd + 1);
      flags.new.fill(1, change.newStart + 1, change.newEnd + 1);
    }
    return flags;
  }, [changes, oldCount, newCount]);

  useImperativeHandle(ref, () => ({
    draw(): void {
      const host = hostRef.current;
      const shapes = shapesRef.current;
      if (editors === null || host === null || shapes === null) return;
      const oldBy = editors.old.getScrollTop();
      const newBy = editors.new.getScrollTop();
      const height = host.clientHeight;
      const seenOf = (span: Span): Span | null => {
        const seen = shifted(span, oldBy, newBy);
        const above = Math.max(seen.oldBottom, seen.newBottom) < -1;
        return above || Math.min(seen.oldTop, seen.newTop) > height + 1 ? null : seen;
      };
      let paths = '';
      for (const fold of geometry.current.folds) {
        const seen = seenOf(fold);
        if (seen !== null) paths += `<path class="oh-band-diff__wave" d="${wavePath(seen, widths)}"/>`;
      }
      geometry.current.changes.forEach((span, index) => {
        const kind = kinds[index];
        const seen = seenOf(span);
        if (kind === undefined || seen === null) return;
        paths += `<path class="oh-band-diff__band oh-band-diff__band--${kind}" d="${bandPath(seen, widths)}"/>`;
      });
      shapes.innerHTML = paths;

      const numbers = (layer: HTMLElement | null, side: 'old' | 'new', count: number, by: number): void => {
        if (layer === null) return;
        layer.style.lineHeight = `${editors[side].getOption(monacoEditor.EditorOption.lineHeight)}px`;
        const lines: NumberCell[] = [];
        if (showNumbers) {
          for (const range of editors[side].getVisibleRanges()) {
            for (let line = range.startLineNumber; line <= Math.min(range.endLineNumber, count); line++) {
              lines.push([line, editors[side].getTopForLineNumber(line) - by, changed[side][line] === 1]);
            }
          }
        }
        place(layer, cells.current[side], lines);
      };
      numbers(oldNumbersRef.current, 'old', oldCount, oldBy);
      numbers(newNumbersRef.current, 'new', newCount, newBy);
    },
  }));

  return (
    <div
      ref={hostRef}
      className="oh-band-diff__gutter"
      style={{ flex: `0 0 ${widths.old + widths.divider + widths.new}px` }}
      data-testid="band-diff-gutter"
    >
      <svg ref={shapesRef} className="oh-band-diff__shapes" aria-hidden />
      <div
        ref={oldNumbersRef}
        className="oh-band-diff__numbers oh-band-diff__numbers--old"
        style={{ left: 0, width: widths.old }}
        aria-hidden
      />
      <div
        ref={newNumbersRef}
        className="oh-band-diff__numbers oh-band-diff__numbers--new"
        style={{ left: widths.old + widths.divider, width: widths.new }}
        aria-hidden
      />
    </div>
  );
};

export default BandGutter;
