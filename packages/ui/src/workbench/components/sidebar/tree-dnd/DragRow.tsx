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
import { rowSlotStyle } from '../frame/pinned-rows';
import type { SourceSlot } from './use-tree-drag';

interface DragRowProps {
  id: string;
  children: React.ReactNode;
  /** The row would receive the drop inside it. */
  receiving: boolean;
  /** A travelling row: its slot stays as a dashed placeholder, or collapses once a landing spot is live. */
  source: SourceSlot;
  placeholderStyle: React.CSSProperties;
  /** Where the row is held outside the list's window (`pinned-rows.ts`); absent for a row the window holds. */
  heldAt?: number | null;
}

export function DragRow({
  id,
  children,
  receiving,
  source,
  placeholderStyle,
  heldAt,
}: DragRowProps): React.ReactElement {
  const { attributes, listeners, setNodeRef } = useDraggable({ id });
  const slot = rowSlotStyle(source === 'collapsed' ? null : heldAt);
  const style: React.CSSProperties =
    source === 'placeholder'
      ? { ...placeholderStyle, ...slot, borderRadius: 4, margin: '0 4px' }
      : receiving
        ? { ...slot, background: 'var(--ant-color-primary-bg)' }
        : slot;

  return (
    <div ref={setNodeRef} className="tree-dnd-row" style={style} {...attributes} {...listeners}>
      <div style={source === 'placeholder' ? { visibility: 'hidden' } : undefined}>{children}</div>
    </div>
  );
}
