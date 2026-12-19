/**
 * use-row-reveal — the one door a row is brought into view through.
 *
 * A key that moves the cursor, a tab that goes in front, a search that
 * lands on a match: each ASKS for a row by its id and knows nothing of
 * where the row is. The frame holds one ask. The list that holds the row
 * serves it — at once where the row is listed, at the commit that lists
 * it otherwise (a section that unfolds for it, a folder opened above it)
 * — by moving its own scroller the least that shows the row, from the
 * row's place in the list: the row need not be in the page.
 *
 * A newer ask takes the place of one not yet served, and an ask is let
 * go when what it was made for is over (`drop`).
 */

import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { rowPlaces } from '../rows/row-index';
import { type Placed, rowPlacesOf } from '../rows/row-places';
import { scrollTopToShow } from './section-window';
import type { SectionWindow } from './use-section-window';

export interface RevealAsk {
  readonly id: string;
}

export interface RowReveal {
  /** Ask for a row to be brought into view. */
  readonly ask: (id: string) => void;
  /** Let an ask not yet served go. */
  readonly drop: () => void;
  /** A list has brought the row of `ask` into view. */
  readonly served: (ask: RevealAsk) => void;
  readonly subscribe: (tell: () => void) => () => void;
  readonly read: () => RevealAsk | null;
}

export function createRowReveal(): RowReveal {
  let current: RevealAsk | null = null;
  const told = new Set<() => void>();
  const hold = (next: RevealAsk | null): void => {
    if (current === next) return;
    current = next;
    for (const tell of [...told]) tell();
  };
  return {
    ask: (id) => hold({ id }),
    drop: () => hold(null),
    served: (ask) => {
      if (current === ask) hold(null);
    },
    subscribe: (tell) => {
      told.add(tell);
      return () => {
        told.delete(tell);
      };
    },
    read: () => current,
  };
}

/** The frame's one ask, made with the frame. */
export function useRowReveal(): RowReveal {
  return useState(createRowReveal)[0];
}

/** Serves the frame's ask where `rows` hold its row: the list's part of the door. */
export function useServeReveal(
  reveal: RowReveal,
  scroller: HTMLElement,
  rows: readonly ({ readonly id: string } & Placed)[],
  shown: SectionWindow,
): void {
  const ask = useSyncExternalStore(reveal.subscribe, reveal.read);
  useLayoutEffect(() => {
    // A scroller with no height shows no place: the ask waits for it.
    if (ask === null || !shown.laid) return;
    const at = rowPlaces(rows).get(ask.id);
    if (at === undefined) return;
    reveal.served(ask);
    const places = rowPlacesOf(rows);
    const top = scrollTopToShow(places.count, places.firstPlaceOf(at), scroller.clientHeight, scroller.scrollTop);
    if (top === scroller.scrollTop) return;
    scroller.scrollTop = top;
    shown.reread();
  }, [ask, reveal, scroller, rows, shown]);
}
