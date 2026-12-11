/**
 * usePopoverHeldPlace — the place a popover opened from, held while the
 * control that opened it scrolls away.
 *
 * A library popover hangs from its trigger and follows every scroll of
 * the lists the trigger sits in: a form opened from a row rides with the
 * row, over whatever the list scrolls under, and stays open with its row
 * out of sight. An editor a person types into is hung from a PLACE
 * instead — the control's box as it was when the editor opened — so it
 * stays where it opened while the list scrolls under it, as the rule
 * quick editor does (`usePopoverPlacement`, `trackScroll: false`).
 *
 * The caller draws an anchor at the place (a box of the control's size,
 * inside the popover's container, outside the list) and hangs the
 * popover from that. `take` reads the place as the popover opens. A
 * window resize moves what the control sits in, so the place is read
 * again then — while the control is in sight; a control scrolled out of
 * its list has no place to give, and the held one stands.
 */

import { type RefObject, useCallback, useEffect, useState } from 'react';

export interface PopoverHeldPlace {
  /** What the anchor is drawn in — the popover's own container. */
  container: HTMLElement;
  /** The container is a positioned pane: the box is measured from its
   *  corner. Without one the box is the viewport's. */
  inPane: boolean;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Whether an element's box is in sight: it has one, and no ancestor
 *  that clips its overflow has scrolled it out. */
function inSight(el: HTMLElement): boolean {
  const box = el.getBoundingClientRect();
  if (box.width === 0 && box.height === 0) return false;
  for (let parent = el.parentElement; parent !== null; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
    const clip = parent.getBoundingClientRect();
    if (box.bottom <= clip.top || box.top >= clip.bottom || box.right <= clip.left || box.left >= clip.right) {
      return false;
    }
  }
  return true;
}

function placeOf(control: HTMLElement, pane: HTMLElement | null): PopoverHeldPlace {
  const box = control.getBoundingClientRect();
  if (pane === null) {
    return {
      container: control.ownerDocument.body,
      inPane: false,
      left: box.left,
      top: box.top,
      width: box.width,
      height: box.height,
    };
  }
  const origin = pane.getBoundingClientRect();
  return {
    container: pane,
    inPane: true,
    left: box.left - origin.left - pane.clientLeft + pane.scrollLeft,
    top: box.top - origin.top - pane.clientTop + pane.scrollTop,
    width: box.width,
    height: box.height,
  };
}

function samePlace(a: PopoverHeldPlace, b: PopoverHeldPlace): boolean {
  return (
    a.container === b.container && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height
  );
}

export function usePopoverHeldPlace<T extends HTMLElement>(opts: {
  /** The control the popover opens from. */
  controlRef: RefObject<T | null>;
  open: boolean;
  /** The positioned pane the popover is drawn in, found from the
   *  control; `null` where the surface has none. */
  paneOf: ((control: HTMLElement) => HTMLElement | null) | null;
}): {
  /** `null` until the popover first opens. */
  place: PopoverHeldPlace | null;
  /** Read the place from the control — as the popover opens. */
  take: () => void;
} {
  const { controlRef, open, paneOf } = opts;
  const [place, setPlace] = useState<PopoverHeldPlace | null>(null);

  const read = useCallback((): PopoverHeldPlace | null => {
    const control = controlRef.current;
    if (control === null) return null;
    return placeOf(control, paneOf?.(control) ?? null);
  }, [controlRef, paneOf]);

  const take = useCallback(() => {
    const next = read();
    if (next !== null) setPlace((held) => (held !== null && samePlace(held, next) ? held : next));
  }, [read]);

  useEffect(() => {
    if (!open) return;
    const onResize = (): void => {
      const control = controlRef.current;
      if (control !== null && inSight(control)) take();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open, controlRef, take]);

  return { place, take };
}
