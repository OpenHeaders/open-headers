/**
 * Whether a header's button has room beside the name the tab is known
 * by. The name keeps its room: a button that would cut it short is not
 * drawn there — its press stands in the header's menu instead — and is
 * drawn again once the name would stay whole with it back.
 *
 * `name` is the name's own element, cut short by itself where it has no
 * room, a child of the header's title; `button` is the button while it
 * is drawn. The header is read again whenever its title's room changes.
 */

import { type RefObject, useLayoutEffect, useRef, useState } from 'react';

/** The room a button takes among the header's: its own width and the gap before it. */
const GAP = 6;

export function useNameKeepsRoom(name: RefObject<HTMLElement | null>, button: RefObject<HTMLElement | null>): boolean {
  const [fits, setFits] = useState(true);
  const buttonRoom = useRef(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: read again once the button is drawn or taken away
  useLayoutEffect(() => {
    const title = name.current?.parentElement;
    if (!title) return;
    const judge = (): void => {
      const named = name.current;
      const first = title.firstElementChild;
      const last = title.lastElementChild;
      if (!named || !first || !last) return;
      const drawn = button.current;
      if (drawn !== null) {
        buttonRoom.current = drawn.getBoundingClientRect().width + GAP;
        if (named.scrollWidth > named.clientWidth) setFits(false);
        return;
      }
      const used = last.getBoundingClientRect().right - first.getBoundingClientRect().left;
      if (title.clientWidth - used >= buttonRoom.current) setFits(true);
    };
    judge();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(judge);
    watch.observe(title);
    if (name.current) watch.observe(name.current);
    return () => watch.disconnect();
  }, [name, button, fits]);

  return fits;
}
