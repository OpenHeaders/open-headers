/**
 * DragRow — one row of the tree as a drag source, at the tree's one row
 * height. It is no place to land: where a dragged row lands is read off
 * the list (`pointer-row.ts`), so a row registers nothing and is never
 * measured.
 *
 * The whole row is the drag surface: the pointer sensor's distance
 * constraint keeps clicks and double-clicks on the row body from
 * starting a drag.
 */

import { useDraggable } from '@dnd-kit/core';
import type React from 'react';
import { ROW_HEIGHT } from '../tree-geometry';
import type { SourceSlot } from './use-tree-drag';

interface DragRowProps {
  id: string;
  children: React.ReactNode;
  /** The row would receive the drop inside it. */
  receiving: boolean;
  /** A travelling row: its slot stays as a dashed placeholder, or collapses once a landing spot is live. */
  source: SourceSlot;
  placeholderStyle: React.CSSProperties;
}

export function DragRow({ id, children, receiving, source, placeholderStyle }: DragRowProps): React.ReactElement {
  const { attributes, listeners, setNodeRef } = useDraggable({ id });
  const style: React.CSSProperties =
    source === 'collapsed'
      ? { display: 'none' }
      : source === 'placeholder'
        ? { ...placeholderStyle, height: ROW_HEIGHT, borderRadius: 4, margin: '0 4px' }
        : receiving
          ? { height: ROW_HEIGHT, background: 'var(--ant-color-primary-bg)' }
          : { height: ROW_HEIGHT };

  return (
    <div ref={setNodeRef} className="tree-dnd-row" style={style} {...attributes} {...listeners}>
      <div style={source === 'placeholder' ? { visibility: 'hidden' } : undefined}>{children}</div>
    </div>
  );
}
