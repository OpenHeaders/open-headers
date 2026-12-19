/**
 * useTreeDrag — the state of one drag over a tree: which rows move,
 * where they would land, and the one `move` the drop makes.
 *
 * The landing spot is sticky: it only changes when another valid spot
 * resolves (the rows' own slot counts — the placeholder returns there
 * and the drop writes nothing), never blinks back, and the drop lands
 * where the placeholder shows.
 */

import type { DragMoveEvent, DragStartEvent } from '@dnd-kit/core';
import { useCallback, useState } from 'react';
import type { TreeNode } from '../types';
import { collisionHit, insideRow } from './pointer-collision';
import { isExpanded, zoneFor } from './row-zone';
import type { TreeDndConfig } from './tree-dnd-config';
import { computeDropFeedback, type DropFeedback } from './tree-dnd-feedback';
import { isDescendantOf } from './tree-dnd-helpers';
import { roleOf } from './tree-dnd-ids';
import { type DropPlacement, resolveDropPlacements } from './tree-dnd-placement';
import type { DropZone } from './tree-dnd-zone';

export interface DragState {
  /** The rows the drop moves, in visible order. */
  moving: TreeNode[];
  /** Every row that travels — the moving rows and the subtrees of moving folders. */
  travelling: ReadonlySet<string>;
}

export interface DragOverState {
  overId: string;
  zone: DropZone;
  placements: DropPlacement[];
  feedback: DropFeedback;
}

/** What a travelling row's own slot shows: the dashed placeholder until a landing spot is live, then nothing. */
export type SourceSlot = 'placeholder' | 'collapsed' | null;

export function sourceSlotOf(drag: DragState | null, dragOver: DragOverState | null, id: string): SourceSlot {
  if (!drag?.travelling.has(id)) return null;
  return dragOver || !drag.moving.some((n) => n.id === id) ? 'collapsed' : 'placeholder';
}

interface UseTreeDragParams {
  nodes: readonly TreeNode[];
  byId: ReadonlyMap<string, TreeNode>;
  /** The ids of the rows that are sources and targets in this tree. */
  participants: ReadonlySet<string>;
  config: TreeDndConfig;
  /** The sidebar's multi-selection; a dragged member takes the whole selection along. */
  selectedIds: ReadonlySet<string>;
  /** A drop that moved rows landed — the selection has done its job. */
  onMoved: () => void;
}

export interface TreeDrag {
  drag: DragState | null;
  dragOver: DragOverState | null;
  onDragStart: (e: DragStartEvent) => void;
  onDragMove: (e: DragMoveEvent) => void;
  onDragEnd: () => void;
  onDragCancel: () => void;
}

export function useTreeDrag({ nodes, byId, participants, config, selectedIds, onMoved }: UseTreeDragParams): TreeDrag {
  const [drag, setDrag] = useState<DragState | null>(null);
  const [dragOver, setDragOver] = useState<DragOverState | null>(null);

  const onDragStart = useCallback(
    (e: DragStartEvent) => {
      const activeNode = byId.get(String(e.active.id));
      if (!activeNode) return;
      const moving = selectedIds.has(activeNode.id)
        ? nodes.filter((n) => (n.id === activeNode.id || selectedIds.has(n.id)) && participants.has(n.id))
        : [activeNode];
      const folderIds = moving.filter((n) => roleOf(n, config)?.role === 'folder').map((n) => n.id);
      const travelling = new Set(moving.map((n) => n.id));
      for (const node of nodes) {
        if (folderIds.some((id) => isDescendantOf(id, node, byId))) travelling.add(node.id);
      }
      setDrag({ moving, travelling });
    },
    [byId, config, nodes, participants, selectedIds],
  );

  const onDragMove = useCallback(
    (e: DragMoveEvent) => {
      const hit = collisionHit(e.collisions);
      const overNode = hit ? byId.get(hit.id) : undefined;
      const activeNode = byId.get(String(e.active.id));
      if (!hit || !overNode || !activeNode || !drag || drag.travelling.has(overNode.id)) return;
      const activeRole = roleOf(activeNode, config);
      const overIndex = nodes.findIndex((n) => n.id === overNode.id);
      const zone = zoneFor(
        activeRole,
        roleOf(overNode, config),
        hit.pointerY,
        hit.rect,
        isExpanded(nodes, byId, overIndex),
      );
      if (zone === null || activeRole === null) return;
      setDragOver((prev) => {
        if (prev && prev.overId === overNode.id && prev.zone === zone) return prev;
        if (prev && prev.overId !== overNode.id && !insideRow(hit)) return prev;
        const resolution = resolveDropPlacements({
          zone,
          activeNodes: drag.moving,
          overNode,
          byId,
          config,
          lookupChildren: config.lookupChildren,
          lookupCollections: config.lookupCollections,
        });
        if (resolution.kind === 'rejected') return prev;
        // The rows' own slot: the placeholder sits where the first moving row is; the drop writes nothing.
        if (resolution.kind === 'stay') {
          return {
            overId: overNode.id,
            zone,
            placements: [],
            feedback: computeDropFeedback('before', nodes, byId, drag.moving[0]),
          };
        }
        return {
          overId: overNode.id,
          zone,
          placements: resolution.placements,
          feedback: computeDropFeedback(zone, nodes, byId, overNode),
        };
      });
    },
    [byId, config, drag, nodes],
  );

  const onDragCancel = useCallback(() => {
    setDrag(null);
    setDragOver(null);
  }, []);

  const onDragEnd = useCallback(() => {
    const current = dragOver;
    onDragCancel();
    if (!current || current.placements.length === 0) return;
    config.move(current.placements);
    onMoved();
  }, [config, dragOver, onDragCancel, onMoved]);

  return { drag, dragOver, onDragStart, onDragMove, onDragEnd, onDragCancel };
}
