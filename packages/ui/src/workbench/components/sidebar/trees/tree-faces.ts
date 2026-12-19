/**
 * The faces of the trees a view shows, by tree. A row is drawn by its
 * own tree's face, so a tree whose context moved draws its own rows
 * again and leaves the other trees' rows as they were.
 */

import type { FaceOf, TreeRow } from '../rows/tree-row';
import type { TreeNode } from '../types';

export type TreeFaces = Readonly<Record<string, FaceOf>>;

const FACELESS: FaceOf = () => null;

/** The face a row is drawn by. */
export function faceFor(faces: TreeFaces, row: TreeRow): FaceOf {
  return Object.hasOwn(faces, row.tree) ? faces[row.tree] : FACELESS;
}

/** A row's face, made now — for a press that reaches a row by its place, not by its drawing. */
export function faceOfRow(faces: TreeFaces, row: TreeRow): TreeNode | null {
  return faceFor(faces, row)(row);
}
