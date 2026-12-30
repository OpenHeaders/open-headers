/**
 * The shape that joins one change, or one fold, across the gutter between
 * the two panes.
 */

import type { Span } from './scroll-map';

/** The gutter between the panes: the old side's numbers, the divider, the new side's numbers. */
export interface GutterWidths {
  old: number;
  divider: number;
  new: number;
}

/**
 * The closed shape of one span across the gutter, in gutter pixels: level
 * over each number column, an S-curve across the divider. A side with
 * nothing keeps a mouth of one pixel, so the shape ends on a line.
 */
export function bandPath(span: Span, widths: GutterWidths): string {
  const oldBottom = Math.max(span.oldBottom, span.oldTop + 1);
  const newBottom = Math.max(span.newBottom, span.newTop + 1);
  const left = widths.old;
  const right = widths.old + widths.divider;
  const end = right + widths.new;
  const mid = (left + right) / 2;
  return (
    `M0,${span.oldTop}H${left}C${mid},${span.oldTop} ${mid},${span.newTop} ${right},${span.newTop}H${end}` +
    `V${newBottom}H${right}C${mid},${newBottom} ${mid},${oldBottom} ${left},${oldBottom}H0Z`
  );
}

/**
 * The two long edges of that shape, its top and its bottom, as open
 * lines: each lies half a pixel inside the shape, so a stroke of one
 * pixel covers the shape's own first and last row.
 */
export function bandRimPath(span: Span, widths: GutterWidths): string {
  const oldBottom = Math.max(span.oldBottom, span.oldTop + 1);
  const newBottom = Math.max(span.newBottom, span.newTop + 1);
  const left = widths.old;
  const right = widths.old + widths.divider;
  const end = right + widths.new;
  const mid = (left + right) / 2;
  const edge = (from: number, to: number): string =>
    `M0,${from}H${left}C${mid},${from} ${mid},${to} ${right},${to}H${end}`;
  return edge(span.oldTop + 0.5, span.newTop + 0.5) + edge(oldBottom - 0.5, newBottom - 0.5);
}

/** One wave of a fold's line, in pixels: its length, how far it rises, and how finely it is drawn. */
export const WAVE = { length: 16, rise: 3, step: 2 };

/**
 * The wavy line of one fold across the gutter: along the middle of the
 * fold's strip on each side, level over each number column and eased
 * from one side's height to the other's across the divider. `phase` is
 * how far along the viewer's one wave the gutter starts, so the line runs
 * on from the old pane's strip and into the new pane's.
 */
export function wavePath(span: Span, widths: GutterWidths, phase = 0): string {
  const left = widths.old;
  const right = left + widths.divider;
  const end = right + widths.new;
  const from = (span.oldTop + span.oldBottom) / 2;
  const to = (span.newTop + span.newBottom) / 2;
  const point = (x: number): string => {
    const across = Math.min(1, Math.max(0, (x - left) / widths.divider));
    const eased = across * across * (3 - 2 * across);
    const y = from + (to - from) * eased - WAVE.rise * Math.sin(((x + phase) / WAVE.length) * 2 * Math.PI);
    return `${x},${Math.round(y * 10) / 10}`;
  };
  let path = `M${point(0)}`;
  for (let x = WAVE.step; x < end; x += WAVE.step) path += `L${point(x)}`;
  return `${path}L${point(end)}`;
}
