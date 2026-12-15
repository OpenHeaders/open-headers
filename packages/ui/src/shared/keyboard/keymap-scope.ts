/**
 * Where a surface's bindings are live.
 *
 *   - the page: anywhere on it, and nowhere under a modal dialog;
 *   - a layer: a surface shown over the page — a popover, a dialog, a
 *     document — wherever the focus is, for as long as it is declared.
 *     A press is offered to the layers ahead of the page, the one
 *     declared last first;
 *   - a field: while the focus is inside one element — a press is
 *     offered to it ahead of the layers and the page.
 */
export type KeymapScope = { kind: 'page' } | { kind: 'layer' } | { kind: 'field'; element: () => Element | null };

export const PAGE_SCOPE: KeymapScope = { kind: 'page' };

export const LAYER_SCOPE: KeymapScope = { kind: 'layer' };
