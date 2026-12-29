/**
 * The unchanged lines a collapsed viewer hides: every unchanged run
 * between two changes, less the lines of context kept beside each
 * change. A run is folded only when both sides hide at least `minimum`
 * lines, so a fold is always one line on each side and the two can be
 * joined across the divider. With no change there is nothing to fold
 * around, and nothing is hidden.
 */

import type { Change } from './changes';

/** Hidden line ranges per side, 0-based and half-open. */
export interface Fold {
  oldStart: number;
  oldEnd: number;
  newStart: number;
  newEnd: number;
}

export interface FoldOptions {
  context: number;
  minimum: number;
}

export const foldKey = (fold: Fold): string => `${fold.oldStart}:${fold.newStart}`;

export function computeFolds(
  changes: readonly Change[],
  oldCount: number,
  newCount: number,
  { context, minimum }: FoldOptions,
): Fold[] {
  if (changes.length === 0) return [];
  const folds: Fold[] = [];
  let oldAt = 0;
  let newAt = 0;
  const consider = (oldTo: number, newTo: number, first: boolean, last: boolean): void => {
    const above = first ? 0 : context;
    const below = last ? 0 : context;
    const fold: Fold = {
      oldStart: oldAt + above,
      oldEnd: oldTo - below,
      newStart: newAt + above,
      newEnd: newTo - below,
    };
    if (fold.oldEnd - fold.oldStart >= minimum && fold.newEnd - fold.newStart >= minimum) folds.push(fold);
  };
  changes.forEach((change, index) => {
    consider(change.oldStart, change.newStart, index === 0, false);
    oldAt = change.oldEnd;
    newAt = change.newEnd;
  });
  consider(oldCount, newCount, false, true);
  return folds;
}
