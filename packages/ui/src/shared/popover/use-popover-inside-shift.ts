/**
 * usePopoverInsideShift — how far a popover hung from a held place moves
 * sideways to stand inside what it is drawn in.
 *
 * A library popover hung by a corner from its place runs past the pane's
 * edge where the place is nearer that edge than the popover is wide: a
 * form opened from a row's last cell at a narrow page loses the starts of
 * its labels. The popovers placed by hand are kept inside their bounds
 * (`computeAnchoredPosition`); this gives one hung from a held place the
 * same, by the same margin.
 *
 * The caller draws its anchor moved by the shift, so the popover follows,
 * and moves the popover's arrow back by as much, so it stays on the
 * control. The shift is read from the PLACE, never from the control: a
 * list scrolled under an open popover leaves it where it opened.
 */

import { type RefObject, useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { VIEWPORT_PAD } from './popover-position';
import type { PopoverHeldPlace } from './use-popover-held-place';

/** The edge of its place a popover hangs by. */
export type PopoverHungBy = 'left' | 'right';

/**
 * The shift that puts a popover `popupWidth` wide, hung from `place` by
 * one edge, inside `room` — the width of what the place is measured in,
 * from `from`. Where the room is narrower than the popover its left edge
 * is the one kept in: what is read first stays in sight.
 */
export function popoverInsideShift(
  place: Pick<PopoverHeldPlace, 'left' | 'width'>,
  popupWidth: number,
  hungBy: PopoverHungBy,
  room: { from: number; width: number },
): number {
  const left = hungBy === 'right' ? place.left + place.width - popupWidth : place.left;
  const least = room.from + VIEWPORT_PAD;
  const most = room.from + room.width - VIEWPORT_PAD - popupWidth;
  return Math.max(least, Math.min(left, most)) - left;
}

interface Measured {
  popupWidth: number;
  from: number;
  width: number;
}

export function usePopoverInsideShift(opts: {
  /** `null` until the popover first opens. */
  place: PopoverHeldPlace | null;
  open: boolean;
  /** `null` for a popover that stands beside its place, not under or over it. */
  hungBy: PopoverHungBy | null;
  /** The library popover's handle: its popup is what is measured. */
  popoverRef: RefObject<{ popupElement?: HTMLElement } | null>;
  /** Something drawn inside the popup: once it is there the popup has a width. */
  content: HTMLElement | null;
}): number {
  const { place, open, hungBy, popoverRef, content } = opts;
  const [measured, setMeasured] = useState<Measured | null>(null);

  const measure = useCallback(() => {
    if (place === null) return;
    // A popup kept hidden has no width: the last one read stands.
    const popupWidth = popoverRef.current?.popupElement?.offsetWidth ?? 0;
    if (popupWidth === 0) return;
    const pane = place.container;
    const next: Measured = place.inPane
      ? { popupWidth, from: pane.scrollLeft, width: pane.clientWidth }
      : { popupWidth, from: 0, width: pane.ownerDocument.documentElement.clientWidth };
    setMeasured((held) =>
      held !== null && held.popupWidth === next.popupWidth && held.from === next.from && held.width === next.width
        ? held
        : next,
    );
  }, [place, popoverRef]);

  // As the popover opens, once its content is drawn, and when its place moved.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the content arriving is when the popup can be measured
  useLayoutEffect(() => {
    if (open) measure();
  }, [open, content, measure]);

  // A window resize changes the room, and the width of a popover sized by the page.
  useEffect(() => {
    if (!open) return;
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, measure]);

  if (place === null || hungBy === null || measured === null) return 0;
  return popoverInsideShift(place, measured.popupWidth, hungBy, { from: measured.from, width: measured.width });
}
