/**
 * keep-rows — a row is the same row for as long as it shows the same
 * thing.
 *
 * A walk makes every row anew. Handed on as they are, every row of a
 * list would be drawn again at each walk — a fold, a write elsewhere in
 * the tree — though all but a few show what they showed. A list is kept
 * instead: a row equal to the one held under its id is that row, and a
 * list whose every row was kept, in the same order, is the list held.
 */

import { useRef } from 'react';
import type { TreeRow } from './tree-row';

type SameField = (name: string, held: unknown, next: unknown) => boolean;

function sameFields(held: object, next: object, same: SameField): boolean {
  let fields = 0;
  for (const name in held) {
    if (!Object.hasOwn(next, name)) return false;
    const before: unknown = Reflect.get(held, name);
    const after: unknown = Reflect.get(next, name);
    if (!same(name, before, after)) return false;
    fields += 1;
  }
  return fields === Object.keys(next).length;
}

const isFacts = (value: unknown): value is object => typeof value === 'object' && value !== null;

const sameFact: SameField = (_name, held, next) => Object.is(held, next);

/** A row's own fields by identity; what it stands for, fact by fact. */
const sameRowField: SameField = (name, held, next) =>
  name === 'of' && isFacts(held) && isFacts(next) ? sameFields(held, next, sameFact) : Object.is(held, next);

export function sameRow(held: TreeRow, next: TreeRow): boolean {
  return held === next || sameFields(held, next, sameRowField);
}

export interface KeptRows<Row extends TreeRow> {
  /** The walk these were kept from. */
  readonly walked: readonly Row[];
  readonly rows: readonly Row[];
  readonly byId: ReadonlyMap<string, Row>;
}

/** The rows of a walk, each the row held before where the two are equal. */
export function keepRows<Row extends TreeRow>(held: KeptRows<Row> | null, walked: readonly Row[]): KeptRows<Row> {
  const byId = new Map<string, Row>();
  let allHeld = held !== null && held.rows.length === walked.length;
  const rows = walked.map((row, at) => {
    const before = held?.byId.get(row.id);
    const kept = before !== undefined && sameRow(before, row) ? before : row;
    if (allHeld && held?.rows[at] !== kept) allHeld = false;
    byId.set(row.id, kept);
    return kept;
  });
  return held !== null && allHeld ? { walked, rows: held.rows, byId: held.byId } : { walked, rows, byId };
}

export function useKeptRows<Row extends TreeRow>(walked: readonly Row[]): readonly Row[] {
  const kept = useRef<KeptRows<Row> | null>(null);
  if (kept.current === null || kept.current.walked !== walked) kept.current = keepRows(kept.current, walked);
  return kept.current.rows;
}
