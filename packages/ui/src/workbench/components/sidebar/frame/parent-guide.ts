/**
 * parent-guide — where the hovered row's parent guide is drawn: ONE line
 * a list, from the parent's first child down the parent's whole run of
 * deeper rows, at the x the parent's indent guides stand at. The drop
 * guide's picture (`tree-dnd/tree-dnd-feedback.ts`) for a pointer at
 * rest, so the eye finds "which container am I in" without a drag.
 *
 * Arithmetic over the list: the parent's place, its run, the places its
 * rows take (`rows/row-places.ts`). No row is looked for in the page, so
 * the line is the same over a run of ten rows and of ten thousand,
 * mounted or not.
 *
 * Pure — the line is `ParentGuide.tsx`.
 */

import { placeOfRow, rowOfId } from '../rows/row-index';
import { rowPlacesOf } from '../rows/row-places';
import type { TreeRow } from '../rows/tree-row';
import { guideLeft } from '../tree-dnd/tree-dnd-feedback';
import { placeTopPx } from './section-window';

/** What the guide reads of a row: where it stands under its parent. */
export type GuideRow = Pick<TreeRow, 'id' | 'depth' | 'parentId' | 'places'>;

export interface GuideLine {
  /** The row whose children the line runs down. */
  readonly parentId: string;
  readonly top: number;
  readonly height: number;
  readonly left: number;
}

/** The parent of the row with `id`; null for a root row and for an id the list does not hold. */
export function parentOfRow(rows: readonly GuideRow[], id: string | undefined): string | null {
  return rowOfId(rows, id)?.parentId ?? null;
}

/** The line down the rows under `parentId`; null where the list holds no such row, or none under it. */
export function parentGuideLine(rows: readonly GuideRow[], parentId: string): GuideLine | null {
  const at = placeOfRow(rows, parentId);
  if (at < 0) return null;
  const { depth } = rows[at];
  let end = at + 1;
  while (end < rows.length && rows[end].depth > depth) end++;
  if (end === at + 1) return null;
  const places = rowPlacesOf(rows);
  const first = places.firstPlaceOf(at + 1);
  return {
    parentId,
    top: placeTopPx(first),
    height: placeTopPx(places.firstPlaceOf(end) - first),
    left: guideLeft(depth),
  };
}
