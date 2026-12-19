/**
 * tree-dnd-config — what one tree hands its drag layer: which ids are
 * its own, the live order reads a placement needs, and the write a drop
 * makes. The per-tree caller (`useTreeDndConfigs`) binds the mirrors
 * and the mutators.
 */

import type { TreeDndIdConfig } from './tree-dnd-ids';
import type { DropPlacement, TreeDndLookups } from './tree-dnd-placement';

export interface TreeDndConfig extends TreeDndIdConfig, TreeDndLookups {
  /** Dispatch the resolved placements — one per moved row — to the entity mutators. */
  move(placements: DropPlacement[]): void;
}
