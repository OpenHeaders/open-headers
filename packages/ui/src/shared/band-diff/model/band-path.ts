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
