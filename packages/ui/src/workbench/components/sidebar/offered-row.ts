/**
 * A row's Rename and Delete, carried only where each is offered.
 *
 * The row's menu, F2 and the Delete key all read the row itself, so a
 * write that is not handed over here is absent from every one of them:
 * a builder decides once, at the row.
 */

import type { TreeNode } from './types';

interface RowWriteOffers {
  readonly rename: boolean;
  readonly remove: boolean;
}

interface RowWrites {
  onRename: NonNullable<TreeNode['onRename']>;
  onDelete: NonNullable<TreeNode['onDelete']>;
}

export function offeredRowWrites(
  offers: RowWriteOffers,
  writes: RowWrites,
): Pick<TreeNode, 'canRename' | 'canDelete' | 'onRename' | 'onDelete'> {
  return {
    canRename: offers.rename,
    canDelete: offers.remove,
    ...(offers.rename ? { onRename: writes.onRename } : {}),
    ...(offers.remove ? { onDelete: writes.onDelete } : {}),
  };
}
