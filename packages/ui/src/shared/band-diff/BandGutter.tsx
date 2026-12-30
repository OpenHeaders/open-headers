/**
 * BandGutter — the column between the two panes: the old side's line
 * numbers, the divider, the new side's line numbers, and over all three
 * one band per change in the change's own colour, level across each
 * number column and curved across the divider. A fold's wavy line runs
 * on across it from one pane to the other. Where the host gives ticks,
 * a box stands at the end of each change's band, on the new side; where
 * it gives reverts, a mark stands at the band's start, on the old side.
 *
 * It is drawn by hand, not rendered: a scroll moves it on every frame,
 * so `draw` writes the shapes and moves pools of number cells and tick
 * boxes straight into the DOM. The owner calls it once per frame at
 * most.
 */

import { editor as monacoEditor } from 'monaco-editor/esm/vs/editor/edcore.main';
import type React from 'react';
import { type RefObject, useCallback, useImperativeHandle, useMemo, useRef } from 'react';
import { bandPath, bandRimPath, type GutterWidths, wavePath } from './model/band-path';
import type { Change, ChangeKind } from './model/changes';
import type { Span } from './model/scroll-map';
import type { BandEditors } from './monaco/use-band-editors';
import { phaseFoldStrips } from './monaco/use-band-folds';
import type { BandGeometry } from './monaco/use-band-geometry';

export interface BandGutterHandle {
  draw(): void;
}

/** A box beside each change: what each holds, what a box says of itself, and the flip of one. */
export interface BandTicks {
  /** Parallel to the pair's changes. */
  checked: readonly boolean[];
  title: string;
  onToggle: (index: number) => void;
}

/** The room a tick box takes at the end of the new side's number column, and the box's own side. */
export const TICK = { room: 20, box: 12 };

/** A mark before each change's old lines that gives the change up: what a mark says of itself, and its press. */
export interface BandReverts {
  title: string;
  onRevert: (index: number) => void;
}

/** The room a revert mark takes at the start of the old side's number column, and the mark's own side. */
export const REVERT = { room: 16, mark: 12 };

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
  /** The new column's width holds the ticks' room where there are ticks. */
  widths: GutterWidths;
  /** Where there are ticks, the band of a change that is not ticked is drawn faded, between two lines of its colour. */
  ticks?: BandTicks;
  /** The old column's width holds the marks' room where there are marks. */
  reverts?: BandReverts;
  /** The fold under the pointer in a pane, by its index, or -1: its line is drawn heavier. */
  lit: RefObject<number>;
}

/** A line number, where its cell goes, and whether the line is part of a change. */
type NumberCell = readonly [line: number, top: number, changed: boolean];
/** A change's index, where its box goes, and whether it is ticked. */
type TickCell = readonly [change: number, top: number, checked: boolean];
/** A change's index, and where its revert mark goes. */
type MarkCell = readonly [change: number, top: number];

const shifted = (span: Span, oldBy: number, newBy: number): Span => ({
  oldTop: span.oldTop - oldBy,
  oldBottom: span.oldBottom - oldBy,
  newTop: span.newTop - newBy,
  newBottom: span.newBottom - newBy,
});

/** Shows `items` in a pool of cells under `layer`, each written by `show`; the pool grows and never shrinks. */
function place<Item>(
  layer: HTMLElement,
  cells: HTMLSpanElement[],
  items: readonly Item[],
  show: (cell: HTMLSpanElement, item: Item) => void,
): void {
  while (cells.length < items.length) {
    const cell = document.createElement('span');
    layer.appendChild(cell);
    cells.push(cell);
  }
  cells.forEach((cell, at) => {
    const item = items[at];
    cell.hidden = item === undefined;
    if (item !== undefined) show(cell, item);
  });
}

function showNumber(cell: HTMLSpanElement, [line, top, changed]: NumberCell): void {
  cell.textContent = String(line);
  cell.style.transform = `translateY(${top}px)`;
  cell.toggleAttribute('data-changed', changed);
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
  ticks,
  reverts,
  lit,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const shapesRef = useRef<SVGSVGElement | null>(null);
  const oldNumbersRef = useRef<HTMLDivElement | null>(null);
  const newNumbersRef = useRef<HTMLDivElement | null>(null);
  const ticksRef = useRef<HTMLDivElement | null>(null);
  const revertsRef = useRef<HTMLDivElement | null>(null);
  const cells = useRef<Record<'old' | 'new' | 'ticks' | 'reverts', HTMLSpanElement[]>>({
    old: [],
    new: [],
    ticks: [],
    reverts: [],
  });

  // The ticks' layer comes and goes with the ticks; each time it comes it is empty, and so is its pool.
  const holdTicks = useCallback((layer: HTMLDivElement | null) => {
    ticksRef.current = layer;
    cells.current.ticks = [];
  }, []);
  // The revert marks' layer, the same way.
  const holdReverts = useCallback((layer: HTMLDivElement | null) => {
    revertsRef.current = layer;
    cells.current.reverts = [];
  }, []);

  // Which lines lie on a full band, by 1-based line number: their numbers are drawn to be read on it.
  const taken = ticks?.checked;
  const changed = useMemo(() => {
    const flags = { old: new Uint8Array(oldCount + 1), new: new Uint8Array(newCount + 1) };
    changes.forEach((change, index) => {
      if (taken !== undefined && taken[index] !== true) return;
      flags.old.fill(1, change.oldStart + 1, change.oldEnd + 1);
      flags.new.fill(1, change.newStart + 1, change.newEnd + 1);
    });
    return flags;
  }, [changes, oldCount, newCount, taken]);

  useImperativeHandle(ref, () => ({
    draw(): void {
      const host = hostRef.current;
      const shapes = shapesRef.current;
      if (editors === null || host === null || shapes === null) return;
      const oldBy = editors.old.getScrollTop();
      const newBy = editors.new.getScrollTop();
      const height = host.clientHeight;
      const lineHeight = editors.new.getOption(monacoEditor.EditorOption.lineHeight);
      const seenOf = (span: Span): Span | null => {
        const seen = shifted(span, oldBy, newBy);
        const above = Math.max(seen.oldBottom, seen.newBottom) < -1;
        return above || Math.min(seen.oldTop, seen.newTop) > height + 1 ? null : seen;
      };
      // The folds' lines are one wave with the panes' strips: they are told their place in it as the gutter is.
      const phase = phaseFoldStrips(editors, widths.old + widths.divider + widths.new);
      let paths = '';
      geometry.current.folds.forEach((fold, index) => {
        const seen = seenOf(fold);
        if (seen === null) return;
        const weight = index === lit.current ? ' oh-band-diff__wave--lit' : '';
        paths += `<path class="oh-band-diff__wave${weight}" d="${wavePath(seen, widths, phase)}"/>`;
      });
      const boxes: TickCell[] = [];
      const marks: MarkCell[] = [];
      geometry.current.changes.forEach((span, index) => {
        const kind = kinds[index];
        const seen = seenOf(span);
        if (kind === undefined || seen === null) return;
        const checked = ticks?.checked[index] === true;
        const faded = ticks !== undefined && !checked;
        const tone = faded ? ' oh-band-diff__band--faded' : '';
        paths += `<path class="oh-band-diff__band oh-band-diff__band--${kind}${tone}" d="${bandPath(seen, widths)}"/>`;
        if (faded) {
          paths += `<path class="oh-band-diff__rim oh-band-diff__rim--${kind}" d="${bandRimPath(seen, widths)}"/>`;
        }
        // The box stands on the change's first new line; a change with no new line has it where its line would go.
        const boxTop = seen.newTop + (lineHeight - TICK.box) / 2;
        if (ticks !== undefined) boxes.push([index, boxTop, checked]);
        // The mark stands on the change's first old line, or where its line would go.
        if (reverts !== undefined) marks.push([index, seen.oldTop + (lineHeight - REVERT.mark) / 2]);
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
        place(layer, cells.current[side], lines, showNumber);
      };
      numbers(oldNumbersRef.current, 'old', oldCount, oldBy);
      numbers(newNumbersRef.current, 'new', newCount, newBy);

      if (ticksRef.current !== null) {
        place(ticksRef.current, cells.current.ticks, boxes, (cell, [change, top, checked]) => {
          cell.dataset.change = String(change);
          cell.style.transform = `translateY(${top}px)`;
          cell.setAttribute('role', 'checkbox');
          cell.setAttribute('aria-checked', String(checked));
          cell.title = ticks?.title ?? '';
        });
      }
      if (revertsRef.current !== null) {
        place(revertsRef.current, cells.current.reverts, marks, (cell, [change, top]) => {
          cell.dataset.change = String(change);
          cell.style.transform = `translateY(${top}px)`;
          cell.setAttribute('role', 'button');
          cell.setAttribute('aria-label', reverts?.title ?? '');
          cell.title = reverts?.title ?? '';
        });
      }
    },
  }));

  // A layer of hand-drawn cells hears the press for all of them: the change a pressed cell stands for.
  const pressed = (event: React.MouseEvent): number | null => {
    const cell = event.target instanceof HTMLElement ? event.target.closest('[data-change]') : null;
    const change = cell instanceof HTMLElement ? Number(cell.dataset.change) : Number.NaN;
    return Number.isNaN(change) ? null : change;
  };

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
      {ticks !== undefined && (
        // biome-ignore lint/a11y/noStaticElementInteractions: the boxes are drawn by hand into this layer, and it hears the press for all of them.
        // biome-ignore lint/a11y/useKeyWithClickEvents: a box is pressed with the pointer; the keys of the viewer step through the changes.
        <div
          ref={holdTicks}
          className="oh-band-diff__ticks"
          style={{ left: widths.old + widths.divider + widths.new - TICK.room, width: TICK.room }}
          onClick={(event) => {
            const change = pressed(event);
            if (change !== null) ticks.onToggle(change);
          }}
          data-testid="band-diff-ticks"
        />
      )}
      {reverts !== undefined && (
        // biome-ignore lint/a11y/noStaticElementInteractions: the marks are drawn by hand into this layer, and it hears the press for all of them.
        // biome-ignore lint/a11y/useKeyWithClickEvents: a mark is pressed with the pointer; the keys of the viewer step through the changes.
        <div
          ref={holdReverts}
          className="oh-band-diff__reverts"
          style={{ left: 0, width: REVERT.room }}
          onClick={(event) => {
            const change = pressed(event);
            if (change !== null) reverts.onRevert(change);
          }}
          data-testid="band-diff-reverts"
        />
      )}
    </div>
  );
};

export default BandGutter;
