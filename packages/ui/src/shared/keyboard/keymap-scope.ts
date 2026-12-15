/**
 * Where a surface's bindings are live.
 *
 *   - the page: anywhere on it, and nowhere under a modal dialog;
 *   - a layer: a surface shown over the page — a popover, a dialog, a
 *     document — wherever the focus is, for as long as it is declared.
 *     A press is offered to the layers ahead of the page, the one
 *     declared last first. A layer stands where its `place` is drawn:
 *     the dialog's own content for a dialog, the element a popover
 *     hangs from for a popover. One that names no place stands on the
 *     page. While a modal dialog is shown, only the layers that stand
 *     in the dialog on top are live;
 *   - a field: while the focus is inside one element — a press is
 *     offered to it ahead of the layers and the page.
 */
export type KeymapScope =
  | { kind: 'page' }
  | { kind: 'layer'; place?: () => Element | null }
  | { kind: 'field'; element: () => Element | null };

export const PAGE_SCOPE: KeymapScope = { kind: 'page' };

/** A layer that stands on the page. */
export const LAYER_SCOPE: KeymapScope = { kind: 'layer' };
