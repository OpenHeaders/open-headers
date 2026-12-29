/**
 * The changes of one pair of texts under one ignore policy — computed
 * once per pair and shared by the panes that draw them and the toolbar
 * that counts them.
 */

import { useMemo } from 'react';
import { type Change, computeChanges, type IgnorePolicy, type Sameness, sameness, splitLines } from './model/changes';

export interface BandDiffModel {
  oldLines: readonly string[];
  newLines: readonly string[];
  changes: readonly Change[];
  sameness: Sameness;
}

export function useBandDiffModel(oldText: string, newText: string, ignore: IgnorePolicy): BandDiffModel {
  return useMemo(() => {
    const oldLines = splitLines(oldText);
    const newLines = splitLines(newText);
    const changes = computeChanges(oldLines, newLines, ignore);
    return { oldLines, newLines, changes, sameness: sameness(oldText, newText, changes) };
  }, [oldText, newText, ignore]);
}
