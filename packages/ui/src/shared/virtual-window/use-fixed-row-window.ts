/**
 * useFixedRowWindow — the window over rows of one height
 * (`fixed-rows.ts`) read off a scroller: the rows to mount and where to
 * draw them, and the rows the viewport itself shows, re-made on scroll
 * and on the scroller's resize, and the scroll position that brings a
 * row into view from where it stands.
 *
 * A scroll is drawn INSIDE its event. React leaves a scroll event's
 * update for a later task, and the frame painted between would show the
 * rows of the position before under the new one — none of them after a
 * jump of the scrollbar.
 *
 * The height the engine gave the spacer is read back from the scroller
 * every time, so an engine that clamps lower than the one asked for is
 * followed, not assumed. A scroller with no height yet (an unlaid-out
 * mount, jsdom) mounts the list's first rows, and has them all in view.
 * A row's open block, measured by its caller, stands the rows after it
 * that much lower (`FixedRowOpen`).
 */

import { type RefObject, useCallback, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  computeFixedRowWindow,
  type FixedRowGeometry,
  type FixedRowOpen,
  type FixedRowWindow,
  fixedRowListPx,
  fixedRowSpacerPx,
  scrollTopForRow,
  visibleFixedRows,
} from './fixed-rows';

/** Rows mounted while the scroller has no height yet. */
const UNLAID_ROWS = 200;

/** The rows the viewport itself shows: `[first, last]`, both inclusive. */
interface FixedRowsInView {
  first: number;
  last: number;
}

interface Measured {
  rowWindow: FixedRowWindow;
  inView: FixedRowsInView;
  viewportPx: number;
}

const NOTHING_MEASURED: Measured = {
  rowWindow: { start: 0, end: 0, offsetPx: 0 },
  inView: { first: 0, last: -1 },
  viewportPx: 0,
};

const sameMeasure = (a: Measured, b: Measured): boolean =>
  a.rowWindow.start === b.rowWindow.start &&
  a.rowWindow.end === b.rowWindow.end &&
  a.rowWindow.offsetPx === b.rowWindow.offsetPx &&
  a.inView.first === b.inView.first &&
  a.inView.last === b.inView.last &&
  a.viewportPx === b.viewportPx;

export interface FixedRowWindowApi extends FixedRowWindow {
  /** The rows the viewport shows — no overscan. */
  inView: FixedRowsInView;
  /** The scroller's own height as it was measured; 0 before it is laid out. */
  viewportPx: number;
  /** Scroll handler for the list container (chain with the caller's): the window is drawn before it returns. */
  onScroll: () => void;
  /** Read the scroller again after moving it by hand — from an effect, where nothing is drawn inside the call. */
  remeasure: () => void;
  /** The spacer's height to give the scroller's content. */
  spacerPx: number;
  /** The scroll position that brings a row into view from where the scroller stands; null before it is laid out. */
  scrollTopFor: (row: number, align: 'center' | 'nearest') => number | null;
}

export function useFixedRowWindow(
  ref: RefObject<HTMLElement | null>,
  count: number,
  rowPx: number,
  open: FixedRowOpen | null = null,
): FixedRowWindowApi {
  const [measured, setMeasured] = useState<Measured>(NOTHING_MEASURED);
  // The open block as two numbers, so the window is made again when it moves or grows, never for a new object alone.
  const openRow = open?.row ?? -1;
  const openPx = open?.px ?? 0;
  const spacerPx = fixedRowSpacerPx(count, rowPx, openRow < 0 ? null : { row: openRow, px: openPx });

  const geometryOf = useCallback(
    (el: HTMLElement): FixedRowGeometry => {
      const block = openRow < 0 ? null : { row: openRow, px: openPx };
      return {
        count,
        rowPx,
        viewportPx: el.clientHeight,
        // What the engine gave the spacer — less than asked where its own clamp is lower.
        heightPx: Math.min(el.scrollHeight, fixedRowListPx(count, rowPx, block)),
        open: block,
      };
    },
    [count, rowPx, openRow, openPx],
  );

  const recompute = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    let next: Measured;
    if (el.clientHeight === 0) {
      const end = Math.min(count, UNLAID_ROWS);
      next = { rowWindow: { start: 0, end, offsetPx: 0 }, inView: { first: 0, last: end - 1 }, viewportPx: 0 };
    } else {
      const geometry = geometryOf(el);
      next = {
        rowWindow: computeFixedRowWindow(geometry, el.scrollTop),
        inView: visibleFixedRows(geometry, el.scrollTop),
        viewportPx: geometry.viewportPx,
      };
    }
    setMeasured((prev) => (sameMeasure(prev, next) ? prev : next));
  }, [ref, count, geometryOf]);

  // Measured before paint, so the first populated frame is already windowed; the observer tracks the pane's resizes.
  useLayoutEffect(() => {
    recompute();
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => recompute());
    observer.observe(el);
    return () => observer.disconnect();
  }, [recompute, ref]);

  const scrollTopFor = useCallback(
    (row: number, align: 'center' | 'nearest'): number | null => {
      const el = ref.current;
      if (!el || el.clientHeight === 0) return null;
      return scrollTopForRow(geometryOf(el), row, align, el.scrollTop);
    },
    [ref, geometryOf],
  );

  const onScroll = useCallback(() => flushSync(recompute), [recompute]);

  return {
    ...measured.rowWindow,
    inView: measured.inView,
    viewportPx: measured.viewportPx,
    onScroll,
    remeasure: recompute,
    spacerPx,
    scrollTopFor,
  };
}
