/**
 * DragRow — one row of the tree as a drag source, and for the length of
 * a drag a drop target too.
 *
 * The whole row is the drag surface: the pointer sensor's distance
 * constraint keeps clicks and double-clicks on the row body from
 * starting a drag.
 */

import { useDraggable } from '@dnd-kit/core';
import type React from 'react';
import { DropTarget } from './DropTarget';
import type { SourceSlot } from './use-tree-drag';

interface DragRowProps {
  id: string;
  children: React.ReactNode;
  /** A drag is live in the row's tree. */
  dragging: boolean;
  /** The row would receive the drop inside it. */
  receiving: boolean;
  /** A travelling row: its slot stays as a dashed placeholder, or collapses once a landing spot is live. */
  source: SourceSlot;
  placeholderStyle: React.CSSProperties;
}

export function DragRow({
  id,
  children,
  dragging,
  receiving,
  source,
  placeholderStyle,
}: DragRowProps): React.ReactElement {
  const { attributes, listeners, setNodeRef, node } = useDraggable({ id });
  const style: React.CSSProperties | undefined =
    source === 'collapsed'
      ? { display: 'none' }
      : source === 'placeholder'
        ? { ...placeholderStyle, borderRadius: 4, margin: '0 4px' }
        : receiving
          ? { background: 'var(--ant-color-primary-bg)' }
          : undefined;

  return (
    <div ref={setNodeRef} className="tree-dnd-row" style={style} {...attributes} {...listeners}>
      <div style={source === 'placeholder' ? { visibility: 'hidden' } : undefined}>{children}</div>
      {dragging ? <DropTarget id={id} element={node} /> : null}
    </div>
  );
}
