/**
 * What a section hands the one list it holds, a drag list and a plain
 * one alike: the scroller the list is windowed under, the rows that stay
 * in the page wherever the window stands, and the frame's reveal door.
 *
 * The scroller is the element itself, in the page before the list is
 * mounted: a list reads it in its first effect, where a ref of the
 * element above it would not be set yet.
 */

import type { RowReveal } from './use-row-reveal';

export interface ListFrame {
  readonly scroller: HTMLElement;
  /** The row being renamed and the rows with an open menu; a drag list adds the row it grabbed. */
  readonly pinnedIds: ReadonlySet<string>;
  readonly reveal: RowReveal;
}
