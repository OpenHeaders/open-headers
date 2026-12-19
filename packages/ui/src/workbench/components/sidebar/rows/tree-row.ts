/**
 * A row of a sidebar tree as its list holds it: where it stands and what
 * it stands for. Nothing that draws it is in here — no icon, no menu, no
 * function — so a list of any length is made by a walk and costs what
 * its rows' places cost.
 *
 * What draws a row is its face (`TreeNode`, `types.ts`): made for one
 * row, by the row that is drawn, from the row and its tree's context.
 */

import type { NodeKind, TreeNode } from '../types';

export interface TreeRow {
  readonly id: string;
  /** The tree that listed the row — the one whose face draws it. */
  readonly tree: string;
  readonly kind: NodeKind;
  readonly label: string;
  readonly depth: number;
  readonly expandable: boolean;
  readonly parentId?: string;
  /** The places the row takes in its list (`row-places.ts`); absent for one, as every row but an empty container's block takes. */
  readonly places?: number;
  /**
   * What the row stands for, as its tree's face reads it: flat facts and
   * the records they come from. Nothing in it is made anew at a walk
   * while it is equal to what the walk before made, so a row is the same
   * row for as long as it shows the same thing (`keep-rows.ts`).
   */
  readonly of: object;
}

/** A row's face; null for a row of another tree. */
export type FaceOf = (row: TreeRow) => TreeNode | null;

/** What a tree hands the sidebar: its rows in display order, and the face of any one of them. */
export interface SidebarTree {
  readonly rows: readonly TreeRow[];
  readonly faceOf: FaceOf;
}
