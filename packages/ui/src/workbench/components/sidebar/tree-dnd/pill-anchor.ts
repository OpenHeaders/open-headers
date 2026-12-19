/**
 * pill-anchor — where the overlay pill hangs while a row is dragged:
 * off the pointer, not off the grabbed row.
 */

import type { Modifier } from '@dnd-kit/core';
import { getEventCoordinates } from '@dnd-kit/utilities';

/** Where the cursor sits inside the overlay pill, as a fraction of its width. */
const PILL_CURSOR_INSET = 0.2;

/**
 * The overlay starts at the grabbed row's rect, so the grab offset
 * inside that rect is what the pill must give back, then the pill's own
 * anchor: the cursor a fifth of the way in, centred vertically.
 */
const anchorPillToCursor: Modifier = ({ activatorEvent, draggingNodeRect, transform }) => {
  if (!draggingNodeRect || !activatorEvent) return transform;
  const grab = getEventCoordinates(activatorEvent);
  if (!grab) return transform;
  return {
    ...transform,
    x: transform.x + (grab.x - draggingNodeRect.left) - draggingNodeRect.width * PILL_CURSOR_INSET,
    y: transform.y + (grab.y - draggingNodeRect.top) - draggingNodeRect.height / 2,
  };
};

export const PILL_MODIFIERS: Modifier[] = [anchorPillToCursor];
