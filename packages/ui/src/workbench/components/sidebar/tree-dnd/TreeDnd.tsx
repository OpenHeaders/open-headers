/**
 * TreeDnd — wraps a flat sidebar `TreeNode[]` with dnd-kit so every
 * row of ONE tree moves by drag: folders (reorder, re-parent, sibling
 * insert across parents), leaves (reorder among siblings, into a
 * folder or collection), collections (reorder on the tree's roots).
 * Rows of other trees, response examples, drafts and system rows are
 * neither sources nor targets. Dragging a row that belongs to the
 * sidebar's multi-selection moves the whole selection (its tree's
 * participants, in visible order).
 *
 * Feedback follows the editor tab strip's placeholder contract: at the
 * grab each moving row's slot becomes an empty dashed placeholder (a
 * moving folder's subtree collapses under it) and the DragOverlay pill
 * carries the content, hanging off the pointer. Once the pointer
 * reaches a spot the drop would land in, the placeholder moves there —
 * the source slots collapse and the dashed row renders at the landing
 * spot (at the row's own depth beside a sibling, or one deeper right
 * under a container row, where the pointer is) — and the landing
 * parent's indent guide turns primary from its first child row down to
 * it. A container row that would receive the drop is tinted as well.
 * Sibling rows never slide — the zone math reads the pointer, not a
 * sorted preview. The source rows stay in layout until the first
 * landing spot (dnd-kit measures the active row right after the start
 * commit and positions the overlay from that rect — a hidden row would
 * measure as nothing).
 *
 * The layer is bound to a drag, not to the list. At rest a row is a
 * drag source and nothing more: no row is measured, no drop target is
 * registered, nothing is observed, and the layer writes no state — a
 * rebuilt list costs the one commit that draws it. The drop targets,
 * their measuring and the re-measure after each placeholder move exist
 * from the grab to the drop.
 *
 * The composition only: the drag's state lives in `use-tree-drag.ts`,
 * the row under the pointer in `pointer-collision.ts`, the band a row
 * offers in `row-zone.ts` and `tree-dnd-zone.ts`, placement math in
 * `tree-dnd-placement.ts`, the placeholder and guide spots in
 * `tree-dnd-feedback.ts`, id resolution in `tree-dnd-ids.ts`, key math
 * in `tree-dnd-helpers.ts`. A drop resolves to one placement per moved
 * row and one config `move`. Drops into a folder's own subtree are
 * rejected in placement (the catalog would accept the cyclic addToSet
 * and the tree index would later break the cycle by rehoming).
 */

import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { theme } from 'antd';
import type React from 'react';
import { useMemo } from 'react';
import { emptyPlaceholderStyle } from '../../tabbar/tab-format';
import { DragPill, type PillFace } from './DragPill';
import { DragRow } from './DragRow';
import { DropGuideLine } from './DropGuideLine';
import { DropPlaceholderRow } from './DropPlaceholderRow';
import { PILL_MODIFIERS } from './pill-anchor';
import { pointerClosestCenter } from './pointer-collision';
import { RemeasureOnShift } from './RemeasureOnShift';
import type { TreeDndConfig } from './tree-dnd-config';
import { onGuide } from './tree-dnd-feedback';
import { roleOf, type TreeDndRow } from './tree-dnd-ids';
import { sourceSlotOf, useTreeDrag } from './use-tree-drag';

interface TreeDndProps<Row extends TreeDndRow> {
  nodes: readonly Row[];
  renderNode: (node: Row) => React.ReactNode;
  /** What the drag pill shows of a row: its face's icon and name. */
  pillOf: (node: Row) => PillFace | null;
  config: TreeDndConfig;
  /** The sidebar's multi-selection; a dragged member takes the whole selection along. */
  selectedIds: ReadonlySet<string>;
  /** A drop that moved rows landed — the selection has done its job. */
  onMoved: () => void;
}

export function TreeDnd<Row extends TreeDndRow>({
  nodes,
  renderNode,
  pillOf,
  config,
  selectedIds,
  onMoved,
}: TreeDndProps<Row>): React.ReactElement {
  const { token } = theme.useToken();
  // Pointer only: the keyboard half of the move gesture is Alt+Arrow
  // (`useTreeKeyboardMoves`). A dnd-kit keyboard sensor would read the
  // Enter that commits a row's inline rename — and every Space typed
  // into it — as a grab of the row (its listeners sit on the row, so
  // any descendant's key reaches them), and could never land the drop:
  // the landing spot is read off the pointer.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const byId = useMemo(() => new Map<string, Row>(nodes.map((n) => [n.id, n])), [nodes]);
  const participantIds = useMemo(
    () => nodes.filter((n) => roleOf(n, config) !== null).map((n) => n.id),
    [nodes, config],
  );
  const participants = useMemo(() => new Set(participantIds), [participantIds]);

  const { drag, dragOver, onDragStart, onDragMove, onDragEnd, onDragCancel } = useTreeDrag({
    nodes,
    byId,
    participants,
    config,
    selectedIds,
    onMoved,
  });

  const feedback = dragOver?.feedback ?? null;
  const placeholderStyle = emptyPlaceholderStyle(token);
  const guideAt = (index: number): React.ReactNode =>
    feedback?.guide && onGuide(feedback, index) ? <DropGuideLine left={feedback.guide.left} /> : null;
  const placeholderRow = feedback ? (
    <DropPlaceholderRow key="tree-dnd-placeholder" feedback={feedback} placeholderStyle={placeholderStyle} />
  ) : null;

  const rows: React.ReactNode[] = [];
  nodes.forEach((node, index) => {
    if (feedback && feedback.placeholder.index === index) rows.push(placeholderRow);
    const source = sourceSlotOf(drag, dragOver, node.id);
    if (!participants.has(node.id) && source === null) {
      rows.push(
        <div key={node.id} className="tree-dnd-row">
          {guideAt(index)}
          {renderNode(node)}
        </div>,
      );
      return;
    }
    rows.push(
      <DragRow
        key={node.id}
        id={node.id}
        dragging={drag !== null}
        receiving={dragOver?.overId === node.id && dragOver.zone === 'into'}
        source={source}
        placeholderStyle={placeholderStyle}
      >
        {guideAt(index)}
        {renderNode(node)}
      </DragRow>,
    );
  });
  if (feedback && feedback.placeholder.index >= nodes.length) rows.push(placeholderRow);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerClosestCenter}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
    >
      {rows}
      {drag ? (
        <RemeasureOnShift
          ids={participantIds}
          signature={feedback ? `${feedback.placeholder.index}:${feedback.placeholder.depth}` : 'grab'}
        />
      ) : null}
      <DragOverlay modifiers={PILL_MODIFIERS} dropAnimation={null}>
        {drag ? <DragPill moving={drag.moving} pillOf={pillOf} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
