/**
 * BandGutter — the column between the two panes: the old side's line
 * numbers, the divider, the new side's line numbers, and over all three
 * one band per change in the change's own colour, level across each
 * number column and curved across the divider.
 *
 * It is drawn by hand, not rendered: a scroll moves it on every frame,
 * so `draw` writes the shapes and moves a pool of number cells straight
 * into the DOM. The owner calls it once per frame at most.
 */

import { editor as monacoEditor } from 'monaco-editor/esm/vs/editor/edcore.main';
import type React from 'react';
import { type RefObject, useImperativeHandle, useRef } from 'react';
import { bandPath, type GutterWidths } from './model/band-path';
import type { ChangeKind } from './model/changes';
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
  /** The kind of each change, parallel to the geometry's spans. */
  kinds: readonly ChangeKind[];
  oldCount: number;
  newCount: number;
  showNumbers: boolean;
  widths: GutterWidths;
}

const shifted = (span: Span, oldBy: number, newBy: number): Span => ({
  oldTop: span.oldTop - oldBy,
  oldBottom: span.oldBottom - oldBy,
  newTop: span.newTop - newBy,
  newBottom: span.newBottom - newBy,
});

/** Shows `lines` in a pool of cells under `layer`, each at its own top; the pool grows and never shrinks. */
function place(layer: HTMLElement, cells: HTMLSpanElement[], lines: ReadonlyArray<readonly [number, number]>): void {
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
  });
}

const BandGutter: React.FC<BandGutterProps> = ({
  ref,
  editors,
  geometry,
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

  useImperativeHandle(ref, () => ({
    draw(): void {
      const host = hostRef.current;
      const shapes = shapesRef.current;
      if (editors === null || host === null || shapes === null) return;
      const oldBy = editors.old.getScrollTop();
      const newBy = editors.new.getScrollTop();
      const height = host.clientHeight;
      let paths = '';
      const band = (span: Span, modifier: string): void => {
        const seen = shifted(span, oldBy, newBy);
        if (Math.max(seen.oldBottom, seen.newBottom) < -1 || Math.min(seen.oldTop, seen.newTop) > height + 1) return;
        paths += `<path class="oh-band-diff__band oh-band-diff__band--${modifier}" d="${bandPath(seen, widths)}"/>`;
      };
      for (const fold of geometry.current.folds) band(fold, 'fold');
      geometry.current.changes.forEach((span, index) => {
        const kind = kinds[index];
        if (kind !== undefined) band(span, kind);
      });
      shapes.innerHTML = paths;

      const numbers = (layer: HTMLElement | null, side: 'old' | 'new', count: number, by: number): void => {
        if (layer === null) return;
        layer.style.lineHeight = `${editors[side].getOption(monacoEditor.EditorOption.lineHeight)}px`;
        const lines: Array<[number, number]> = [];
        if (showNumbers) {
          for (const range of editors[side].getVisibleRanges()) {
            for (let line = range.startLineNumber; line <= Math.min(range.endLineNumber, count); line++) {
              lines.push([line, editors[side].getTopForLineNumber(line) - by]);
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
