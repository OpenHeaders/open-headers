/**
 * SectionRows — the body of an open section: its scroller, and the ONE
 * list it holds. A section is one flat list of rows whatever trees it
 * lists (Templates: the system rows, then the workspace's own; Specs:
 * the rules file's row, then the specs), so one window over one scroller
 * decides what is in the page.
 *
 * The list is a drag list where the section hands a drag config, a plain
 * one otherwise; a section with no row shows its empty state — none
 * under a live filter, where no row means no match.
 *
 * The scroller is held as the element it is, and the list is mounted
 * once it is in the page: a list reads its scroller in its first effect,
 * which runs before a ref of the element above it is set.
 */

import type React from 'react';
import { useMemo, useState, useSyncExternalStore } from 'react';
import type { TreeRow } from '../rows/tree-row';
import { TreeDnd } from '../tree-dnd/TreeDnd';
import type { TreeDndConfig } from '../tree-dnd/tree-dnd-config';
import { EmptySection, type SectionEmpty } from './EmptySection';
import type { ListFrame } from './list-frame';
import { PlainRows } from './PlainRows';
import type { SectionList } from './use-section-list';

interface SectionRowsProps {
  /** What every list of the view shares. */
  list: SectionList;
  rows: readonly TreeRow[];
  /** Absent or null for rows the person may not move, and for a tree no drag moves. */
  dndConfig?: TreeDndConfig | null;
  /** What the section says while it has no row; a section that always has one hands none. */
  empty?: SectionEmpty;
  /** Whether the body takes the room its view has left; false for one as tall as its rows. */
  fills?: boolean;
}

const SCROLLER: React.CSSProperties = { overflowY: 'auto', overscrollBehavior: 'none' };
const FILLING_SCROLLER: React.CSSProperties = { ...SCROLLER, flex: 1 };

export function SectionRows({
  list,
  rows,
  dndConfig = null,
  empty,
  fills = true,
}: SectionRowsProps): React.ReactElement {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const { reveal, renamingId } = list;
  const openMenus = useSyncExternalStore(list.openMenus.subscribe, list.openMenus.read);
  const frame = useMemo<ListFrame | null>(
    () =>
      scroller === null
        ? null
        : {
            scroller,
            reveal,
            pinnedIds: renamingId === null ? openMenus : new Set([...openMenus, renamingId]),
          },
    [scroller, reveal, renamingId, openMenus],
  );

  let body: React.ReactNode;
  if (rows.length === 0) {
    body = list.filterActive || empty === undefined ? null : <EmptySection empty={empty} />;
  } else if (frame === null) {
    body = null;
  } else if (dndConfig === null) {
    body = <PlainRows frame={frame} rows={rows} renderRow={list.renderRow} />;
  } else {
    body = (
      <TreeDnd
        frame={frame}
        nodes={rows}
        renderNode={list.renderRow}
        pillOf={list.pillOf}
        config={dndConfig}
        selectedIds={list.selectedIds}
        onMoved={list.clearSelection}
      />
    );
  }

  return (
    <div ref={setScroller} className="oh-scroll-topline" style={fills ? FILLING_SCROLLER : SCROLLER}>
      {body}
    </div>
  );
}
