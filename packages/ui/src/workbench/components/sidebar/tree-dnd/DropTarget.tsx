/**
 * DropTarget — one row as a place the dragged rows can land. Mounted
 * only while a drag is live: the library keeps its drop targets in
 * state, so a row that registered itself at rest would write that state
 * every time it is drawn.
 */

import { useDroppable } from '@dnd-kit/core';
import type React from 'react';
import { useEffect } from 'react';

interface DropTargetProps {
  id: string;
  /** The row's own element — the box the pointer is read against. */
  element: React.RefObject<HTMLElement | null>;
}

export function DropTarget({ id, element }: DropTargetProps): null {
  const { setNodeRef } = useDroppable({ id });
  // After the commit's refs: a row drawn in the middle of a drag has its element by then.
  useEffect(() => {
    setNodeRef(element.current);
    return () => setNodeRef(null);
  }, [setNodeRef, element]);
  return null;
}
