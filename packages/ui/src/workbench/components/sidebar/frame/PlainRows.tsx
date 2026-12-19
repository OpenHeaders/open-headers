/**
 * PlainRows — a section's list where no row is moved by a drag: the
 * rows its scroller shows and the pinned ones (`pinned-rows.ts`), in one
 * box as tall as the list, with the list's parent guide.
 */

import type React from 'react';
import { rowPlacesOf } from '../rows/row-places';
import type { TreeRow } from '../rows/tree-row';
import { LANDING_SLOT } from '../tree-dnd/drag-display';
import type { ListFrame } from './list-frame';
import { ParentGuide } from './ParentGuide';
import { drawnRows, pinnedPlaces, rowSlotStyle, rowsBoxStyle, windowFirstPlace } from './pinned-rows';
import { useServeReveal } from './use-row-reveal';
import { useSectionWindow } from './use-section-window';

interface PlainRowsProps {
  frame: ListFrame;
  rows: readonly TreeRow[];
  renderRow: (row: TreeRow) => React.ReactNode;
}

export function PlainRows({ frame, rows, renderRow }: PlainRowsProps): React.ReactElement {
  const places = rowPlacesOf(rows);
  const held = useSectionWindow(frame.scroller, places.count);
  useServeReveal(frame.reveal, frame.scroller, rows, held);

  return (
    <div className="rules-sidebar-rows" style={rowsBoxStyle(places.count, held, windowFirstPlace(places, held))}>
      {drawnRows(null, held, pinnedPlaces(rows, frame.pinnedIds), places).map((drawn) => {
        if (drawn === LANDING_SLOT) return null;
        const row = rows[drawn.index];
        return (
          <div key={row.id} className="rules-sidebar-row-slot" style={rowSlotStyle(drawn.heldAt, row.places)}>
            {renderRow(row)}
          </div>
        );
      })}
      <ParentGuide scroller={frame.scroller} rows={rows} />
    </div>
  );
}
