/**
 * useTopBarFit — measures the top bar and answers the face its contents
 * fit (`topBarFit`). Every width is read as the contents stand at full
 * size, whatever face is drawn — the title stays measurable while it is
 * out of the row — so the answer never depends on the answer before it.
 * Re-read when the bar, either group or the title changes size.
 */

import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { type TopBarFit, type TopBarMeasure, topBarFit } from './top-bar-fit';

export interface TopBarFitRefs {
  bar: RefObject<HTMLDivElement | null>;
  left: RefObject<HTMLDivElement | null>;
  title: RefObject<HTMLSpanElement | null>;
  right: RefObject<HTMLDivElement | null>;
}

const px = (value: string): number => Number.parseFloat(value) || 0;

/** A group's width at its contents' own size, however the row has sized the group itself. */
function contentWidth(group: HTMLElement): number {
  const style = getComputedStyle(group);
  let start = Number.POSITIVE_INFINITY;
  let end = Number.NEGATIVE_INFINITY;
  for (const child of Array.from(group.children)) {
    const box = child.getBoundingClientRect();
    if (box.width === 0) continue;
    start = Math.min(start, box.left);
    end = Math.max(end, box.right);
  }
  return px(style.paddingLeft) + px(style.paddingRight) + (end > start ? end - start : 0);
}

function measureTopBar(
  bar: HTMLElement,
  left: HTMLElement,
  title: HTMLElement,
  right: HTMLElement,
): TopBarMeasure | null {
  const first = bar.firstElementChild;
  const last = bar.lastElementChild;
  if (first === null || last === null) return null;
  const barStyle = getComputedStyle(bar);
  const gap = px(getComputedStyle(left).columnGap);
  const titleWidth = title.getBoundingClientRect().width + gap;
  const titleInRow = getComputedStyle(title).position !== 'absolute';
  return {
    available: bar.clientWidth - px(barStyle.paddingLeft) - px(barStyle.paddingRight),
    rails: first.getBoundingClientRect().width + last.getBoundingClientRect().width,
    left: left.getBoundingClientRect().width - (titleInRow ? titleWidth : 0),
    title: titleWidth,
    right: contentWidth(right),
  };
}

export function useTopBarFit(): { fit: TopBarFit; refs: TopBarFitRefs } {
  const bar = useRef<HTMLDivElement | null>(null);
  const left = useRef<HTMLDivElement | null>(null);
  const title = useRef<HTMLSpanElement | null>(null);
  const right = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState<TopBarFit>('full');

  useLayoutEffect(() => {
    const barEl = bar.current;
    const leftEl = left.current;
    const titleEl = title.current;
    const rightEl = right.current;
    if (barEl === null || leftEl === null || titleEl === null || rightEl === null) return;
    const read = (): void => {
      const measure = measureTopBar(barEl, leftEl, titleEl, rightEl);
      if (measure !== null) setFit(topBarFit(measure));
    };
    read();
    const observer = new ResizeObserver(read);
    for (const el of [barEl, leftEl, titleEl, rightEl]) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { fit, refs: { bar, left, title, right } };
}
