/**
 * useTreeKeyboardMoves — Alt+Arrow moves on the focused sidebar row,
 * the keyboard twin of the drag gesture. The focused row's tree is
 * found by its id among the three dnd configs; the resolved placement
 * dispatches through that config's `move`, the same call a drop makes.
 */

import type React from 'react';
import { useCallback } from 'react';
import { useRowsById } from './rows/row-index';
import type { TreeDndConfig } from './tree-dnd/tree-dnd-config';
import { roleOf, type TreeDndRow } from './tree-dnd/tree-dnd-ids';
import { computeKeyboardMove, moveDirectionForKey } from './tree-dnd/tree-dnd-keyboard';

interface UseTreeKeyboardMovesParams {
  allFlatItems: readonly TreeDndRow[];
  focusedId: string | null;
  configs: readonly TreeDndConfig[];
}

/** Returns a keydown handler that reports whether it consumed the event. */
export function useTreeKeyboardMoves({
  allFlatItems,
  focusedId,
  configs,
}: UseTreeKeyboardMovesParams): (e: React.KeyboardEvent) => boolean {
  const rowsById = useRowsById(allFlatItems);

  return useCallback(
    (e: React.KeyboardEvent) => {
      const direction = moveDirectionForKey(e);
      if (direction === null || !focusedId) return false;
      const byId = rowsById();
      const activeNode = byId.get(focusedId);
      if (!activeNode) return false;
      const config = configs.find((candidate) => roleOf(activeNode, candidate) !== null);
      if (!config) return false;
      e.preventDefault();
      const placement = computeKeyboardMove({
        direction,
        activeNode,
        nodes: allFlatItems,
        byId,
        config,
        lookupChildren: config.lookupChildren,
        lookupCollections: config.lookupCollections,
      });
      if (placement) config.move([placement]);
      return true;
    },
    [allFlatItems, rowsById, configs, focusedId],
  );
}
