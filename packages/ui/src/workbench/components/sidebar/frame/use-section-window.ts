/**
 * useSectionWindow — a list's window (`section-window.ts`) read off the
 * scroller its section hands it: before the first paint, at the
 * scroller's scroll and resize, and whenever the list's count of places
 * changes.
 *
 * A scroll is drawn INSIDE its event: left for a later task, the frame
 * painted between would show the rows of the position before under the
 * new one. A read that leaves the window where it was writes no state:
 * what was last read is held beside the state, so the list is not even
 * rendered for a scroll step that crosses no row's edge.
 *
 * The list holds this state, never a row: a row that mounts as the
 * window moves writes nothing.
 */

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  type PlaceWindow,
  placeWindow,
  type ScrollerView,
  samePlaceWindow,
  scrollerViewOf,
  UNREAD,
} from './section-window';

export interface SectionWindow extends PlaceWindow {
  /** Read the scroller again after moving it by hand — from an effect, where nothing is drawn inside the call. */
  readonly reread: () => void;
}

export function useSectionWindow(scroller: HTMLElement, places: number): SectionWindow {
  const [view, setView] = useState<ScrollerView>(UNREAD);
  /** What the state holds, readable where a read is made: every write of the state goes through `reread`. */
  const read = useRef(view);
  const counted = useRef(places);
  counted.current = places;

  const reread = useCallback(() => {
    const held = read.current;
    const next = scrollerViewOf(held, scroller.clientHeight, scroller.scrollTop);
    const unmoved =
      held.state === next.state &&
      samePlaceWindow(placeWindow(held, counted.current), placeWindow(next, counted.current));
    if (unmoved) return;
    read.current = next;
    setView(next);
  }, [scroller]);

  useLayoutEffect(() => {
    const onScroll = (): void => flushSync(reread);
    scroller.addEventListener('scroll', onScroll, { passive: true });
    const observer = new ResizeObserver(reread);
    observer.observe(scroller);
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, [scroller, reread]);

  // A list that grew or shrank is read again: the window a read left unmoved for the count before may not be this count's.
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again at every count of places
  useLayoutEffect(reread, [reread, places]);

  const { start, end, laid } = placeWindow(view, places);
  return useMemo(() => ({ start, end, laid, reread }), [start, end, laid, reread]);
}
