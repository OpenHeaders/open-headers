/**
 * ParentGuide — the hovered row's parent guide, one line a list
 * (`parent-guide.ts`), in the indent guides' own classes: the hover of
 * the tree and the Appearance switch rule it as they rule those.
 *
 * The line is placed straight on its element, not through state: a hover
 * moves across hundreds of rows and draws nothing again. It is placed
 * again when the list under a resting pointer changes, and it yields to
 * a drag, which paints the guide of where the drop would land.
 */

import type React from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { type GuideRow, parentGuideLine, parentOfRow } from './parent-guide';

interface ParentGuideProps {
  /** The scroller the list stands in: the pointer is followed over it. */
  scroller: HTMLElement;
  rows: readonly GuideRow[];
  /** A drag is live in the list. */
  suspended?: boolean;
}

export function ParentGuide({ scroller, rows, suspended = false }: ParentGuideProps): React.ReactElement {
  const lineRef = useRef<HTMLSpanElement>(null);
  const now = useRef({ rows, suspended });
  now.current = { rows, suspended };
  /** The parent whose guide is lit. */
  const lit = useRef<string | null>(null);

  const light = useCallback((parentId: string | null): void => {
    const line = lineRef.current;
    if (line === null) return;
    const placed = parentId === null || now.current.suspended ? null : parentGuideLine(now.current.rows, parentId);
    lit.current = placed?.parentId ?? null;
    line.hidden = placed === null;
    if (placed === null) return;
    line.style.top = `${placed.top}px`;
    line.style.height = `${placed.height}px`;
    line.style.left = `${placed.left}px`;
  }, []);

  useEffect(() => {
    const onOver = (event: MouseEvent): void => {
      const row = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-item-id]') : null;
      const parentId = parentOfRow(now.current.rows, row?.dataset.itemId);
      if (parentId !== lit.current) light(parentId);
    };
    const onLeave = (): void => light(null);
    scroller.addEventListener('mouseover', onOver);
    scroller.addEventListener('mouseleave', onLeave);
    return () => {
      scroller.removeEventListener('mouseover', onOver);
      scroller.removeEventListener('mouseleave', onLeave);
    };
  }, [scroller, light]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: placed again for another list, and at a drag's start and end
  useLayoutEffect(() => {
    if (lit.current !== null) light(lit.current);
  }, [light, rows, suspended]);

  return (
    <span ref={lineRef} className="rules-sidebar-item-guide rules-sidebar-item-guide--parent" hidden aria-hidden />
  );
}
