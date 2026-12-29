/**
 * One pane carries the other.
 *
 * The pane the user scrolls leads: the other is set to the place that
 * matches a point a third down the leading pane, through the changes
 * (`transferOffset`), and follows sideways one for one. A move made by
 * the carry is not carried back. With the carry off each pane scrolls
 * alone. Every scroll, led or carried, asks the gutter to draw.
 */

import type * as monaco from 'monaco-editor';
import { editor as monacoEditor } from 'monaco-editor/esm/vs/editor/edcore.main';
import { type RefObject, useEffect } from 'react';
import { type Side, transferOffset } from '../model/scroll-map';
import type { BandEditors } from './use-band-editors';
import type { BandGeometry } from './use-band-geometry';

/** How far down the leading pane the two sides are held level. */
export const CARRY_ANCHOR = 1 / 3;

export interface BandScrollArgs {
  editors: BandEditors | null;
  geometry: RefObject<BandGeometry>;
  sync: boolean;
  onScroll: () => void;
}

export function useBandScroll({ editors, geometry, sync, onScroll }: BandScrollArgs): void {
  useEffect(() => {
    if (editors === null) return;
    let carrying = false;
    const lead =
      (side: Side) =>
      (event: monaco.IScrollEvent): void => {
        if (sync && !carrying) {
          const own = editors[side];
          const other = editors[side === 'old' ? 'new' : 'old'];
          carrying = true;
          try {
            if (event.scrollTopChanged) {
              const anchor = own.getLayoutInfo().height * CARRY_ANCHOR;
              const { changes, oldEnd, newEnd } = geometry.current;
              const top = transferOffset(changes, oldEnd, newEnd, event.scrollTop + anchor, side) - anchor;
              other.setScrollTop(Math.max(0, top), monacoEditor.ScrollType.Immediate);
            }
            if (event.scrollLeftChanged) other.setScrollLeft(event.scrollLeft, monacoEditor.ScrollType.Immediate);
          } finally {
            carrying = false;
          }
        }
        onScroll();
      };
    const subscriptions = [editors.old.onDidScrollChange(lead('old')), editors.new.onDidScrollChange(lead('new'))];
    return () => {
      for (const subscription of subscriptions) subscription.dispose();
    };
  }, [editors, geometry, sync, onScroll]);
}
