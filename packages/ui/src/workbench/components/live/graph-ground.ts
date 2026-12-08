/**
 * The ground of the workflow graph's pane (the workflow runs plan,
 * Decisions log, S88): a field of dots that moves with a pan and spreads
 * with a zoom, so the pane reads as a surface that goes on past its
 * edges. Pure.
 *
 * Zoomed out, the dots would crowd: the field then keeps every second
 * dot, and every second of those, for as long as they stand closer than
 * they should.
 */

import type { Point } from './graph-minimap';

/** The dots' distance in the graph's own units, at rest. */
export const GROUND_STEP = 20;
/** The least two dots stand apart on the screen. */
const LEAST_GAP = 10;
const DOT_RADIUS = 1;

/** How far apart the dots are drawn, in screen pixels, at a scale. */
export function groundGapAt(scale: number): number {
  let gap = GROUND_STEP * scale;
  // A scale of nothing draws no graph: the field keeps its rest gap rather than double for ever.
  if (!(gap > 0)) return GROUND_STEP;
  while (gap < LEAST_GAP) gap *= 2;
  return gap;
}

/** The pane's own style for the field under a view: one dot, repeated from where the graph's origin stands. */
export function groundStyleOf(view: Point & { scale: number }): {
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
} {
  const gap = groundGapAt(view.scale);
  return {
    backgroundImage: `radial-gradient(circle at ${DOT_RADIUS}px ${DOT_RADIUS}px, var(--oh-wf-ground-dot) ${DOT_RADIUS}px, transparent ${DOT_RADIUS + 0.5}px)`,
    backgroundSize: `${gap}px ${gap}px`,
    // The dot is drawn a radius in from its tile's corner: the tile starts that much before the origin.
    backgroundPosition: `${view.x - DOT_RADIUS}px ${view.y - DOT_RADIUS}px`,
  };
}
