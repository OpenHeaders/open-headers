/**
 * pointer-collision — the row under the pointer while a row is dragged.
 *
 * The collision rect is the pointer point, not the overlay pill's box
 * (measured once at mount with the translate already applied by then).
 * The pointer's y and the row's band rect ride on each collision: the
 * move callback reads the target from here, not from its `over` —
 * dnd-kit hands the callback the over of the previous render, one move
 * behind the pointer.
 */

import { type Collision, type CollisionDetection, closestCenter } from '@dnd-kit/core';
import type { RowRect } from './tree-dnd-zone';

/** Closest row centre to the pointer point. */
export const pointerClosestCenter: CollisionDetection = (args) => {
  const { pointerCoordinates, droppableRects } = args;
  if (!pointerCoordinates) return closestCenter(args);
  const { x, y } = pointerCoordinates;
  const collisions = closestCenter({
    ...args,
    collisionRect: { top: y, bottom: y, left: x, right: x, width: 0, height: 0 },
  });
  return collisions.map((c) => {
    const rect = droppableRects.get(c.id);
    return { ...c, data: { ...c.data, pointerY: y, top: rect?.top, height: rect?.height } };
  });
};

export interface CollisionHit {
  id: string;
  pointerY: number;
  rect: RowRect;
}

export function collisionHit(collisions: Collision[] | null): CollisionHit | null {
  const first = collisions?.[0];
  if (!first) return null;
  const { pointerY, top, height } = first.data ?? {};
  if (typeof pointerY !== 'number' || typeof top !== 'number' || typeof height !== 'number') return null;
  return { id: String(first.id), pointerY, rect: { top, height } };
}

/**
 * A different row takes the landing spot over only once the pointer
 * is this far inside it. At a row edge the two rows can name spots
 * rows apart (into a container lands right under its row; before its
 * first child's own subtree end lands rows below), and a resting
 * hand's tremor would toggle them.
 */
const EDGE_HYSTERESIS = 3;

export function insideRow(hit: CollisionHit): boolean {
  const { pointerY, rect } = hit;
  return pointerY - rect.top >= EDGE_HYSTERESIS && rect.top + rect.height - pointerY >= EDGE_HYSTERESIS;
}
