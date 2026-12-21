/**
 * Whether a line of names and the labels of the buttons after it fit side
 * by side in the row they share.
 *
 * The names scroll in the room the buttons leave. A label that does not fit
 * is drawn at no width, never taken out, so its own width is read in either
 * state: the answer is the same whichever way the buttons are drawn, and
 * cannot turn on itself.
 *
 * Read in a layout effect, before the first paint, and again when the
 * names' room changes or `dep` does (the names or the labels themselves).
 */

import { type RefObject, useLayoutEffect, useRef, useState } from 'react';

export const ACTION_LABEL_CLASS = 'dt-detail-action-label';

export function useLabelsFit<T extends HTMLElement>(
  namesRef: RefObject<HTMLElement | null>,
  dep: unknown,
): { ref: RefObject<T | null>; fits: boolean } {
  const ref = useRef<T | null>(null);
  const [fits, setFits] = useState(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `dep` stands for what is drawn in the two elements
  useLayoutEffect(() => {
    const names = namesRef.current;
    const buttons = ref.current;
    if (!names || !buttons) return;
    const measure = (): void => {
      const first = names.firstElementChild;
      const last = names.lastElementChild;
      const namesWidth = first && last ? last.getBoundingClientRect().right - first.getBoundingClientRect().left : 0;
      let labelsHeld = 0;
      for (const label of buttons.querySelectorAll<HTMLElement>(`.${ACTION_LABEL_CLASS}`)) {
        labelsHeld += label.scrollWidth - label.clientWidth;
      }
      setFits(namesWidth + labelsHeld <= names.clientWidth + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(names);
    return () => observer.disconnect();
  }, [namesRef, dep]);
  return { ref, fits };
}
