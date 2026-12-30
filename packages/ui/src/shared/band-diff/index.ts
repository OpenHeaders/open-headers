/**
 * The two-pane diff viewer with bands: an old and a new text in two
 * read-only editors that are not padded into alignment, joined across
 * the gutter between them by one band per change.
 *
 * `model/` is pure (the changes, what is marked inside one, the folds,
 * the scroll map, the band's shape); `monaco/` binds it to the editors.
 * A host computes a pair's changes once (`useBandDiffModel`), counts
 * them in its own chrome and hands them to `BandDiffPanes` to draw.
 */

export type { BandDiffPanesHandle, BandDiffPanesProps } from './BandDiffPanes';
export { BAND_EDGE_WIDTH, bandGutterWidths, default as BandDiffPanes } from './BandDiffPanes';
export type { BandReverts, BandTicks } from './BandGutter';
export type { GutterWidths } from './model/band-path';
export type { Change, ChangeKind, IgnorePolicy, Sameness } from './model/changes';
export type { Highlight } from './model/inner-marks';
export { changeKey, revertedText } from './model/partial-text';
export type { BandAppearance } from './monaco/use-band-editors';
export type { BandDiffModel } from './use-band-diff-model';
export { useBandDiffModel } from './use-band-diff-model';
