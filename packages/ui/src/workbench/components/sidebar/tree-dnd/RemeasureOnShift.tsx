/**
 * RemeasureOnShift — measures the rows again after every placeholder
 * move, so the next collision reads the shifted layout: collapsing a
 * source slot and inserting the placeholder shifts the rows between
 * them by a row height, which dnd-kit's resize observers never see.
 * Mounted only while a drag is live.
 */

import { type UniqueIdentifier, useDndContext } from '@dnd-kit/core';
import { useLayoutEffect } from 'react';

interface RemeasureOnShiftProps {
  ids: UniqueIdentifier[];
  /** Where the placeholder sits; a new value is a shifted layout. */
  signature: string;
}

export function RemeasureOnShift({ ids, signature }: RemeasureOnShiftProps): null {
  const { measureDroppableContainers } = useDndContext();
  useLayoutEffect(() => {
    measureDroppableContainers(ids);
  }, [measureDroppableContainers, ids, signature]);
  return null;
}
