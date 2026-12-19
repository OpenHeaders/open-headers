/**
 * usePauseGestures — pause state resolved over the rule trees, and the
 * gestures a surface calls on it.
 *
 * Markers are keyed by container uid and the collection trees ARE the
 * parent chain, so the effective state folds top-down in one pass. The
 * gestures live here because they need that resolution (the toggle) or
 * a subtree (clear-nested); the raw primitives live in
 * `PauseMarkersProvider`. Each gesture is one function for the
 * provider's life that acts on the newest state when it is called, so a
 * change of the trees or the markers hands no reader another function.
 *
 * A marker whose container is gone is dropped — but only when the trees
 * and the markers are both loaded for the workspace shown. They are
 * read apart, so around a workspace switch the trees of one workspace
 * stand beside the markers of the other for a while, and weighed then
 * every marker would read as stale and be written away.
 */

import type { CollectionTree, TreeNode } from '@openheaders/core/types';
import type { PauseMarker } from '@openheaders/core/utils';
import { collectNestedContainerUids, computePausedUids } from '@openheaders/core/utils';
import { useEffect, useMemo } from 'react';
import { useSteadyActions } from '../../shared/steady-inputs';
import { type PauseTarget, usePauseMarkersContext } from '../PauseMarkersContext';

export interface PauseGestures {
  pauseMarkers: ReadonlyMap<string, PauseMarker>;
  /** Every node effectively paused after marker resolution over the trees. */
  pausedUids: Set<string>;
  /** Flip a container's effective state by setting the opposite marker. */
  togglePause: (target: PauseTarget) => void;
  /** Remove a container's own marker, so it inherits from its parent. */
  clearPauseOverride: (uid: string) => void;
  /** Remove every marker strictly inside a container's subtree. */
  clearNestedPauseOverrides: (children: readonly TreeNode[]) => void;
}

/** `treesLoaded`: the trees are those of the workspace the surface shows now. */
export function usePauseGestures(trees: CollectionTree[], treesLoaded: boolean): PauseGestures {
  const {
    pauseMarkers,
    isReady: markersLoaded,
    setMarker,
    clearMarker,
    clearMarkers,
    pruneMarkers,
  } = usePauseMarkersContext();

  const pausedUids = useMemo(() => computePausedUids(trees, pauseMarkers), [trees, pauseMarkers]);

  const gestures = useSteadyActions({
    togglePause: (target: PauseTarget) => setMarker(target, pausedUids.has(target.uid) ? 'unpaused' : 'paused'),
    clearPauseOverride: (uid: string) => clearMarker(uid),
    clearNestedPauseOverrides: (children: readonly TreeNode[]) => {
      const nested = collectNestedContainerUids(children).filter((uid) => pauseMarkers.has(uid));
      if (nested.length > 0) clearMarkers(nested);
    },
  });

  useEffect(() => {
    if (!treesLoaded || !markersLoaded) return;
    if (pauseMarkers.size === 0 || trees.length === 0) return;
    const containers = new Set<string>();
    for (const tree of trees) {
      containers.add(tree.uid);
      for (const uid of collectNestedContainerUids(tree.tree)) containers.add(uid);
    }
    for (const uid of pauseMarkers.keys()) {
      if (!containers.has(uid)) {
        pruneMarkers(containers);
        return;
      }
    }
  }, [trees, treesLoaded, pauseMarkers, markersLoaded, pruneMarkers]);

  return { pauseMarkers, pausedUids, ...gestures };
}
